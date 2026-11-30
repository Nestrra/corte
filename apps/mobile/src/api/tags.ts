import type { MovementType, TagSystemKey } from '@corte/domain';
import { apiFetch } from './client';

/** `Tag` of specs/007-movements/contracts/movements.openapi.yaml. */
export interface Tag {
  id: string;
  type: MovementType;
  name: string;
  /** Null for the user's own tags; system tags cannot be renamed or deleted. */
  system: TagSystemKey | null;
  /** Has movements: it cannot be renamed or deleted (FR-010a). */
  inUse: boolean;
}

/** Tag mutations invalidate `tagKeys.all` and the movements (features/movement-cache.ts). */
export const tagKeys = { all: ['tags'] as const };

export function listTags(): Promise<Tag[]> {
  return apiFetch<Tag[]>('/tags');
}

/** Returns the existing tag when the name already exists in that type (200). */
export function createTag(input: { type: MovementType; name: string }): Promise<Tag> {
  return apiFetch<Tag>('/tags', { method: 'POST', body: input });
}

export function renameTag(id: string, name: string): Promise<Tag> {
  return apiFetch<Tag>(`/tags/${encodeURIComponent(id)}`, { method: 'PATCH', body: { name } });
}

export function deleteTag(id: string): Promise<void> {
  return apiFetch<void>(`/tags/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

/** Whether the app offers rename and delete: own tags without movements only. */
export function isEditableTag(tag: Tag): boolean {
  return tag.system === null && !tag.inUse;
}
