import { MOVEMENT_TYPES, normalizeTagName, validateTagName } from '@corte/domain';
import { z } from 'zod';
import { checkedString, typeError } from '../common/zod-fields';

// spec 007 contracts/movements.openapi.yaml → TagInput; data-model.md → Tag.type, Tag.name.

export const movementType = z.enum(MOVEMENT_TYPES, typeError('INVALID'));
const tagName = checkedString(validateTagName, normalizeTagName);

export const createTagSchema = z.strictObject({ type: movementType, name: tagName });
export type CreateTagInput = z.output<typeof createTagSchema>;

export const renameTagSchema = z.strictObject({ name: tagName });
export type RenameTagInput = z.output<typeof renameTagSchema>;
