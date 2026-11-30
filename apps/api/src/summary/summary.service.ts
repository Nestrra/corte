import {
  budgetUsagePercent,
  daysBetween,
  nextCutoff,
  nextPayment,
  statementStatus,
  type IsoDate,
} from '@corte/domain';
import { Injectable } from '@nestjs/common';
import { toNumberAmount, type PublicCard } from '../cards/card.mapper';
import { CardsService } from '../cards/cards.service';
import { fromDbDate, toDbDate } from '../common/iso-date';
import { LedgerService } from '../ledger/ledger.service';
import { MovementsService, type BalanceSummary } from '../movements/movements.service';
import { PrismaService } from '../prisma/prisma.service';
import type { MonthView } from '../recurring/recurring.mapper';
import { RecurringService } from '../recurring/recurring.service';

/** contracts/home.openapi.yaml → NextPayment. */
export interface NextPaymentSummary {
  statementId: string;
  cutoffDate: IsoDate;
  dueDate: IsoDate;
  amount: number;
  status: 'due' | 'overdue';
  /** Negative when overdue. */
  daysLeft: number;
}

/** contracts/home.openapi.yaml → CardSummary. */
export interface CardSummary {
  card: PublicCard;
  nextPayment: NextPaymentSummary | null;
  nextCutoff: { cutoffDate: IsoDate; dueDate: IsoDate; daysLeft: number };
  cycleBudgetUsage: { cutoffDate: IsoDate; amount: number; percent: number };
}

/** contracts/home.openapi.yaml → Summary (data-model.md → HomeSummary). */
export interface Summary {
  today: IsoDate;
  cards: CardSummary[];
  /** Spec 005 (research.md R9): the recurring payments of the current month. */
  recurring: MonthView;
  /** Spec 007 (research.md R9): available balance; may be negative. */
  balance: BalanceSummary['balance'];
  /** Spec 007 FR-007: false → the "Registra tu saldo inicial" invitation. */
  hasMovements: boolean;
  /** Spec 007: totals of the current month, without adjustments. */
  month: BalanceSummary['month'];
}

/**
 * The home screen in one call (spec 004 FR-014 – FR-017, research.md R4), with a fixed number of
 * queries whatever the number of cards or payments: today, active cards (+ debt), cut unpaid
 * statements, their totals and the totals of the open statements, plus the month view of the
 * recurring payments (spec 005 R9). The card part only reads; the recurring part may create the
 * current month's occurrences (spec 005 R4). Everything is filtered by the user of the token
 * (principle III); the rules come from @corte/domain.
 */
@Injectable()
export class SummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly cards: CardsService,
    private readonly recurring: RecurringService,
    private readonly movements: MovementsService,
  ) {}

  async get(userId: string): Promise<Summary> {
    const [today, recurring] = await Promise.all([
      this.ledger.todayFor(userId),
      this.recurring.currentMonthView(userId),
    ]);
    const [cards, balance] = await Promise.all([
      this.cardSummaries(userId, today),
      this.movements.balanceSummary(userId, today),
    ]);
    // Spec 007 R9: `cards` and `recurring` stay for the apps installed before spec 007.
    return { today, cards, recurring, ...balance };
  }

  private async cardSummaries(userId: string, today: IsoDate): Promise<CardSummary[]> {
    // HomeSummary.cards[]: active cards only, in the order of GET /cards.
    const cards = await this.cards.list(userId, false);
    if (cards.length === 0) return [];

    const entries = cards.map((card) => ({ card, cycle: nextCutoff(today, card) }));
    const cardIds = cards.map((card) => card.id);
    const [unpaid, openTotals] = await Promise.all([
      // Cut (cutoff before today) and unpaid: the candidates for the next payment.
      this.prisma.statement.findMany({
        where: {
          cardId: { in: cardIds },
          card: { userId },
          paidAt: null,
          cutoffDate: { lt: toDbDate(today) },
        },
        select: { id: true, cardId: true, cutoffDate: true, dueDate: true },
      }),
      this.ledger.totalsForCutoffs(
        entries.map(({ card, cycle }) => ({ cardId: card.id, cutoffDate: cycle.cutoffDate })),
      ),
    ]);

    const candidates = unpaid.map((statement) => ({
      id: statement.id,
      cardId: statement.cardId,
      cutoffDate: fromDbDate(statement.cutoffDate),
      dueDate: fromDbDate(statement.dueDate),
      paidAt: null,
    }));
    const chosen = new Map(
      cards.map((card) => [
        card.id,
        nextPayment(
          candidates.filter((statement) => statement.cardId === card.id),
          today,
        ),
      ]),
    );
    const totals = await this.ledger.totalsByStatement(
      this.prisma,
      [...chosen.values()].flatMap((statement) => (statement ? [statement.id] : [])),
    );

    return entries.map(({ card, cycle }): CardSummary => {
      const statement = chosen.get(card.id) ?? null;
      const amount = toNumberAmount(openTotals.get(card.id) ?? 0n);
      return {
        card,
        nextPayment: statement && {
          statementId: statement.id,
          cutoffDate: statement.cutoffDate,
          dueDate: statement.dueDate,
          amount: toNumberAmount(totals.get(statement.id)?.total ?? 0n),
          status: statementStatus(statement, today) === 'overdue' ? 'overdue' : 'due',
          daysLeft: daysBetween(today, statement.dueDate),
        },
        nextCutoff: {
          cutoffDate: cycle.cutoffDate,
          dueDate: cycle.dueDate,
          daysLeft: daysBetween(today, cycle.cutoffDate),
        },
        cycleBudgetUsage: {
          cutoffDate: cycle.cutoffDate,
          amount,
          percent: budgetUsagePercent(amount, card.cycleBudget),
        },
      };
    });
  }
}
