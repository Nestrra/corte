import { formatSignedCop, signedAmount, type MovementType } from '@corte/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { ApiError, errorText, MOVEMENT_NOT_FOUND_TEXT } from '../../../api/errors';
import {
  deleteMovement,
  getMovement,
  movementKeys,
  updateMovement,
  type Movement,
} from '../../../api/movements';
import { getSummary, summaryKeys } from '../../../api/summary';
import { listTags, tagKeys } from '../../../api/tags';
import { Button } from '../../../components/Button';
import { MovementForm } from '../../../components/MovementForm';
import { QueryError } from '../../../components/QueryError';
import { Screen } from '../../../components/Screen';
import { Text } from '../../../components/Text';
import { formatLongDate } from '../../../features/dates';
import { invalidateMovements } from '../../../features/movement-cache';
import { movementToFormValues } from '../../../features/movement-schema';
import { colors, radius, spacing } from '../../../theme';

const TITLES: Record<MovementType, string> = { expense: 'Editar gasto', income: 'Editar ingreso' };

/** Read-only detail of an expense created by a payment (spec 007 US5-4, FR-003). */
function OriginDetail({ movement }: { movement: Movement }) {
  const origin = movement.origin;
  if (origin === null) return null;
  const source =
    origin.kind === 'statement' ? `el extracto de ${origin.cardName}` : `el pago "${origin.name}"`;
  return (
    <>
      <Stack.Screen options={{ title: 'Gasto' }} />
      <View style={styles.panel}>
        <Text variant="section">{movement.concept}</Text>
        <Text
          variant="amount"
          color={movement.type === 'income' ? 'success' : 'text'}
          style={styles.tabular}
        >
          {formatSignedCop(signedAmount(movement.type, movement.amount))}
        </Text>
        <Text color="textSecondary">
          {movement.tag.name} · {formatLongDate(movement.date)}
        </Text>
      </View>
      <Text color="textSecondary">
        Se creó al marcar pagado {source}. Para quitarlo, deshaz el pago.
      </Text>
      <Button
        label={origin.kind === 'statement' ? 'Ver extracto' : 'Ver pago'}
        variant="secondary"
        onPress={() =>
          origin.kind === 'statement'
            ? router.push({ pathname: '/statement/[id]', params: { id: origin.statementId } })
            : router.push({ pathname: '/occurrence/[id]', params: { id: origin.occurrenceId } })
        }
      />
    </>
  );
}

/**
 * Edit or detail of a movement (spec 007 US5; contracts/screens.md): movements registered by hand
 * open "Editar gasto / ingreso" with "Eliminar"; those created by a payment are read only.
 */
export default function MovementScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const detail = useQuery({ queryKey: movementKeys.detail(id), queryFn: () => getMovement(id) });
  const summary = useQuery({ queryKey: summaryKeys.all, queryFn: getSummary });
  const tags = useQuery({ queryKey: tagKeys.all, queryFn: listTags });
  const [type, setType] = useState<MovementType | null>(null);
  const remove = useMutation({
    mutationFn: () => deleteMovement(id),
    onSuccess: async () => {
      await invalidateMovements(queryClient);
      router.back();
    },
  });

  if (detail.isError && detail.error instanceof ApiError && detail.error.code === 'NOT_FOUND') {
    return (
      <Screen edges={['bottom']}>
        <Text variant="section" accessibilityRole="header">
          {MOVEMENT_NOT_FOUND_TEXT}
        </Text>
        <Button label="Volver" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }
  const error = detail.error ?? summary.error ?? tags.error;
  if (error) {
    return (
      <Screen edges={['bottom']}>
        <QueryError
          error={error}
          onRetry={() => {
            void detail.refetch();
            void summary.refetch();
            void tags.refetch();
          }}
          retrying={detail.isFetching || summary.isFetching || tags.isFetching}
        />
      </Screen>
    );
  }

  if (!detail.data || !summary.data || !tags.data) {
    return (
      <Screen edges={['bottom']}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando movimiento" />
      </Screen>
    );
  }
  const movement = detail.data;
  if (movement.origin !== null) {
    return (
      <Screen edges={['bottom']}>
        <OriginDetail movement={movement} />
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Eliminar movimiento', `¿Eliminar "${movement.concept}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => remove.mutate() },
    ]);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: TITLES[type ?? movement.type] }} />
      <MovementForm
        defaultValues={movementToFormValues(movement)}
        today={summary.data.today}
        tags={tags.data}
        onTypeChange={setType}
        submitLabel={() => 'Guardar cambios'}
        onSubmit={async (input) => {
          await updateMovement(id, input);
          await invalidateMovements(queryClient);
          router.back();
        }}
      />
      {remove.error ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {errorText(remove.error)}
        </Text>
      ) : null}
      <Button
        label="Eliminar"
        variant="secondary"
        onPress={confirmDelete}
        loading={remove.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
