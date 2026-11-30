import type { QueryClient } from '@tanstack/react-query';
import { movementKeys } from '../api/movements';
import { summaryKeys } from '../api/summary';
import { tagKeys } from '../api/tags';

/**
 * A movement created, edited or deleted, or a payment that may have created or removed one
 * (spec 007 contracts/screens.md → Caché): the home balance and every movement month.
 */
export function invalidateMovements(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: summaryKeys.all }),
    queryClient.invalidateQueries({ queryKey: movementKeys.all }),
  ]);
}

/** A tag created, renamed or deleted: the tag lists and the movements that show its name. */
export function invalidateTags(queryClient: QueryClient): Promise<unknown> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: tagKeys.all }),
    queryClient.invalidateQueries({ queryKey: movementKeys.all }),
  ]);
}
