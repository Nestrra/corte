import type { MovementType } from '@corte/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { createMovement } from '../../../api/movements';
import { getSummary, summaryKeys } from '../../../api/summary';
import { listTags, tagKeys } from '../../../api/tags';
import { MovementForm } from '../../../components/MovementForm';
import { QueryError } from '../../../components/QueryError';
import { Screen } from '../../../components/Screen';
import { invalidateMovements } from '../../../features/movement-cache';
import { emptyMovementForm, newMovementId } from '../../../features/movement-schema';
import { colors } from '../../../theme';

const TITLES: Record<MovementType, string> = { expense: 'Nuevo gasto', income: 'Nuevo ingreso' };

/**
 * "Nuevo gasto / ingreso" (spec 007 US1, US3; contracts/screens.md). `type` picks the starting
 * type; `preset=initial` fills "Saldo inicial" with the income "Ajuste" tag (FR-007). The retry id
 * is generated once when the screen opens (research.md R8).
 */
export default function NewMovementScreen() {
  const params = useLocalSearchParams<{ type?: string; preset?: string }>();
  const startType: MovementType = params.type === 'income' ? 'income' : 'expense';
  const initial = params.preset === 'initial';
  const queryClient = useQueryClient();
  const [id] = useState(newMovementId);
  const [type, setType] = useState<MovementType>(initial ? 'income' : startType);

  const summary = useQuery({ queryKey: summaryKeys.all, queryFn: getSummary });
  const tags = useQuery({ queryKey: tagKeys.all, queryFn: listTags });

  const title = <Stack.Screen options={{ title: TITLES[type] }} />;
  const error = summary.error ?? tags.error;
  if (error) {
    return (
      <Screen edges={['bottom']}>
        {title}
        <QueryError
          error={error}
          onRetry={() => void (summary.isError ? summary.refetch() : tags.refetch())}
          retrying={summary.isFetching || tags.isFetching}
        />
      </Screen>
    );
  }
  if (!summary.data || !tags.data) {
    return (
      <Screen edges={['bottom']}>
        {title}
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando formulario" />
      </Screen>
    );
  }

  const today = summary.data.today;
  const adjustment = tags.data.find((tag) => tag.type === 'income' && tag.system === 'adjustment');
  const defaults = initial
    ? {
        ...emptyMovementForm('income', today),
        concept: 'Saldo inicial',
        tagId: adjustment?.id ?? '',
      }
    : emptyMovementForm(startType, today);

  return (
    <Screen edges={['bottom']}>
      {title}
      <MovementForm
        defaultValues={defaults}
        today={today}
        tags={tags.data}
        onTypeChange={setType}
        submitLabel={(current) => (current === 'income' ? 'Guardar ingreso' : 'Guardar gasto')}
        onSubmit={async (input) => {
          await createMovement(id, input);
          await invalidateMovements(queryClient);
          router.back();
        }}
      />
    </Screen>
  );
}
