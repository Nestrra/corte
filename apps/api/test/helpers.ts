/**
 * Shared helpers for the e2e suites (specs 001–005). Each suite boots its own app, so the in-memory
 * rate-limit storage starts empty (research.md R4).
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PasswordService } from '../src/auth/password.service';
import { BackgroundTasks } from '../src/common/background-tasks';
import { CLOCK, type Clock } from '../src/common/clock';
import { PUSH_CLIENT } from '../src/notifications/push-client';
import { PrismaService } from '../src/prisma/prisma.service';
import { FakePushClient } from './fake-push-client';

export const TEST_DATABASE_URL = process.env.DATABASE_URL;
export const TEST_JWT_SECRET = 'e2e-test-secret-with-at-least-32-chars!!';

export type TestEnv = Partial<
  Record<
    | 'DATABASE_URL'
    | 'APP_ENV'
    | 'GIT_SHA'
    | 'SWAGGER_ENABLED'
    | 'JWT_SECRET'
    | 'TRUST_PROXY'
    | 'JOBS_ENABLED',
    string | undefined
  >
>;

/** Fixed instant of the spec 002 e2e (research.md R3): 21 Nov in Bogotá, 22 Nov in Madrid. */
export const FIXED_NOW = new Date('2026-11-22T02:30:00Z');

/** Fixed instant of the spec 004 e2e: 23 Nov 2026 in Bogotá (10:00 there). */
export const HOME_NOW = new Date('2026-11-23T15:00:00Z');

/** Fixed instant of the spec 006 e2e: 25 Nov 2026 in Bogotá (10:00 there). */
export const ALERTS_NOW = new Date('2026-11-25T15:00:00Z');

/** A clock the test moves (spec 006: reminder hours, receipts after 15 minutes). */
export class MutableClock implements Clock {
  private current: Date;

  constructor(start: Date) {
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

export interface TestAppOptions {
  /** Replaces the Clock provider with a fixed instant. */
  now?: Date;
  /** Replaces the Clock provider with a clock the test moves. */
  clock?: MutableClock;
  /** Replaces PUSH_CLIENT (Expo) with a fake. Without it, a fresh fake is used: never the network. */
  push?: FakePushClient;
}

export async function createTestApp(
  overrides: TestEnv = {},
  options: TestAppOptions = {},
): Promise<INestApplication> {
  if (!TEST_DATABASE_URL) throw new Error('DATABASE_URL must point to the test database');
  const env: TestEnv = {
    DATABASE_URL: TEST_DATABASE_URL,
    APP_ENV: 'test',
    GIT_SHA: '',
    SWAGGER_ENABLED: 'false',
    JWT_SECRET: TEST_JWT_SECRET,
    TRUST_PROXY: '0',
    // spec 006: the cron never fires in the e2e; suites call NotificationsJobs.runOnce().
    JOBS_ENABLED: 'false',
    ...overrides,
  };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  let builder = Test.createTestingModule({ imports: [AppModule.register()] });
  if (options.clock) {
    builder = builder.overrideProvider(CLOCK).useValue(options.clock);
  } else if (options.now) {
    const fixed = options.now;
    const clock: Clock = { now: () => new Date(fixed) };
    builder = builder.overrideProvider(CLOCK).useValue(clock);
  }
  builder = builder.overrideProvider(PUSH_CLIENT).useValue(options.push ?? new FakePushClient());
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication({ logger: false });
  configureApp(app);
  await app.init();
  return app;
}

/**
 * Deletes every user (and, by cascade, cards, purchases, installments, statements, recurring
 * payments, their occurrences, devices, notifications and dispatches) and the push tickets, which
 * have no user.
 */
export async function resetDatabase(app: INestApplication): Promise<void> {
  await app.get(BackgroundTasks).drain();
  await app.get(PrismaService).$executeRawUnsafe('TRUNCATE TABLE "users", "push_tickets" CASCADE');
}

export interface TestUserInput {
  name?: string;
  email: string;
  password: string;
  mustChangePassword?: boolean;
}

/** Creates a user directly in the database (bypasses the API and its rate limits). */
export async function createUser(app: INestApplication, input: TestUserInput) {
  const passwordHash = await app.get(PasswordService).hash(input.password);
  return app.get(PrismaService).user.create({
    data: {
      name: input.name ?? 'Usuario de prueba',
      email: input.email,
      passwordHash,
      mustChangePassword: input.mustChangePassword ?? false,
    },
  });
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
    timezone: string;
    mustChangePassword: boolean;
  };
}

/** Logs in through the API and returns the AuthResult (fails the test on non-200). */
export async function login(
  app: INestApplication,
  email: string,
  password: string,
): Promise<AuthResult> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);
  return response.body as AuthResult;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Valid card body (quickstart.md B2); tests override what they need. */
