/**
 * Spec 007 — /api/v1/tags (US1, US3; FR-009 – FR-010b; research.md R3 – R5). Clock fixed at
 * MOVEMENTS_NOW: today is 2026-11-29 in America/Bogota.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  bearer,
  createMovement,
  createTestApp,
  listTags,
  MOVEMENTS_NOW,
  resetDatabase,
  signUp,
  tagId,
  type TagBody,
} from './helpers';

describe('Tags (e2e)', () => {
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
  const create = (body: object) => http().post('/api/v1/tags').set(bearer(token)).send(body);
  const rename = (id: string, name: string) =>
    http().patch(`/api/v1/tags/${id}`).set(bearer(token)).send({ name });
  const remove = (id: string) => http().delete(`/api/v1/tags/${id}`).set(bearer(token));
  const names = (tags: TagBody[], type: TagBody['type']) =>
    tags.filter((t) => t.type === type).map((t) => [t.name, t.system]);

  describe('GET /tags and lazy defaults (FR-009, R3)', () => {
    it('creates the 14 system and initial tags on the first call, once', async () => {
      const first = await listTags(app, token);
      expect(first).toHaveLength(14);
      expect(names(first, 'expense')).toEqual([
        ['Ajuste', 'adjustment'],
        ['Entretenimiento', null],
        ['Hogar', null],
        ['Mercado', null],
        ['Otros', null],
        ['Pagos recurrentes', 'recurring'],
        ['Restaurantes', null],
        ['Salud', null],
        ['Servicios', null],
        ['Tarjetas', 'cards'],
        ['Transporte', null],
      ]);
      expect(names(first, 'income')).toEqual([
        ['Ajuste', 'adjustment'],
        ['Otros', null],
        ['Salario', null],
      ]);
      expect(first.every((t) => !t.inUse)).toBe(true);

      await expect(listTags(app, token)).resolves.toHaveLength(14);
    });

    it('creates them only once under concurrent first calls', async () => {
      await Promise.all([listTags(app, token), listTags(app, token), listTags(app, token)]);
      await expect(listTags(app, token)).resolves.toHaveLength(14);
    });

    it('does not bring back an initial tag the user deleted', async () => {
      await remove(await tagId(app, token, 'expense', 'Salud')).expect(204);

      const tags = await listTags(app, token);
      expect(tags).toHaveLength(13);
      expect(tags.some((t) => t.name === 'Salud')).toBe(false);
    });

    it('marks a tag with movements as in use', async () => {
      const groceries = await tagId(app, token, 'expense', 'Mercado');
      await createMovement(app, token, {
        type: 'expense',
        amount: 10_000,
        concept: 'Pan',
        date: '2026-11-29',
        tagId: groceries,
      });
      const tag = (await listTags(app, token)).find((t) => t.id === groceries);
      expect(tag?.inUse).toBe(true);
    });
  });

  describe('POST /tags (FR-010)', () => {
    it('creates an own tag (201) and returns it with the same name in any case or accents (200)', async () => {
      const created = await create({ type: 'expense', name: '  Mascotas ' }).expect(201);
      expect(created.body).toMatchObject({
        type: 'expense',
        name: 'Mascotas',
        system: null,
        inUse: false,
      });

      const again = await create({ type: 'expense', name: 'MASCÓTAS' }).expect(200);
      expect(again.body.id).toBe(created.body.id);
      expect(again.body.name).toBe('Mascotas');
    });

    it('allows the same name in the other type and collapses inner spaces', async () => {
      const expense = await create({ type: 'expense', name: 'Comida   rápida' }).expect(201);
      const income = await create({ type: 'income', name: 'comida rapida' }).expect(201);
      expect(expense.body.name).toBe('Comida rápida');
      expect(income.body.id).not.toBe(expense.body.id);
    });

    it('returns the system tag for its name instead of creating another', async () => {
      const response = await create({ type: 'income', name: 'ajuste' }).expect(200);
      expect(response.body.system).toBe('adjustment');
    });

    it('validates the name and the type (data-model.md → Tag.name, Tag.type)', async () => {
      const empty = await create({ type: 'expense', name: '   ' }).expect(400);
      expect(empty.body.errors).toEqual([{ field: 'name', code: 'REQUIRED' }]);
      const long = await create({ type: 'expense', name: 'a'.repeat(21) }).expect(400);
      expect(long.body.errors).toEqual([{ field: 'name', code: 'TOO_LONG' }]);
      const type = await create({ type: 'transfer', name: 'X' }).expect(400);
      expect(type.body.errors).toEqual([{ field: 'type', code: 'INVALID' }]);
    });
  });

  describe('PATCH and DELETE /tags/:id (FR-010a, R5)', () => {
    it('renames and deletes an own tag without movements', async () => {
      const { body } = await create({ type: 'expense', name: 'Mascotas' }).expect(201);

      const renamed = await rename(body.id, 'Perros').expect(200);
      expect(renamed.body).toMatchObject({ id: body.id, name: 'Perros', inUse: false });

      await remove(body.id).expect(204);
      expect((await listTags(app, token)).some((t) => t.id === body.id)).toBe(false);
    });

    it('refuses an own tag in use with 409 TAG_IN_USE and changes nothing', async () => {
      const groceries = await tagId(app, token, 'expense', 'Mercado');
      await createMovement(app, token, {
        type: 'expense',
        amount: 250_000,
        concept: 'Mercado de la semana',
        date: '2026-11-29',
        tagId: groceries,
      });

      expect((await rename(groceries, 'Súper').expect(409)).body.code).toBe('TAG_IN_USE');
      expect((await remove(groceries).expect(409)).body.code).toBe('TAG_IN_USE');
      const tag = (await listTags(app, token)).find((t) => t.id === groceries);
      expect(tag).toMatchObject({ name: 'Mercado', inUse: true });
    });

    it('allows it again once its last movement is deleted', async () => {
      const groceries = await tagId(app, token, 'expense', 'Mercado');
      const movement = await createMovement(app, token, {
        type: 'expense',
        amount: 1_000,
        concept: 'Pan',
        date: '2026-11-29',
        tagId: groceries,
      });
      await rename(groceries, 'Súper').expect(409);

      await http().delete(`/api/v1/movements/${movement.id}`).set(bearer(token)).expect(204);
      await rename(groceries, 'Súper').expect(200);
    });

    it('refuses system tags with 409 TAG_SYSTEM', async () => {
      for (const [type, name] of [
        ['income', 'Ajuste'],
        ['expense', 'Tarjetas'],
        ['expense', 'Pagos recurrentes'],
      ] as const) {
        const id = await tagId(app, token, type, name);
        expect((await rename(id, 'Otra').expect(409)).body.code).toBe('TAG_SYSTEM');
        expect((await remove(id).expect(409)).body.code).toBe('TAG_SYSTEM');
      }
    });

    it('refuses a name another tag of the type has with 409 TAG_NAME_TAKEN', async () => {
      const { body } = await create({ type: 'expense', name: 'Mascotas' }).expect(201);
      const taken = await rename(body.id, 'mércado').expect(409);
      expect(taken.body.code).toBe('TAG_NAME_TAKEN');
      // Changing only the case of its own name is fine.
      await rename(body.id, 'MASCOTAS').expect(200);
    });

    it('answers 404 for missing or malformed ids', async () => {
      await rename('00000000-0000-4000-8000-000000000000', 'X').expect(404);
      await remove('no-es-un-uuid').expect(404);
    });

    it('validates the new name', async () => {
      const { body } = await create({ type: 'expense', name: 'Mascotas' }).expect(201);
      const response = await rename(body.id, '').expect(400);
      expect(response.body.errors).toEqual([{ field: 'name', code: 'REQUIRED' }]);
    });
  });

  it('requires authentication', async () => {
    await http().get('/api/v1/tags').expect(401);
  });

  it('keeps the seeded marker on the user (research.md R3)', async () => {
    await listTags(app, token);
    const user = await app.get(PrismaService).user.findFirstOrThrow();
    expect(user.tagsSeededAt).not.toBeNull();
  });
});
