import { z } from 'zod';
import { typeError } from '../common/zod-fields';

/**
 * spec 007 contracts/movements.openapi.yaml → PaymentInput. Absent body or field means false: apps
 * installed before spec 007 send no body and must not create expenses the user cannot see (R6).
 */
export const payStatementSchema = z.strictObject({
  deductFromBalance: z.boolean(typeError('INVALID')).default(false),
});
export type PayStatementInput = z.output<typeof payStatementSchema>;
