import {
  normalizeConcept,
  validateAmount,
  validateConcept,
  validateMovementDate,
  type IsoDate,
  type MovementType,
} from '@corte/domain';
import { z } from 'zod';
import { movementFieldErrorText } from '../api/errors';
import type { Movement, MovementInput } from '../api/movements';
import { formatCop, parseAmountInput } from './money';

/**
 * Form of "Nuevo gasto / ingreso" and its edit (specs/007-movements/contracts/screens.md), with the
 * @corte/domain rules. "Today" comes from the API (`/summary`), not from the phone clock.
 */
export function movementFormSchema(today: IsoDate) {
  return z.object({
    type: z.enum(['income', 'expense']),
    amount: z.string().superRefine((text, ctx) => {
      const amount = parseAmountInput(text);
      const code = amount === null ? 'OUT_OF_RANGE' : validateAmount(amount);
      if (code) ctx.addIssue({ code: 'custom', message: movementFieldErrorText('amount', code) });
    }),
    concept: z.string().superRefine((text, ctx) => {
      const code = validateConcept(text);
      if (code) ctx.addIssue({ code: 'custom', message: movementFieldErrorText('concept', code) });
    }),
    date: z.string().superRefine((date, ctx) => {
      const code = validateMovementDate(date, today);
      if (code) ctx.addIssue({ code: 'custom', message: movementFieldErrorText('date', code) });
    }),
    tagId: z.string().min(1, { message: movementFieldErrorText('tagId', 'REQUIRED') }),
  });
}

export type MovementFormValues = z.infer<ReturnType<typeof movementFormSchema>>;

/** Field names in screen order; used to map API field errors onto the form. */
export const MOVEMENT_FORM_FIELDS = [
  'type',
  'amount',
  'concept',
  'date',
  'tagId',
] as const satisfies readonly (keyof MovementFormValues)[];

/** A new movement of `type`, dated today, without a tag. */
export function emptyMovementForm(type: MovementType, today: IsoDate): MovementFormValues {
  return { type, amount: '', concept: '', date: today, tagId: '' };
}

/** Current values of a movement, for the edit form (amount already formatted). */
export function movementToFormValues(movement: Movement): MovementFormValues {
  return {
    type: movement.type,
    amount: formatCop(movement.amount),
    concept: movement.concept,
    date: movement.date,
    tagId: movement.tag.id,
  };
}

/** Values already validated by `movementFormSchema` → body of the API. */
export function toMovementInput(values: MovementFormValues): MovementInput {
  return {
    type: values.type,
    amount: parseAmountInput(values.amount) ?? 0,
    concept: normalizeConcept(values.concept),
    date: values.date,
    tagId: values.tagId,
  };
}

/**
 * A random v4 UUID for the retry key of a new movement (research.md R8). It only has to be unique
 * per form, so Math.random is enough and no native module is needed.
 */
export function newMovementId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === 'x' ? random : (random % 4) + 8).toString(16);
  });
}
