/**
 * Spec 007 — isolation of movements, tags and payment expenses between users (US8; FR-026;
 * constitution principle III). Clock fixed at MOVEMENTS_NOW.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createCard,
  DUE_CARD,
  createMovement,
  createPurchase,
  createRecurring,
  createTestApp,
  listTags,
  monthView,
  movementMonth,
  MOVEMENTS_NOW,
  occurrenceByName,
  resetDatabase,
  seedNovemberMovements,
  signUp,
  statementByCutoff,
  tagId,
  type MovementBody,
} from './helpers';

describe('Movements isolation (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ana: string;
  let beto: string;
  let anaMovements: MovementBody[];

  beforeEach(async () => {
    app = await createTestApp({}, { now: MOVEMENTS_NOW });
    prisma = app.get(PrismaService);
    await resetDatabase(app);
    ana = (await signUp(app, 'ana@ejemplo.com')).accessToken;
    beto = (await signUp(app, 'beto@ejemplo.com')).accessToken;
    anaMovements = await seedNovemberMovements(app, ana);
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const anaMovement = () => anaMovements[3] as MovementBody;

  it('lists, sums and summarizes only the user own movements and tags', async () => {
    const month = await movementMonth(app, beto, '2026-11');
    expect(month.movements).toEqual([]);
    expect(month.tags).toEqual([]);
    expect(month.totals).toEqual({ income: 0, expense: 0, difference: 0 });

    const summary = await http().get('/api/v1/summary').set(bearer(beto)).expect(200);
    expect(summary.body.balance).toBe(0);
    expect(summary.body.hasMovements).toBe(false);

    const anaTagIds = new Set((await listTags(app, ana)).map((t) => t.id));
    const betoTags = await listTags(app, beto);
    expect(betoTags).toHaveLength(14);
    expect(betoTags.every((t) => !anaTagIds.has(t.id))).toBe(true);
    expect(betoTags.every((t) => !t.inUse)).toBe(true);
  });

  it('answers 404 for another user movement on GET, PATCH and DELETE and changes nothing', async () => {
    const id = anaMovement().id;
    await http().get(`/api/v1/movements/${id}`).set(bearer(beto)).expect(404);
    await http().patch(`/api/v1/movements/${id}`).set(bearer(beto)).send({ amount: 1 }).expect(404);
    await http().delete(`/api/v1/movements/${id}`).set(bearer(beto)).expect(404);

    const same = await http().get(`/api/v1/movements/${id}`).set(bearer(ana)).expect(200);
    expect(same.body).toEqual(anaMovement());
  });

  it('answers 404 for another user tag on PATCH and DELETE', async () => {
    const { body } = await http()
      .post('/api/v1/tags')
      .set(bearer(ana))
      .send({ type: 'expense', name: 'Mascotas' })
      .expect(201);
    await http().patch(`/api/v1/tags/${body.id}`).set(bearer(beto)).send({ name: 'X' }).expect(404);
    await http().delete(`/api/v1/tags/${body.id}`).set(bearer(beto)).expect(404);
    expect((await listTags(app, ana)).find((t) => t.id === body.id)?.name).toBe('Mascotas');
  });

  it('refuses another user tag in a movement (400 tagId NOT_FOUND)', async () => {
    const anaGroceries = await tagId(app, ana, 'expense', 'Mercado');
    const created = await http()
      .post('/api/v1/movements')
      .set(bearer(beto))
      .send({ type: 'expense', amount: 1, concept: 'x', date: '2026-11-29', tagId: anaGroceries })
      .expect(400);
    expect(created.body.errors).toEqual([{ field: 'tagId', code: 'NOT_FOUND' }]);

    const own = await createMovement(app, beto, {
      type: 'expense',
      amount: 1,
      concept: 'x',
      date: '2026-11-29',
      tagId: await tagId(app, beto, 'expense', 'Mercado'),
    });
    const edited = await http()
      .patch(`/api/v1/movements/${own.id}`)
      .set(bearer(beto))
      .send({ tagId: anaGroceries })
      .expect(400);
    expect(edited.body.errors).toEqual([{ field: 'tagId', code: 'NOT_FOUND' }]);
  });

  it('answers 404 when the retry id belongs to another user (R8)', async () => {
    await http()
      .post('/api/v1/movements')
      .set(bearer(beto))
      .send({
        id: anaMovement().id,
        type: 'expense',
        amount: 1,
        concept: 'x',
        date: '2026-11-29',
        tagId: await tagId(app, beto, 'expense', 'Mercado'),
      })
      .expect(404);
    await expect(prisma.movement.count()).resolves.toBe(4);
  });

  it('does not filter by another user tag', async () => {
    const anaTransport = await tagId(app, ana, 'expense', 'Transporte');
    const month = await movementMonth(app, beto, '2026-11', [anaTransport]);
    expect(month.movements).toEqual([]);
  });

  it('cannot pay another user statement or occurrence, and no expense is created', async () => {
    const card = await createCard(app, ana, DUE_CARD);
    await createPurchase(app, ana, card.id, { purchaseDate: '2026-11-15' });
    const statement = await statementByCutoff(app, ana, card.id, '2026-11-20');
    await createRecurring(app, ana, {
      name: 'Gimnasio',
      amount: 120_000,
      firstDueDate: '2026-11-10',
    });
    const occurrence = occurrenceByName(await monthView(app, ana, '2026-11'), 'Gimnasio');

    await http()
      .post(`/api/v1/statements/${statement?.id ?? ''}/payment`)
      .set(bearer(beto))
      .send({ deductFromBalance: true })
      .expect(404);
    await http()
      .post(`/api/v1/occurrences/${occurrence.id}/payment`)
      .set(bearer(beto))
      .send({ deductFromBalance: true })
      .expect(404);
    await expect(prisma.movement.count()).resolves.toBe(4);
  });
});
