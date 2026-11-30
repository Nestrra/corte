/**
 * Spec 007 — payments that deduct from the balance (US6; FR-016 – FR-019; research.md R6).
 * Clock fixed at MOVEMENTS_NOW: today is 2026-11-29 in America/Bogota. DUE_CARD: cutoff 20, due 5,
 * so a purchase of 2026-11-15 falls in the 2026-11-20 statement, due (payable, unpaid) today.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createCard,
  DUE_CARD,
  createPurchase,
  createRecurring,
  createTestApp,
  monthView,
  movementMonth,
  MOVEMENTS_NOW,
  occurrenceByName,
  resetDatabase,
  signUp,
  statementByCutoff,
  type CardBody,
  type MovementBody,
} from './helpers';

describe('Payments that deduct from the balance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;

  beforeEach(async () => {
    app = await createTestApp({}, { now: MOVEMENTS_NOW });
    prisma = app.get(PrismaService);
    await resetDatabase(app);
    token = (await signUp(app, 'ana@ejemplo.com')).accessToken;
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const balance = async () =>
    (
      (await http().get('/api/v1/summary').set(bearer(token)).expect(200)).body as {
        balance: number;
      }
    ).balance;
  const novemberMovements = async (): Promise<MovementBody[]> =>
    (await movementMonth(app, token, '2026-11')).movements;

  describe('recurring occurrences (FR-016, FR-018)', () => {
    let occurrenceId: string;
    let paymentId: string;

    beforeEach(async () => {
      const payment = await createRecurring(app, token, {
        name: 'Gimnasio',
        amount: 120_000,
        firstDueDate: '2026-11-10',
      });
      paymentId = payment.id;
      occurrenceId = occurrenceByName(await monthView(app, token, '2026-11'), 'Gimnasio').id;
    });

    const pay = (body?: object) =>
      http().post(`/api/v1/occurrences/${occurrenceId}/payment`).set(bearer(token)).send(body);
    const unpay = () =>
      http().delete(`/api/v1/occurrences/${occurrenceId}/payment`).set(bearer(token));

    it('creates the expense with the paid amount, today and the "Pagos recurrentes" tag', async () => {
      const response = await pay({ amount: 125_000, deductFromBalance: true }).expect(200);
      expect(response.body).toMatchObject({ status: 'paid', paidAmount: 125_000 });

      const [movement] = await novemberMovements();
      expect(movement).toMatchObject({
        type: 'expense',
        amount: 125_000,
        concept: 'Gimnasio',
        date: '2026-11-29',
        tag: { name: 'Pagos recurrentes', system: 'recurring' },
        origin: {
          kind: 'recurring',
          occurrenceId,
          recurringPaymentId: paymentId,
          name: 'Gimnasio',
        },
      });
      expect(await balance()).toBe(-125_000);
    });

    it('uses the expected amount when no amount is sent', async () => {
      await pay({ deductFromBalance: true }).expect(200);
      expect((await novemberMovements())[0]?.amount).toBe(120_000);
    });

    it('creates nothing with deductFromBalance false', async () => {
      await pay({ deductFromBalance: false }).expect(200);
      expect(await novemberMovements()).toEqual([]);
    });

    it('creates nothing without deductFromBalance (apps before spec 007)', async () => {
      await pay({ amount: 125_000 }).expect(200);
      await expect(prisma.movement.count()).resolves.toBe(0);
      expect(await balance()).toBe(0);
    });

    it('creates one expense when paid twice or twice at once', async () => {
      await Promise.all([
        pay({ deductFromBalance: true }).expect(200),
        pay({ deductFromBalance: true }).expect(200),
      ]);
      await pay({ deductFromBalance: true }).expect(200);
      await expect(prisma.movement.count()).resolves.toBe(1);
    });

    it('deletes the expense when the payment is undone, and the balance goes back', async () => {
      await pay({ deductFromBalance: true }).expect(200);
      await unpay().expect(200);
      expect(await novemberMovements()).toEqual([]);
      expect(await balance()).toBe(0);

      // Paying again creates a new one.
      await pay({ deductFromBalance: true }).expect(200);
      await expect(prisma.movement.count()).resolves.toBe(1);
    });

    it('refuses to edit or delete the expense directly (409 MOVEMENT_HAS_ORIGIN)', async () => {
      await pay({ deductFromBalance: true }).expect(200);
      const [movement] = await novemberMovements();
      const id = movement?.id ?? '';

      const edit = await http()
        .patch(`/api/v1/movements/${id}`)
        .set(bearer(token))
        .send({ amount: 1 })
        .expect(409);
      expect(edit.body.code).toBe('MOVEMENT_HAS_ORIGIN');
      const remove = await http().delete(`/api/v1/movements/${id}`).set(bearer(token)).expect(409);
      expect(remove.body.code).toBe('MOVEMENT_HAS_ORIGIN');
      await expect(prisma.movement.count()).resolves.toBe(1);
    });

    it('validates deductFromBalance', async () => {
      const response = await pay({ deductFromBalance: 'sí' }).expect(400);
      expect(response.body.errors).toEqual([{ field: 'deductFromBalance', code: 'INVALID' }]);
    });
  });

  describe('card statements (FR-017 – FR-019)', () => {
    let card: CardBody;
    let statementId: string;

    beforeEach(async () => {
      card = await createCard(app, token, DUE_CARD);
      await createPurchase(app, token, card.id, { amount: 300_000, purchaseDate: '2026-11-15' });
      statementId = (await statementByCutoff(app, token, card.id, '2026-11-20'))?.id ?? '';
    });

    const pay = (body?: object) => {
      const call = http().post(`/api/v1/statements/${statementId}/payment`).set(bearer(token));
      return body === undefined ? call : call.send(body);
    };
    const unpay = () =>
      http().delete(`/api/v1/statements/${statementId}/payment`).set(bearer(token));

    it('creates "Pago <card>" with the "Tarjetas" tag for the amount to pay', async () => {
      const response = await pay({ deductFromBalance: true }).expect(200);
      expect(response.body).toMatchObject({ status: 'paid', paidAmount: 300_000 });

      const [movement] = await novemberMovements();
      expect(movement).toMatchObject({
        type: 'expense',
        amount: 300_000,
        concept: 'Pago Visa principal',
        date: '2026-11-29',
        tag: { name: 'Tarjetas', system: 'cards' },
        origin: { kind: 'statement', statementId, cardId: card.id, cardName: 'Visa principal' },
      });
      expect(await balance()).toBe(-300_000);
    });

    it('creates nothing without a body (apps before spec 007)', async () => {
      const response = await pay().expect(200);
      expect(response.body.status).toBe('paid');
      await expect(prisma.movement.count()).resolves.toBe(0);
      expect(await balance()).toBe(0);
    });

    it('creates nothing with deductFromBalance false', async () => {
      await pay({ deductFromBalance: false }).expect(200);
      await expect(prisma.movement.count()).resolves.toBe(0);
    });

    it('creates one expense when paid twice or twice at once', async () => {
      await Promise.all([
        pay({ deductFromBalance: true }).expect(200),
        pay({ deductFromBalance: true }).expect(200),
      ]);
      await pay({ deductFromBalance: true }).expect(200);
      await expect(prisma.movement.count()).resolves.toBe(1);
    });

    it('deletes the expense when the payment is undone', async () => {
      await pay({ deductFromBalance: true }).expect(200);
      await unpay().expect(200);
      await expect(prisma.movement.count()).resolves.toBe(0);
      expect(await balance()).toBe(0);
    });

    it('a purchase with the card does not change the balance (FR-019)', async () => {
      await createPurchase(app, token, card.id, { amount: 90_000, purchaseDate: '2026-11-29' });
      expect(await balance()).toBe(0);
    });
  });
});
