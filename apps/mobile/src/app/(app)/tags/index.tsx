import type { MovementType } from '@corte/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { listTags, tagKeys } from '../../../api/tags';
import { ListPanel } from '../../../components/ListPanel';
import { QueryError } from '../../../components/QueryError';
import { Screen } from '../../../components/Screen';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { TagRow } from '../../../components/TagRow';
import { Text } from '../../../components/Text';
import { confirmDeleteTag, openRenameTag } from '../../../features/tag-actions';
import { useRefetchOnFocus } from '../../../features/use-refetch-on-focus';
import { colors } from '../../../theme';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
] as const;

/**
 * Perfil → Etiquetas (spec 007 US3, FR-010b; docs/design-system.md → TagsScreen): the tags of each
 * type. Rename and delete show only on own tags without movements; the API refuses the rest
 * (TAG_IN_USE, TAG_SYSTEM).
 */
export default function TagsScreen() {
  const queryClient = useQueryClient();
  const [type, setType] = useState<MovementType>('expense');
  const tags = useQuery({ queryKey: tagKeys.all, queryFn: listTags });
  useRefetchOnFocus(tags.refetch);

  return (
    <Screen edges={['bottom']}>
      <SegmentedControl
        label="Tipo de etiqueta"
        options={TYPE_OPTIONS}
        value={type}
        onChange={setType}
      />
      {tags.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando etiquetas" />
      ) : tags.isError ? (
        <QueryError
          error={tags.error}
          onRetry={() => void tags.refetch()}
          retrying={tags.isFetching}
        />
      ) : (
        <>
          <ListPanel>
            {tags.data
              .filter((tag) => tag.type === type)
              .map((tag) => (
                <TagRow
                  key={tag.id}
                  tag={tag}
                  onRename={() => openRenameTag(tag)}
                  onDelete={() => confirmDeleteTag(tag, queryClient)}
                />
              ))}
          </ListPanel>
          <Text variant="secondary" color="textSecondary">
            Las etiquetas nuevas se crean desde el formulario de gasto o ingreso, con “+ Nueva”.
            Solo se pueden cambiar las propias que aún no tienen movimientos.
          </Text>
        </>
      )}
    </Screen>
  );
}
