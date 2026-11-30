import type { IsoDate, MonthKey, MovementTotals } from '@corte/domain';
import type { Card } from './cards';
import type { MonthView } from './recurring';
import { apiFetch } from './client';

/** `NextPayment` of specs/004-home-simulator/contracts/home.openapi.yaml. */
export interface NextPayment {
  statementId: string;
  cutoffDate: IsoDate;
  dueDate: IsoDate;
  /** "A pagar" (principal + estimated interest). */
  amount: number;
  status: 'due' | 'overdue';
  /** Days from today to the due date; negative when overdue. */
  daysLeft: number;
}

/** `CardSummary` of contracts/home.openapi.yaml: what the home shows for one card. */
export interface CardSummary {
  card: Card;
  nextPayment: NextPayment | null;
  nextCutoff: { cutoffDate: IsoDate; dueDate: IsoDate; daysLeft: number };
  cycleBudgetUsage: { cutoffDate: IsoDate; amount: number; percent: number };
}

/** `Summary` of contracts/home.openapi.yaml: active cards in the `GET /cards` order. */
export interface Summary {
  today: IsoDate;
  cards: CardSummary[];
  /** Spec 005: the recurring payments of the current month, also without cards. */
  recurring: MonthView;
  /** Spec 007: available balance; may be negative. */
  balance: number;
  /** Spec 007 FR-007: false shows the "Registra tu saldo inicial" invitation. */
  hasMovements: boolean;
  /** Spec 007: totals of the current month, without adjustments. */
  month: { month: MonthKey; totals: MovementTotals };
}

/** Every mutation of purchases, payments and cards invalidates this key (research.md R11). */
export const summaryKeys = { all: ['summary'] as const };

export function getSummary(): Promise<Summary> {
  return apiFetch<Summary>('/summary');
}
