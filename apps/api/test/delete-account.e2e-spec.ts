/** US5 — DELETE /api/v1/me (FR-015, FR-020–FR-022). */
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
  createUser,
  login,
  monthView,
  MOVEMENTS_NOW,
  occurrenceByName,
  resetDatabase,
  seedNovemberMovements,
  statementByCutoff,
} from './helpers';

describe('DELETE /me (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(app);
    await createUser(app, { email: 'ana@ejemplo.com', password: 'clave-segura-1' });
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const deleteMe = (token: string, password: string) =>
    http().delete('/api/v1/me').set(bearer(token)).send({ password });

  it('rejects a wrong password and deletes nothing (401 INVALID_PASSWORD)', async () => {
    const session = await login(app, 'ana@ejemplo.com', 'clave-segura-1');

    const response = await deleteMe(session.accessToken, 'equivocada').expect(401);

    expect(response.body.code).toBe('INVALID_PASSWORD');
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it('counts wrong passwords toward the email lockout (then 429, nothing deleted)', async () => {
    const session = await login(app, 'ana@ejemplo.com', 'clave-segura-1');
    for (let i = 0; i < 5; i++) {
      await deleteMe(session.accessToken, 'equivocada').expect(401);
    }

    const locked = await deleteMe(session.accessToken, 'clave-segura-1').expect(429);

    expect(locked.body.code).toBe('RATE_LIMITED');
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it('deletes the account and all its data with the right password (204)', async () => {
    const phone = await login(app, 'ana@ejemplo.com', 'clave-segura-1');
    const tablet = await login(app, 'ana@ejemplo.com', 'clave-segura-1');

    await deleteMe(phone.accessToken, 'clave-segura-1').expect(204);

    await expect(prisma.user.count()).resolves.toBe(0);
    await expect(prisma.refreshToken.count()).resolves.toBe(0);
    const other = await http().get('/api/v1/me').set(bearer(tablet.accessToken)).expect(401);
    expect(other.body.code).toBe('SESSION_REVOKED');

    const relogin = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'ana@ejemplo.com', password: 'clave-segura-1' })
      .expect(401);
    expect(relogin.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('spec 007 FR-027: deletes movements (with and without origin) and tags', async () => {
    // The movement dates of the helpers need today = 2026-11-29.
    await app.close();
    app = await createTestApp({}, { now: MOVEMENTS_NOW });
    prisma = app.get(PrismaService);
    const session = await login(app, 'ana@ejemplo.com', 'clave-segura-1');
    const token = session.accessToken;
    await seedNovemberMovements(app, token);
    const card = await createCard(app, token, DUE_CARD);
    await createPurchase(app, token, card.id, { purchaseDate: '2026-11-15' });
    const statement = await statementByCutoff(app, token, card.id, '2026-11-20');
    await http()
      .post(`/api/v1/statements/${statement?.id ?? ''}/payment`)
      .set(bearer(token))
      .send({ deductFromBalance: true })
      .expect(200);
    await createRecurring(app, token, { name: 'Gimnasio', firstDueDate: '2026-11-10' });
    const occurrence = occurrenceByName(await monthView(app, token, '2026-11'), 'Gimnasio');
    await http()
      .post(`/api/v1/occurrences/${occurrence.id}/payment`)
      .set(bearer(token))
      .send({ deductFromBalance: true })
      .expect(200);
    await expect(prisma.movement.count()).resolves.toBe(6);

    await deleteMe(token, 'clave-segura-1').expect(204);

    await expect(prisma.movement.count()).resolves.toBe(0);
    await expect(prisma.tag.count()).resolves.toBe(0);
    await expect(prisma.statement.count()).resolves.toBe(0);
  });

  it('frees the email for a new registration (FR-022)', async () => {
    const session = await login(app, 'ana@ejemplo.com', 'clave-segura-1');
    await deleteMe(session.accessToken, 'clave-segura-1').expect(204);

    await http()
      .post('/api/v1/auth/register')
      .send({ name: 'Ana', email: 'ana@ejemplo.com', password: 'nueva-clave-1' })
      .expect(201);
  });
});
