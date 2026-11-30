import {
  balanceOf,
  monthRange,
  monthTotalsOf,
  movementMonthBounds,
  validateMovementDate,
  yearMonthOf,
  type IsoDate,
  type MonthKey,
  type MovementTotals,
  type MovementSums,
  type MovementType,
  type TagSystemKey,
} from '@corte/domain';
import { Injectable } from '@nestjs/common';
import { toBigIntAmount, toNumberAmount } from '../cards/card.mapper';
import { AppErrors } from '../common/errors';
import { fromDbDate, toDbDate } from '../common/iso-date';
import { isUniqueViolation } from '../common/prisma-errors';
import { isUuid } from '../common/uuid';
import type { Movement, Tag } from '../generated/prisma/client';
import { LedgerService, type Db } from '../ledger/ledger.service';
import { PrismaService } from '../prisma/prisma.service';
import { TagsService } from '../tags/tags.service';
import {
  MOVEMENT_INCLUDE,
  toPublicMovement,
  type MovementMonth,
  type PublicMovement,
} from './movement.mapper';
import type {
  CreateMovementInput,
  MovementMonthQuery,
  UpdateMovementInput,
} from './movements.schemas';

/** The payment that created an expense (research.md R6). */
export type MovementOrigin = { statementId: string } | { recurringOccurrenceId: string };

export interface PaymentExpense {
  concept: string;
  amount: bigint;
  date: IsoDate;
  systemKey: Extract<TagSystemKey, 'cards' | 'recurring'>;
}

/** The balance part of GET /summary (research.md R9). */
export interface BalanceSummary {
  balance: number;
  hasMovements: boolean;
  month: { month: MonthKey; totals: MovementTotals };
}

const ORDER = [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }] as const;

/**
 * Movements of the authenticated user (spec 007; research.md R1, R6, R8, R9, R12). Everything is
 * filtered by `user_id` from the token (principle III); a foreign, missing or malformed id answers
 * 404. The balance and the month totals are sums by type and adjustment, combined by @corte/domain.
 */
