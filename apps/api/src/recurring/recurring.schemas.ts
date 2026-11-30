import {
  isValidIsoDate,
  isValidYearMonth,
  normalizeRecurringName,
  RECURRING_FREQUENCIES,
  validateAmount,
  validateRecurringName,
  validateReminderDays,
} from '@corte/domain';
import { z } from 'zod';
import { checkedNumber, checkedString, typeError } from '../common/zod-fields';

// spec 005 contracts/recurring.openapi.yaml; data-model.md → Validación. TOO_OLD, TOO_FAR, IN_PAST,
// BEFORE_LAST_DUE and the month's OUT_OF_RANGE depend on the user's "today" or on stored data and
// are checked in the service.

const name = checkedString(validateRecurringName, normalizeRecurringName);
const amount = checkedNumber(validateAmount);
const frequency = z.enum(RECURRING_FREQUENCIES, typeError('INVALID'));
/** spec 006 FR-016 (data-model.md → RecurringPayment.remindDays): 0–15, default 2. */
const remindDays = checkedNumber(validateReminderDays);
const isoDate = z.string(typeError('INVALID')).refine(isValidIsoDate, { error: 'INVALID' });

export const createRecurringSchema = z.strictObject({
  name,
  amount,
  frequency,
  firstDueDate: isoDate,
  remindDays: remindDays.optional(),
});
export type CreateRecurringInput = z.output<typeof createRecurringSchema>;

/** Any subset of the fields (at least one); changing the frequency requires `nextDueDate`. */
export const updateRecurringSchema = z
  .strictObject({
    name: name.optional(),
    amount: amount.optional(),
    frequency: frequency.optional(),
    nextDueDate: isoDate.optional(),
    remindDays: remindDays.optional(),
  })
  .superRefine((value, ctx) => {
    if (Object.keys(value).length === 0) ctx.addIssue({ code: 'custom', message: 'REQUIRED' });
    else if (value.frequency !== undefined && value.nextDueDate === undefined)
      ctx.addIssue({ code: 'custom', message: 'REQUIRED', path: ['nextDueDate'] });
  });
export type UpdateRecurringInput = z.output<typeof updateRecurringSchema>;

/** The real amount is optional; by default it is the expected one. */
/**
 * Spec 007 research.md R6: `deductFromBalance` absent means false (apps installed before spec 007
 * send only `amount`); the new app always sends it.
 */
export const payOccurrenceSchema = z.strictObject({
  amount: amount.optional(),
  deductFromBalance: z.boolean(typeError('INVALID')).default(false),
});
export type PayOccurrenceInput = z.output<typeof payOccurrenceSchema>;

export const monthQuerySchema = z.strictObject({
  month: z.string(typeError('INVALID')).refine(isValidYearMonth, { error: 'INVALID' }),
});
export type MonthQuery = z.output<typeof monthQuerySchema>;
