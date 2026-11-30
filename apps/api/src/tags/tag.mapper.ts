import type { MovementType, TagSystemKey } from '@corte/domain';
import type { Tag } from '../generated/prisma/client';

/** spec 007 contracts/movements.openapi.yaml → Tag. */
export interface PublicTag {
  id: string;
  type: MovementType;
  name: string;
  /** Null for the user's own tags. */
  system: TagSystemKey | null;
  /** The tag has at least one movement: it cannot be renamed or deleted (FR-010a). */
  inUse: boolean;
}

export function toPublicTag(tag: Tag, inUse: boolean): PublicTag {
  return { id: tag.id, type: tag.type, name: tag.name, system: tag.systemKey, inUse };
}
