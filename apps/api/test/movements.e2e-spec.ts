/**
 * Spec 007 — /api/v1/movements and the balance of /api/v1/summary (US1 – US5; FR-001 – FR-008,
 * FR-012 – FR-015; research.md R1, R2, R8, R9, R12). Clock fixed at MOVEMENTS_NOW: today is
 * 2026-11-29 in America/Bogota.
 */
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createMovement,
  createTestApp,
  movementMonth,
  MOVEMENTS_NOW,
  resetDatabase,
  seedNovemberMovements,
  signUp,
  tagId,
  type MovementBody,
} from './helpers';

describe('Movements (e2e)', () => {
  let app: INestApplication;
  let token: string;

  beforeEach(async () => {
    app = await createTestApp({}, { now: MOVEMENTS_NOW });
    await resetDatabase(app);
    token = (await signUp(app, 'ana@ejemplo.com')).accessToken;
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const post = (body: object) => http().post('/api/v1/movements').set(bearer(token)).send(body);
  const patch = (id: string, body: object) =>
    http().patch(`/api/v1/movements/${id}`).set(bearer(token)).send(body);
  const summary = async () =>
    (await http().get('/api/v1/summary').set(bearer(token)).expect(200)).body as {
      today: string;
      balance: number;
      hasMovements: boolean;
      month: { month: string; totals: { income: number; expense: number; difference: number } };
      cards: unknown[];
      recurring: { month: string };
    };
  const groceries = () => tagId(app, token, 'expense', 'Mercado');
  const expense = async (overrides: object = {}) => ({
    type: 'expense',
    amount: 250_000,
    concept: 'Mercado de la semana',
    date: '2026-11-29',
    tagId: await groceries(),
    ...overrides,
  });

  describe('POST /movements (US1; FR-001, FR-004)', () => {
    it('registers an expense (201) with its tag and no origin', async () => {
      const response = await post(await expense({ concept: '  Mercado de la semana ' })).expect(
        201,
      );
      expect(response.body).toMatchObject({
        type: 'expense',
        amount: 250_000,
        concept: 'Mercado de la semana',
        date: '2026-11-29',
        tag: { name: 'Mercado', system: null },
        origin: null,
      });
      expect(response.body.id).toEqual(expect.any(String));
    });

    it('creates the default tags on the first movement call (R3)', async () => {
      await http().get('/api/v1/movements?month=2026-11').set(bearer(token)).expect(200);
      await expect(app.get(PrismaService).tag.count()).resolves.toBe(14);
    });

    it('validates the fields (data-model.md → Movement.*)', async () => {
      const cases: Array<[object, string, string]> = [
        [{ amount: 0 }, 'amount', 'OUT_OF_RANGE'],
        [{ amount: 10_000_000_000 }, 'amount', 'OUT_OF_RANGE'],
        [{ amount: 1.5 }, 'amount', 'OUT_OF_RANGE'],
        [{ concept: '   ' }, 'concept', 'REQUIRED'],
        [{ concept: 'a'.repeat(61) }, 'concept', 'TOO_LONG'],
        [{ date: '2026-02-30' }, 'date', 'INVALID'],
        [{ type: 'transfer' }, 'type', 'INVALID'],
        [{ tagId: 'x' }, 'tagId', 'INVALID'],
      ];
      for (const [override, field, code] of cases) {
        const response = await post(await expense(override)).expect(400);
        expect(response.body.errors).toContainEqual({ field, code });
      }
      const missing = await post({ type: 'expense', amount: 1, concept: 'x', date: '2026-11-29' });
      expect(missing.status).toBe(400);
      expect(missing.body.errors).toContainEqual({ field: 'tagId', code: 'REQUIRED' });
    });

    it('refuses a date after today in the user time zone (FUTURE, R12)', async () => {
      const response = await post(await expense({ date: '2026-11-30' })).expect(400);
      expect(response.body.errors).toEqual([{ field: 'date', code: 'FUTURE' }]);
      await post(await expense({ date: '2026-11-29' })).expect(201);
    });

    it('refuses a tag of the other type (TYPE_MISMATCH) and an unknown tag (NOT_FOUND)', async () => {
      const salary = await tagId(app, token, 'income', 'Salario');
      const mismatch = await post(await expense({ tagId: salary })).expect(400);
      expect(mismatch.body.errors).toEqual([{ field: 'tagId', code: 'TYPE_MISMATCH' }]);
      const unknown = await post(await expense({ tagId: randomUUID() })).expect(400);
      expect(unknown.body.errors).toEqual([{ field: 'tagId', code: 'NOT_FOUND' }]);
    });

    it('returns the same movement for a repeated id (200) and keeps one (R8)', async () => {
      const id = randomUUID();
      const first = await post(await expense({ id })).expect(201);
      const again = await post(await expense({ id, amount: 999 })).expect(200);
      expect(first.body.id).toBe(id);
      expect(again.body).toEqual(first.body);
      await expect(app.get(PrismaService).movement.count()).resolves.toBe(1);
    });

    it('creates one movement when the same id is sent twice at once (R8)', async () => {
      const body = await expense({ id: randomUUID() });
      const responses = await Promise.all([post(body), post(body)]);
      expect(responses.map((r) => r.status).sort()).toEqual([200, 201]);
      await expect(app.get(PrismaService).movement.count()).resolves.toBe(1);
    });
  });

  describe('GET /movements and GET /summary (US2; FR-005 – FR-008, FR-015; SC-002)', () => {
    it('gives the spec criterion: balance 5.170.000 and +3.500.000 / 330.000 / +3.170.000', async () => {
      await seedNovemberMovements(app, token);

      const month = await movementMonth(app, token, '2026-11');
      expect(month.totals).toEqual({ income: 3_500_000, expense: 330_000, difference: 3_170_000 });
      expect(month.bounds).toEqual({ minMonth: '2026-11', maxMonth: '2026-11' });

      const home = await summary();
      expect(home.balance).toBe(5_170_000);
      expect(home.hasMovements).toBe(true);
      expect(home.month).toEqual({
        month: '2026-11',
        totals: { income: 3_500_000, expense: 330_000, difference: 3_170_000 },
      });
    });

    it('lists the month newest first, last registered first within a day (FR-012)', async () => {
      await seedNovemberMovements(app, token);
      const coffee = await createMovement(
        app,
        token,
        await expense({ concept: 'Café', amount: 8_000 }),
      );

      const { movements } = await movementMonth(app, token, '2026-11');
      expect(movements.map((m) => m.concept)).toEqual([
        'Café',
        'Mercado de la semana',
        'Gasolina',
        'Salario',
        'Saldo inicial',
      ]);
      expect(movements[0]).toEqual(coffee);
    });

    it('keeps the balance to date when browsing another month (US2 scenario 2)', async () => {
      await seedNovemberMovements(app, token);
      await createMovement(app, token, await expense({ date: '2026-10-15', amount: 100_000 }));

      const october = await movementMonth(app, token, '2026-10');
      expect(october.totals).toEqual({ income: 0, expense: 100_000, difference: -100_000 });
      expect(october.movements).toHaveLength(1);
      expect(october.bounds).toEqual({ minMonth: '2026-10', maxMonth: '2026-11' });
      expect((await summary()).balance).toBe(5_070_000);
    });

    it('gives zeros for an empty month and bounds on the current month without movements', async () => {
      const empty = await movementMonth(app, token, '2026-11');
      expect(empty).toEqual({
        month: '2026-11',
        totals: { income: 0, expense: 0, difference: 0 },
        bounds: { minMonth: '2026-11', maxMonth: '2026-11' },
        tags: [],
        movements: [],
      });
      const home = await summary();
      expect(home.balance).toBe(0);
      expect(home.hasMovements).toBe(false);
    });

    it('can be negative', async () => {
      await createMovement(app, token, await expense({ amount: 45_000 }));
      expect((await summary()).balance).toBe(-45_000);
    });

    it('refuses an invalid month', async () => {
      const response = await http()
        .get('/api/v1/movements?month=2026-13')
        .set(bearer(token))
        .expect(400);
      expect(response.body.errors).toEqual([{ field: 'month', code: 'INVALID' }]);
    });
  });

  describe('adjustments (US3; FR-006, FR-007)', () => {
    it('changes the balance but not the month totals, in both directions', async () => {
      const opening = await tagId(app, token, 'income', 'Ajuste');
      await createMovement(app, token, {
        type: 'income',
        amount: 2_000_000,
        concept: 'Saldo inicial',
        date: '2026-11-29',
        tagId: opening,
      });
      let home = await summary();
      expect(home.balance).toBe(2_000_000);
      expect(home.hasMovements).toBe(true);
      expect(home.month.totals).toEqual({ income: 0, expense: 0, difference: 0 });

      const correction = await tagId(app, token, 'expense', 'Ajuste');
      await createMovement(app, token, {
        type: 'expense',
        amount: 50_000,
        concept: 'Ajuste',
        date: '2026-11-29',
        tagId: correction,
      });
      home = await summary();
      expect(home.balance).toBe(1_950_000);
      expect(home.month.totals).toEqual({ income: 0, expense: 0, difference: 0 });
    });
  });

  describe('filter by tag (US4; FR-014)', () => {
    it('groups chips by name across types and filters without changing totals', async () => {
      await seedNovemberMovements(app, token);
      const correction = await tagId(app, token, 'expense', 'Ajuste');
      await createMovement(app, token, {
        type: 'expense',
        amount: 10_000,
        concept: 'Cuadre',
        date: '2026-11-28',
        tagId: correction,
      });

      const all = await movementMonth(app, token, '2026-11');
      expect(all.tags.map((chip) => [chip.name, chip.tagIds.length])).toEqual([
        ['Ajuste', 2],
        ['Mercado', 1],
        ['Salario', 1],
        ['Transporte', 1],
      ]);

      const transport = await tagId(app, token, 'expense', 'Transporte');
      const filtered = await movementMonth(app, token, '2026-11', [transport]);
      expect(filtered.movements.map((m) => m.concept)).toEqual(['Gasolina']);
      expect(filtered.totals).toEqual(all.totals);
      expect(filtered.tags).toEqual(all.tags);

      const adjustmentChip = all.tags.find((chip) => chip.name === 'Ajuste');
      const adjustments = await movementMonth(app, token, '2026-11', adjustmentChip?.tagIds);
      expect(adjustments.movements.map((m) => m.concept)).toEqual(['Cuadre', 'Saldo inicial']);
    });

    it('filters to nothing with a tag id that is not the user', async () => {
      await seedNovemberMovements(app, token);
      const filtered = await movementMonth(app, token, '2026-11', [randomUUID()]);
      expect(filtered.movements).toEqual([]);
    });

    it('refuses a malformed tag id', async () => {
      await http().get('/api/v1/movements?month=2026-11&tagId=x').set(bearer(token)).expect(400);
    });
  });

  describe('GET, PATCH and DELETE /movements/:id (US5; FR-002)', () => {
    let petrol: MovementBody;

    beforeEach(async () => {
      petrol = await createMovement(app, token, {
        type: 'expense',
        amount: 80_000,
        concept: 'Gasolina',
        date: '2026-11-27',
        tagId: await tagId(app, token, 'expense', 'Transporte'),
      });
    });

    it('reads one movement', async () => {
      const response = await http()
        .get(`/api/v1/movements/${petrol.id}`)
        .set(bearer(token))
        .expect(200);
      expect(response.body).toEqual(petrol);
    });

    it('edits the amount and moves it to another month', async () => {
      const edited = await patch(petrol.id, { amount: 85_000, date: '2026-10-31' }).expect(200);
      expect(edited.body).toMatchObject({
        amount: 85_000,
        date: '2026-10-31',
        concept: 'Gasolina',
      });
      expect((await movementMonth(app, token, '2026-11')).movements).toEqual([]);
      expect((await movementMonth(app, token, '2026-10')).totals.expense).toBe(85_000);
      expect((await summary()).balance).toBe(-85_000);
    });

    it('changes the type only together with a tag of the new type', async () => {
      const mismatch = await patch(petrol.id, { type: 'income' }).expect(400);
      expect(mismatch.body.errors).toEqual([{ field: 'tagId', code: 'TYPE_MISMATCH' }]);

      const other = await tagId(app, token, 'income', 'Otros');
      const edited = await patch(petrol.id, { type: 'income', tagId: other }).expect(200);
      expect(edited.body).toMatchObject({ type: 'income', tag: { id: other, name: 'Otros' } });
      expect((await summary()).balance).toBe(80_000);
    });

    it('validates the edit (empty body, future date)', async () => {
      await patch(petrol.id, {}).expect(400);
      const future = await patch(petrol.id, { date: '2026-12-01' }).expect(400);
      expect(future.body.errors).toEqual([{ field: 'date', code: 'FUTURE' }]);
    });

    it('deletes it (204) and the balance goes back', async () => {
      await http().delete(`/api/v1/movements/${petrol.id}`).set(bearer(token)).expect(204);
      await http().get(`/api/v1/movements/${petrol.id}`).set(bearer(token)).expect(404);
      expect((await summary()).balance).toBe(0);
    });

    it('answers 404 for missing and malformed ids', async () => {
      await http().get(`/api/v1/movements/${randomUUID()}`).set(bearer(token)).expect(404);
      await patch('no-es-un-uuid', { amount: 1 }).expect(404);
      await http().delete(`/api/v1/movements/${randomUUID()}`).set(bearer(token)).expect(404);
    });
  });

  it('requires authentication', async () => {
    await http().get('/api/v1/movements?month=2026-11').expect(401);
    await http().post('/api/v1/movements').send({}).expect(401);
  });
});