@Injectable()
export class MovementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly tags: TagsService,
  ) {}

  /** GET /movements: totals (never filtered), bounds, chips and the (filtered) list of a month. */
  async month(userId: string, query: MovementMonthQuery): Promise<MovementMonth> {
    await this.tags.ensureDefaults(this.prisma, userId);
    const today = await this.ledger.todayFor(userId);
    const { from, to } = monthRange(query.month);
    const inMonth = { userId, date: { gte: toDbDate(from), lte: toDbDate(to) } };
    const [sums, oldest, monthTags, movements] = await Promise.all([
      this.sums(userId, from, to),
      this.prisma.movement.aggregate({ where: { userId }, _min: { date: true } }),
      this.prisma.tag.findMany({
        where: { userId, movements: { some: inMonth } },
        orderBy: [{ nameKey: 'asc' }, { type: 'asc' }],
      }),
      this.prisma.movement.findMany({
        where: query.tagId.length > 0 ? { ...inMonth, tagId: { in: query.tagId } } : inMonth,
        include: MOVEMENT_INCLUDE,
        orderBy: [...ORDER],
      }),
    ]);
    const oldestDate = oldest._min.date ? fromDbDate(oldest._min.date) : null;
    return {
      month: query.month,
      totals: monthTotalsOf(sums),
      bounds: movementMonthBounds(oldestDate, today),
      tags: chipsOf(monthTags),
      movements: movements.map(toPublicMovement),
    };
  }

  async get(userId: string, id: string): Promise<PublicMovement> {
    return toPublicMovement(await this.findOwned(this.prisma, userId, id));
  }

  /**
   * FR-001, FR-004 (R8): an `id` already used by this user returns that movement unchanged
   * (`created: false`); one used by another user answers 404.
   */
  async create(
    userId: string,
    input: CreateMovementInput,
  ): Promise<{ movement: PublicMovement; created: boolean }> {
    if (input.id) {
      const existing = await this.findById(input.id);
      if (existing) return this.retried(userId, existing.id, existing.userId);
    }
    try {
      const id = await this.prisma.$transaction(async (tx) => {
        await this.tags.ensureDefaults(tx, userId);
        const today = await this.ledger.todayFor(userId, tx);
        this.checkDate(input.date, today);
        await this.checkTag(tx, userId, input.tagId, input.type);
        const movement = await tx.movement.create({
          data: {
            ...(input.id ? { id: input.id } : {}),
            userId,
            type: input.type,
            amount: toBigIntAmount(input.amount),
            concept: input.concept,
            date: toDbDate(input.date),
            tagId: input.tagId,
          },
        });
        return movement.id;
      });
      return { movement: await this.get(userId, id), created: true };
    } catch (error) {
      // The same id sent twice at once: the second request returns the first one's movement.
      if (!input.id || !isUniqueViolation(error)) throw error;
      const raced = await this.findById(input.id);
      if (!raced) throw error;
      return this.retried(userId, raced.id, raced.userId);
    }
  }

  /** FR-002, FR-003: only movements registered by hand. */
  async update(userId: string, id: string, input: UpdateMovementInput): Promise<PublicMovement> {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockEditable(tx, userId, id);
      if (input.date !== undefined) {
        this.checkDate(input.date, await this.ledger.todayFor(userId, tx));
      }
      const type = input.type ?? current.type;
      const tagId = input.tagId ?? current.tagId;
      if (input.type !== undefined || input.tagId !== undefined) {
        await this.checkTag(tx, userId, tagId, type);
      }
      await tx.movement.update({
        where: { id: current.id },
        data: {
          type,
          tagId,
          ...(input.amount !== undefined ? { amount: toBigIntAmount(input.amount) } : {}),
          ...(input.concept !== undefined ? { concept: input.concept } : {}),
          ...(input.date !== undefined ? { date: toDbDate(input.date) } : {}),
        },
      });
    });
    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const current = await this.lockEditable(tx, userId, id);
      await tx.movement.delete({ where: { id: current.id } });
    });
  }

  /** GET /summary: balance to date, whether there is any movement and the current month. */
  async balanceSummary(userId: string, today: IsoDate): Promise<BalanceSummary> {
    const month = yearMonthOf(today);
    const { from, to } = monthRange(month);
    const [all, monthSums] = await Promise.all([this.sums(userId), this.sums(userId, from, to)]);
    return {
      balance: balanceOf(all),
      hasMovements: all.length > 0,
      month: { month, totals: monthTotalsOf(monthSums) },
    };
  }

  /**
   * R6: the expense of a payment made with deductFromBalance, inside the payment's transaction.
   * The unique origin columns guarantee at most one per payment.
   */
  async createFromPayment(
    tx: Db,
    userId: string,
    origin: MovementOrigin,
    expense: PaymentExpense,
  ): Promise<void> {
    const tag = await this.tags.ensureSystemTag(tx, userId, 'expense', expense.systemKey);
    await tx.movement.create({
      data: {
        userId,
        type: 'expense',
        amount: expense.amount,
        concept: expense.concept,
        date: toDbDate(expense.date),
        tagId: tag.id,
        ...origin,
      },
    });
  }

  /** R6: undoing a payment removes the expense it created, if any. */
  async deleteForOrigin(tx: Db, origin: MovementOrigin): Promise<void> {
    await tx.movement.deleteMany({ where: origin });
  }

  // --- internals -----------------------------------------------------------------------------

  /** Sums by type and adjustment, for all time or between two dates (R1). */
  private async sums(userId: string, from?: IsoDate, to?: IsoDate): Promise<MovementSums[]> {
    const rows =
      from !== undefined && to !== undefined
        ? await this.prisma.$queryRaw<SumRow[]>`
            SELECT m.type::text AS type,
                   COALESCE(t.system_key = 'adjustment', false) AS is_adjustment,
                   SUM(m.amount) AS amount
            FROM movements m JOIN tags t ON t.id = m.tag_id
            WHERE m.user_id = ${userId}::uuid
              AND m.date BETWEEN ${from}::date AND ${to}::date
            GROUP BY 1, 2`
        : await this.prisma.$queryRaw<SumRow[]>`
            SELECT m.type::text AS type,
                   COALESCE(t.system_key = 'adjustment', false) AS is_adjustment,
                   SUM(m.amount) AS amount
            FROM movements m JOIN tags t ON t.id = m.tag_id
            WHERE m.user_id = ${userId}::uuid
            GROUP BY 1, 2`;
    return rows.map((row) => ({
      type: row.type,
      isAdjustment: row.is_adjustment,
      amount: toNumberAmount(BigInt(row.amount)),
    }));
  }

  private async retried(
    userId: string,
    id: string,
    ownerId: string,
  ): Promise<{ movement: PublicMovement; created: boolean }> {
    if (ownerId !== userId) throw AppErrors.notFound('Movement not found');
    return { movement: await this.get(userId, id), created: false };
  }

  private findById(id: string): Promise<Pick<Movement, 'id' | 'userId'> | null> {
    return this.prisma.movement.findUnique({ where: { id }, select: { id: true, userId: true } });
  }

  private async findOwned(db: Db, userId: string, id: string) {
    const movement = isUuid(id)
      ? await db.movement.findFirst({ where: { id, userId }, include: MOVEMENT_INCLUDE })
      : null;
    if (!movement) throw AppErrors.notFound('Movement not found');
    return movement;
  }

  /** Locks an own movement and refuses the ones created by a payment (FR-003). */
  private async lockEditable(tx: Db, userId: string, id: string): Promise<Movement> {
    if (!isUuid(id)) throw AppErrors.notFound('Movement not found');
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM movements WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
    if (rows.length === 0) throw AppErrors.notFound('Movement not found');
    const movement = await tx.movement.findUniqueOrThrow({ where: { id } });
    if (movement.statementId !== null || movement.recurringOccurrenceId !== null) {
      throw AppErrors.movementHasOrigin();
    }
    return movement;
  }

  private checkDate(date: IsoDate, today: IsoDate): void {
    const code = validateMovementDate(date, today);
    if (code) throw AppErrors.validation([{ field: 'date', code }]);
  }

  /** The tag must be the user's (FR-026) and of the movement's type. */
  private async checkTag(tx: Db, userId: string, tagId: string, type: MovementType): Promise<Tag> {
    const tag = await this.tags.findOwned(tx, userId, tagId);
    if (!tag) throw AppErrors.validation([{ field: 'tagId', code: 'NOT_FOUND' }]);
    if (tag.type !== type) throw AppErrors.validation([{ field: 'tagId', code: 'TYPE_MISMATCH' }]);
    return tag;
  }
}

interface SumRow {
  type: MovementType;
  is_adjustment: boolean;
  amount: bigint | string;
}

/** Chips of the filter: tags with the same name in both types are one chip (FR-014). */
function chipsOf(tags: Tag[]): Array<{ name: string; tagIds: string[] }> {
  const chips = new Map<string, { name: string; tagIds: string[] }>();
  for (const tag of tags) {
    const chip = chips.get(tag.nameKey);
    if (chip) chip.tagIds.push(tag.id);
    else chips.set(tag.nameKey, { name: tag.name, tagIds: [tag.id] });
  }
  return [...chips.values()];
}
