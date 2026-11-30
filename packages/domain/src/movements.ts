/**
 * Movements and balance (spec 007; data-model.md → "Dominio"; research.md R1, R2, R4, R10, R12).
 * Pure functions shared by the API and the app; "today" is always a parameter.
 */
import { addDays, isValidIsoDate, type IsoDate } from './calendar';
import { formatCopText, shortDateEs } from './notifications';
import { yearMonthOf, type MonthKey } from './recurring';

export const MOVEMENT_TYPES = ['income', 'expense'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const TAG_SYSTEM_KEYS = ['adjustment', 'cards', 'recurring'] as const;
export type TagSystemKey = (typeof TAG_SYSTEM_KEYS)[number];

export const TAG_NAME_MAX_LENGTH = 20;
export const MOVEMENT_CONCEPT_MAX_LENGTH = 60;

export type TagNameError = 'REQUIRED' | 'TOO_LONG';
export type MovementDateError = 'INVALID' | 'FUTURE';

/** A sum of movements of one type, split by whether they carry the adjustment tag (R1). */
export interface MovementSums {
  type: MovementType;
  isAdjustment: boolean;
  amount: number;
}

export interface MovementTotals {
  income: number;
  expense: number;
  /** income − expense; may be negative. */
  difference: number;
}

/** The amount with the sign of its type: incomes add, expenses subtract. */
export function signedAmount(type: MovementType, amount: number): number {
  return type === 'income' ? amount : -amount;
}

/** Available balance: every income minus every expense, adjustments included (FR-005). */
export function balanceOf(sums: readonly MovementSums[]): number {
  return sums.reduce((total, row) => total + signedAmount(row.type, row.amount), 0);
}

/** Income, expenses and difference of a month, without adjustments (FR-006). */
export function monthTotalsOf(sums: readonly MovementSums[]): MovementTotals {
  let income = 0;
  let expense = 0;
  for (const row of sums) {
    if (row.isAdjustment) continue;
    if (row.type === 'income') income += row.amount;
    else expense += row.amount;
  }
  return { income, expense, difference: income - expense };
}

/** "+$3.500.000", "−$250.000" (U+2212) or "$0": the sign always goes with the amount (rule 7). */
export function formatSignedCop(amount: number): string {
  if (!Number.isInteger(amount)) throw new RangeError(`Invalid amount: ${amount}`);
  if (amount === 0) return formatCopText(0);
  return `${amount > 0 ? '+' : '−'}${formatCopText(Math.abs(amount))}`;
}

export interface DayGroupItem {
  date: IsoDate;
  /** ISO instant; orders movements within a day (last registered first). */
  createdAt: string;
}

export interface DayGroup<T extends DayGroupItem> {
  date: IsoDate;
  /** "Hoy · 29 nov", "Ayer · 28 nov" or "27 nov". */
  label: string;
  items: T[];
}

function dayLabel(date: IsoDate, today: IsoDate): string {
  const short = shortDateEs(date);
  if (date === today) return `Hoy · ${short}`;
  if (date === addDays(today, -1)) return `Ayer · ${short}`;
  return short;
}

/** Movements grouped by day, newest day first and newest registration first within a day (FR-012). */
export function groupMovementsByDay<T extends DayGroupItem>(
  movements: readonly T[],
  today: IsoDate,
): DayGroup<T>[] {
  const sorted = [...movements].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.createdAt === b.createdAt) return 0;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
  const groups: DayGroup<T>[] = [];
  for (const movement of sorted) {
    const last = groups.at(-1);
    if (last && last.date === movement.date) last.items.push(movement);
    else
      groups.push({
        date: movement.date,
        label: dayLabel(movement.date, today),
        items: [movement],
      });
  }
  return groups;
}

/** Stored tag name: trimmed, with repeated inner spaces collapsed; case and accents kept. */
export function normalizeTagName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Uniqueness key of a tag name (R4): normalized, lowercase and without diacritics. */
export function tagNameKey(name: string): string {
  return normalizeTagName(name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** 1 to 20 characters after normalizing (data-model.md → Tag.name). */
export function validateTagName(name: string): TagNameError | null {
  const normalized = normalizeTagName(name);
  if (normalized.length === 0) return 'REQUIRED';
  if (normalized.length > TAG_NAME_MAX_LENGTH) return 'TOO_LONG';
  return null;
}

/** Months the user can browse: from the oldest movement's month (or the current) to the current (FR-015). */
export function movementMonthBounds(
  oldestDate: IsoDate | null,
  today: IsoDate,
): { minMonth: MonthKey; maxMonth: MonthKey } {
  const maxMonth = yearMonthOf(today);
  const minMonth = oldestDate === null ? maxMonth : yearMonthOf(oldestDate);
  return { minMonth: minMonth < maxMonth ? minMonth : maxMonth, maxMonth };
}

/** A movement date is a valid date not after today (FR-001, R12). */
export function validateMovementDate(date: string, today: IsoDate): MovementDateError | null {
  if (!isValidIsoDate(date)) return 'INVALID';
  return date > today ? 'FUTURE' : null;
}
