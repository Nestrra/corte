import type { IsoDate, MonthKey, MovementTotals, MovementType, TagSystemKey } from '@corte/domain';
import { apiFetch } from './client';

/** `Origin` of specs/007-movements/contracts/movements.openapi.yaml. */
export type MovementOrigin =
  | { kind: 'statement'; statementId: string; cardId: string; cardName: string }
  | { kind: 'recurring'; occurrenceId: string; recurringPaymentId: string; name: string };

/** `Movement` of contracts/movements.openapi.yaml. */
export interface Movement {
  id: string;
  type: MovementType;
  amount: number;
  concept: string;
  date: IsoDate;
  tag: { id: string; name: string; system: TagSystemKey | null };
  /** Created by a payment: read only (FR-003). */
  origin: MovementOrigin | null;
  createdAt: string;
}

export interface MovementInput {
  type: MovementType;
  amount: number;
  concept: string;
  date: IsoDate;
  tagId: string;
}

/** `MovementMonth` of contracts/movements.openapi.yaml. */
export interface MovementMonth {
  month: MonthKey;
  /** Never filtered by tag. */
  totals: MovementTotals;
  bounds: { minMonth: MonthKey; maxMonth: MonthKey };
  /** Filter chips: a name may group the tag of each type (e.g. Ajuste). */
  tags: { name: string; tagIds: string[] }[];
  movements: Movement[];
}

export const movementKeys = {
  all: ['movements'] as const,
  month: (month: MonthKey, tagIds: readonly string[]) =>
    ['movements', 'month', month, [...tagIds]] as const,
  detail: (id: string) => ['movements', 'detail', id] as const,
};

/** One month; with `tagIds` (the ids of a chip) the list is filtered on the API (FR-014). */
export function getMovementMonth(
  month: MonthKey,
  tagIds: readonly string[] = [],
  signal?: AbortSignal,
): Promise<MovementMonth> {
  const query = [
    `month=${encodeURIComponent(month)}`,
    ...tagIds.map((id) => `tagId=${encodeURIComponent(id)}`),
  ];
  return apiFetch<MovementMonth>(`/movements?${query.join('&')}`, { signal });
}

export function getMovement(id: string): Promise<Movement> {
  return apiFetch<Movement>(`/movements/${encodeURIComponent(id)}`);
}

/**
 * research.md R8: `id` is generated when the form opens, so a retry after a lost answer returns the
 * same movement instead of creating another.
 */
export function createMovement(id: string, input: MovementInput): Promise<Movement> {
  return apiFetch<Movement>('/movements', { method: 'POST', body: { id, ...input } });
}

export function updateMovement(id: string, input: Partial<MovementInput>): Promise<Movement> {
  return apiFetch<Movement>(`/movements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  });
}

export function deleteMovement(id: string): Promise<void> {
  return apiFetch<void>(`/movements/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