export const VALID_CARD = {
  name: 'Visa principal',
  color: 'verde',
  last4: '4821',
  cutoffDay: 8,
  dueDay: 25,
  creditLimit: 5_000_000,
  cycleBudget: 2_000_000,
} as const;

export interface CardBody {
  id: string;
  name: string;
  color: string;
  last4: string | null;
  cutoffDay: number;
  dueDay: number;
  creditLimit: number;
  cycleBudget: number;
  availableCredit: number;
  totalDebt: number;
  annualRate: number | null;
  remindCutoffDays: number;
  remindDueDays: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Creates a card through the API (fails the test on non-201). */
export async function createCard(
  app: INestApplication,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<CardBody> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/cards')
    .set(bearer(token))
    .send({ ...VALID_CARD, ...overrides })
    .expect(201);
  return response.body as CardBody;
}

/** Valid purchase body (spec 003 quickstart.md B3); tests override what they need. */
export const VALID_PURCHASE = {
  amount: 300_000,
  concept: 'Mercado',
  purchaseDate: '2026-11-09',
  installmentCount: 1,
} as const;

export interface PlanInstallmentBody {
  number: number;
  cutoffDate: string;
  dueDate: string;
  principal: number;
  interest: number;
  statementId: string;
  statementStatus: 'open' | 'due' | 'overdue' | 'paid';
}

export interface PurchaseBody {
  id: string;
  cardId: string;
  amount: number;
  concept: string;
  purchaseDate: string;
  installmentCount: number;
  noInterest: boolean;
  annualRate: number | null;
  createdAt: string;
  updatedAt: string;
  installments: PlanInstallmentBody[];
}

export interface StatementBody {
  id: string;
  cardId: string;
  cutoffDate: string;
  dueDate: string;
  status: 'open' | 'due' | 'overdue' | 'paid';
  total: number;
  hasInterest: boolean;
  installmentsInStatement: number;
  paidAt: string | null;
  paidAmount: number | null;
}

/** Registers a purchase through the API (fails the test on non-201). */
export async function createPurchase(
  app: INestApplication,
  token: string,
  cardId: string,
  overrides: Record<string, unknown> = {},
): Promise<PurchaseBody> {
  const response = await request(app.getHttpServer())
    .post(`/api/v1/cards/${cardId}/purchases`)
    .set(bearer(token))
    .send({ ...VALID_PURCHASE, ...overrides })
    .expect(201);
  return response.body as PurchaseBody;
}

/** GET /cards/:id/statements (fails the test on non-200). */
export async function listStatements(
  app: INestApplication,
  token: string,
  cardId: string,
): Promise<StatementBody[]> {
  const response = await request(app.getHttpServer())
    .get(`/api/v1/cards/${cardId}/statements`)
    .set(bearer(token))
    .expect(200);
  return response.body as StatementBody[];
}

/** The statement of a card with this cutoff date, or undefined. */
export async function statementByCutoff(
  app: INestApplication,
  token: string,
  cardId: string,
  cutoffDate: string,
): Promise<StatementBody | undefined> {
  const statements = await listStatements(app, token, cardId);
  return statements.find((statement) => statement.cutoffDate === cutoffDate);
}

/** Creates a user and logs in; returns the session (helper for the spec 003 suites). */
export async function signUp(
  app: INestApplication,
  email: string,
  password = 'clave-segura-1',
): Promise<AuthResult> {
  await createUser(app, { name: email.split('@')[0], email, password });
  return login(app, email, password);
}

export interface LedgerRowCounts {
  purchases: number;
  installments: number;
  statements: number;
  availableCredit: number;
}

/** What a card has stored, to prove that an operation wrote nothing (spec 004 SC-002). */
export async function countLedgerRows(
  app: INestApplication,
  token: string,
  cardId: string,
): Promise<LedgerRowCounts> {
  const prisma = app.get(PrismaService);
  const [purchases, installments, statements, card] = await Promise.all([
    prisma.purchase.count({ where: { cardId } }),
    prisma.installment.count({ where: { purchase: { cardId } } }),
    prisma.statement.count({ where: { cardId } }),
    request(app.getHttpServer()).get(`/api/v1/cards/${cardId}`).set(bearer(token)).expect(200),
  ]);
  return {
    purchases,
    installments,
    statements,
    availableCredit: (card.body as CardBody).availableCredit,
  };
}

/** Valid recurring payment body (spec 005 quickstart.md B3); tests override what they need. */
export const VALID_RECURRING = {
  name: 'Arriendo',
  amount: 1_200_000,
  frequency: 'monthly',
  firstDueDate: '2026-11-01',
} as const;

export interface RecurringBody {
  id: string;
  name: string;
  amount: number;
  frequency: 'monthly' | 'annual';
  anchorDate: string;
  status: 'active' | 'paused';
  nextDueDate: string | null;
}

export interface OccurrenceBody {
  id: string;
  recurringPaymentId: string;
  name: string;
  frequency: 'monthly' | 'annual';
  dueDate: string;
  expectedAmount: number;
  paidAmount: number | null;
  paidAt: string | null;
  status: 'pending' | 'overdue' | 'paid';
  paymentDeleted: boolean;
}

export interface MonthViewBody {
  month: string;
  today: string;
  bounds: { first: string; last: string };
  hasPayments: boolean;
  totals: { total: number; paid: number; remaining: number };
  items: OccurrenceBody[];
}

/** Creates a recurring payment through the API (fails the test on non-201). */
export async function createRecurring(
  app: INestApplication,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<RecurringBody> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/recurring')
    .set(bearer(token))
    .send({ ...VALID_RECURRING, ...overrides })
    .expect(201);
  return response.body as RecurringBody;
}

/** GET /recurring/occurrences?month= (fails the test on non-200). */
export async function monthView(
  app: INestApplication,
  token: string,
  month: string,
): Promise<MonthViewBody> {
  const response = await request(app.getHttpServer())
    .get('/api/v1/recurring/occurrences')
    .query({ month })
    .set(bearer(token))
    .expect(200);
  return response.body as MonthViewBody;
}

/** The occurrence of a payment by its name in a month view (fails the test when missing). */
export function occurrenceByName(view: MonthViewBody, name: string): OccurrenceBody {
  const occurrence = view.items.find((item) => item.name === name);
  if (!occurrence) throw new Error(`No occurrence of ${name} in ${view.month}`);
  return occurrence;
}

/** Due dates of a payment in a month view, by name. */
export function dueDatesOf(view: MonthViewBody, name: string): string[] {
  return view.items.filter((item) => item.name === name).map((item) => item.dueDate);
}

/** POST /devices with an Expo token (fails the test on non-204). */
export async function registerDevice(
  app: INestApplication,
  accessToken: string,
  pushToken: string,
  platform: 'ios' | 'android' = 'ios',
): Promise<void> {
  await request(app.getHttpServer())
    .post('/api/v1/devices')
    .set(bearer(accessToken))
    .send({ token: pushToken, platform })
    .expect(204);
}

/** An Expo push token for the tests. */
export const pushToken = (name: string) => `ExponentPushToken[${name}]`;

/** Waits for the work that runs after the response (budget alerts). */
export async function drainBackground(app: INestApplication): Promise<void> {
  await app.get(BackgroundTasks).drain();
}

/** Fixed instant of the spec 007 e2e: 29 Nov 2026 in Bogotá (10:00 there). */
export const MOVEMENTS_NOW = new Date('2026-11-29T15:00:00Z');

/**
 * Spec 007: with MOVEMENTS_NOW, a purchase of 2026-11-15 falls in the 2026-11-20 statement, due on
 * 2026-12-05: cut and unpaid, so it can be paid (a 2026-11-08 statement with due day 25 would be
 * created already paid, spec 003 FR-030).
 */
export const DUE_CARD = { cutoffDay: 20, dueDay: 5 } as const;

export interface TagBody {
  id: string;
  type: 'income' | 'expense';
  name: string;
  system: 'adjustment' | 'cards' | 'recurring' | null;
  inUse: boolean;
}

export interface MovementBody {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  concept: string;
  date: string;
  tag: { id: string; name: string; system: TagBody['system'] };
  origin:
    | { kind: 'statement'; statementId: string; cardId: string; cardName: string }
    | { kind: 'recurring'; occurrenceId: string; recurringPaymentId: string; name: string }
    | null;
  createdAt: string;
}

export interface MovementMonthBody {
  month: string;
  totals: { income: number; expense: number; difference: number };
  bounds: { minMonth: string; maxMonth: string };
  tags: Array<{ name: string; tagIds: string[] }>;
  movements: MovementBody[];
}

/** GET /tags (fails the test on non-200). */
export async function listTags(app: INestApplication, token: string): Promise<TagBody[]> {
  const response = await request(app.getHttpServer())
    .get('/api/v1/tags')
    .set(bearer(token))
    .expect(200);
  return response.body as TagBody[];
}

/** The id of a tag by type and name (fails the test when missing). */
export async function tagId(
  app: INestApplication,
  token: string,
  type: TagBody['type'],
  name: string,
): Promise<string> {
  const tag = (await listTags(app, token)).find((t) => t.type === type && t.name === name);
  if (!tag) throw new Error(`No ${type} tag named ${name}`);
  return tag.id;
}

/** POST /movements (fails the test on non-201). */
export async function createMovement(
  app: INestApplication,
  token: string,
  body: Record<string, unknown>,
): Promise<MovementBody> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/movements')
    .set(bearer(token))
    .send(body)
    .expect(201);
  return response.body as MovementBody;
}

