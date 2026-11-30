import type { QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { errorText } from '../api/errors';
import { deleteTag, type Tag } from '../api/tags';
import { invalidateTags } from './movement-cache';

/** Opens the rename sheet of an own tag without movements (spec 007 FR-010b). */
export function openRenameTag(tag: Tag): void {
  router.push({ pathname: '/tags/[id]/rename', params: { id: tag.id } });
}

/** Asks before deleting an own tag without movements; the API refuses one in use (TAG_IN_USE). */
export function confirmDeleteTag(tag: Tag, queryClient: QueryClient, onDeleted?: () => void): void {
  Alert.alert('Eliminar etiqueta', `¿Eliminar "${tag.name}"?`, [
    { text: 'Cancelar', style: 'cancel' },
    {
      text: 'Eliminar',
      style: 'destructive',
      onPress: () => {
        void deleteTag(tag.id)
          .then(() => {
            onDeleted?.();
            return invalidateTags(queryClient);
          })
          .catch((error: unknown) => {
            Alert.alert('No se pudo eliminar', errorText(error));
            void invalidateTags(queryClient);
          });
      },
    },
  ]);
}

/** Shortcut of the tag chips (long press): the same actions as Perfil → Etiquetas. */
export function showTagActions(tag: Tag, queryClient: QueryClient, onDeleted?: () => void): void {
  Alert.alert(tag.name, undefined, [
    { text: 'Renombrar', onPress: () => openRenameTag(tag) },
    {
      text: 'Eliminar',
      style: 'destructive',
      onPress: () => confirmDeleteTag(tag, queryClient, onDeleted),
    },
    { text: 'Cancelar', style: 'cancel' },
  ]);
}
