import type { IsoDate, MonthKey, MovementTotals, MovementType, TagSystemKey } from '@corte/domain';
import { toNumberAmount } from '../cards/card.mapper';
import { fromDbDate } from '../common/iso-date';
import type { Prisma } from '../generated/prisma/client';

/** What a movement read includes to build its tag and origin. */
export const MOVEMENT_INCLUDE = {
  tag: true,
  statement: { include: { card: { select: { id: true, name: true } } } },
  recurringOccurrence: { include: { recurringPayment: { select: { id: true, name: true } } } },
} as const satisfies Prisma.MovementInclude;

export type MovementWithRelations = Prisma.MovementGetPayload<{ include: typeof MOVEMENT_INCLUDE }>;

/** spec 007 contracts/movements.openapi.yaml → Origin. */
export type PublicOrigin =
  | { kind: 'statement'; statementId: string; cardId: string; cardName: string }
  | { kind: 'recurring'; occurrenceId: string; recurringPaymentId: string; name: string };

/** spec 007 contracts/movements.openapi.yaml → Movement. */
export interface PublicMovement {
  id: string;
  type: MovementType;
  amount: number;
  concept: string;
  date: IsoDate;
  tag: { id: string; name: string; system: TagSystemKey | null };
  origin: PublicOrigin | null;
  createdAt: string;
}

/** spec 007 contracts/movements.openapi.yaml → MovementMonth. */
export interface MovementMonth {
  month: MonthKey;
  totals: MovementTotals;
  bounds: { minMonth: MonthKey; maxMonth: MonthKey };
  tags: Array<{ name: string; tagIds: string[] }>;
  movements: PublicMovement[];
}

function originOf(movement: MovementWithRelations): PublicOrigin | null {
  if (movement.statement) {
    return {
      kind: 'statement',
      statementId: movement.statement.id,
      cardId: movement.statement.card.id,
      cardName: movement.statement.card.name,
    };
  }
  if (movement.recurringOccurrence) {
    return {
      kind: 'recurring',
      occurrenceId: movement.recurringOccurrence.id,
      recurringPaymentId: movement.recurringOccurrence.recurringPayment.id,
      name: movement.recurringOccurrence.recurringPayment.name,
    };
  }
  return null;
}

export function toPublicMovement(movement: MovementWithRelations): PublicMovement {
  return {
    id: movement.id,
    type: movement.type,
    amount: toNumberAmount(movement.amount),
    concept: movement.concept,
    date: fromDbDate(movement.date),
    tag: { id: movement.tag.id, name: movement.tag.name, system: movement.tag.systemKey },
    origin: originOf(movement),
    createdAt: movement.createdAt.toISOString(),
  };
}