/** GET /movements?month= (fails the test on non-200). */
export async function movementMonth(
  app: INestApplication,
  token: string,
  month: string,
  tagIds: string[] = [],
): Promise<MovementMonthBody> {
  // Repeated `tagId` (not `tagId[0]`): what the app sends for a chip that groups two tags.
  const query = new URLSearchParams([
    ['month', month],
    ...tagIds.map((id): [string, string] => ['tagId', id]),
  ]);
  const response = await request(app.getHttpServer())
    .get(`/api/v1/movements?${query.toString()}`)
    .set(bearer(token))
    .expect(200);
  return response.body as MovementMonthBody;
}

/** The November movements of spec 007 User Story 2 (saldo $5.170.000). */
export async function seedNovemberMovements(
  app: INestApplication,
  token: string,
): Promise<MovementBody[]> {
  const [adjustment, salary, transport, groceries] = await Promise.all([
    tagId(app, token, 'income', 'Ajuste'),
    tagId(app, token, 'income', 'Salario'),
    tagId(app, token, 'expense', 'Transporte'),
    tagId(app, token, 'expense', 'Mercado'),
  ]);
  const rows = [
    {
      type: 'income',
      amount: 2_000_000,
      concept: 'Saldo inicial',
      date: '2026-11-01',
      tagId: adjustment,
    },
    { type: 'income', amount: 3_500_000, concept: 'Salario', date: '2026-11-25', tagId: salary },
    { type: 'expense', amount: 80_000, concept: 'Gasolina', date: '2026-11-27', tagId: transport },
    {
      type: 'expense',
      amount: 250_000,
      concept: 'Mercado de la semana',
      date: '2026-11-29',
      tagId: groceries,
    },
  ];
  const created: MovementBody[] = [];
  for (const row of rows) created.push(await createMovement(app, token, row));
  return created;
}
