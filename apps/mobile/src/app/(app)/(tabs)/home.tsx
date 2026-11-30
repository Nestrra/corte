import { formatSignedCop, type MonthKey } from '@corte/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { getMovementMonth, movementKeys } from '../../../api/movements';
import { getSummary, summaryKeys } from '../../../api/summary';
import { BalanceCard } from '../../../components/BalanceCard';
import { BellButton } from '../../../components/BellButton';
import { MovementDayList } from '../../../components/MovementDayGroup';
import { MonthSwitcher } from '../../../components/MonthSwitcher';
import { QueryError } from '../../../components/QueryError';
import { Screen } from '../../../components/Screen';
import { StatTile } from '../../../components/StatTile';
import { TagFilterChips, type FilterChip } from '../../../components/TagFilterChips';
import { Text } from '../../../components/Text';
import { currentMonth } from '../../../features/months';
import { useRefetchOnAppActive } from '../../../features/use-refetch-on-app-active';
import { useRefetchOnFocus } from '../../../features/use-refetch-on-focus';
import { useSessionStore } from '../../../session/session-store';
import { colors, spacing } from '../../../theme';

/**
 * Inicio (spec 007 US2 – US4; docs/design-system.md → Pantallas → Inicio): greeting with the bell
 * (spec 006), BalanceCard, MonthSwitcher with Ingresos / Gastos / Diferencia, the tag filter and
 * the movements of the month by day. The filter is applied on the API (`tagId`); totals are never
 * filtered. Everything is fetched again on focus and when the app comes back, so "Hoy" / "Ayer"
 * and the date limit follow the server's new "today".
 */
export default function HomeScreen() {
  const name = useSessionStore((state) => state.user?.name ?? '');
  const summary = useQuery({ queryKey: summaryKeys.all, queryFn: getSummary });
  const [chosenMonth, setChosenMonth] = useState<MonthKey | null>(null);
  const [chip, setChip] = useState<FilterChip | null>(null);
  const month = chosenMonth ?? (summary.data ? currentMonth(summary.data.today) : null);

  const tagIds = chip?.tagIds ?? [];

  const view = useQuery({
    queryKey: movementKeys.month(month ?? '', tagIds),
    queryFn: ({ signal }) => getMovementMonth(month ?? '', tagIds, signal),
    enabled: month !== null,
    placeholderData: keepPreviousData,
  });
  useRefetchOnFocus(summary.refetch);
  useRefetchOnFocus(view.refetch);
  useRefetchOnAppActive(summary.refetch);
  useRefetchOnAppActive(view.refetch);

  // US4-5: a month without movements of the chosen tag goes back to "Todas". The chips of each
  // answer are never filtered; state is adjusted while rendering (react.dev → "You might not need
  // an effect").
  if (
    chip !== null &&
    view.data?.month === month &&
    !view.isPlaceholderData &&
    !view.data.tags.some((item) => item.name === chip.name)
  ) {
    setChip(null);
  }

  const error = summary.error ?? (view.data ? null : view.error);
  const totals = view.data?.totals;

  return (
    <Screen edges={['top']}>
      <View style={styles.greeting}>
        <Text variant="title" accessibilityRole="header" style={styles.greetingText}>
          Hola, {name}
        </Text>
        <BellButton onPress={() => router.push('/notifications')} />
      </View>

      {error ? (
        <QueryError
          error={error}
          onRetry={() => void (summary.isError ? summary.refetch() : view.refetch())}
          retrying={summary.isFetching || view.isFetching}
        />
      ) : !summary.data || !view.data || month === null || !totals ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando inicio" />
      ) : (
        <>
          <BalanceCard balance={summary.data.balance} hasMovements={summary.data.hasMovements} />

          <View style={styles.section}>
            <MonthSwitcher
              month={month}
              bounds={view.data.bounds}
              onChange={(next) => setChosenMonth(next)}
            />
            <View style={styles.tiles}>
              <StatTile
                compact
                label="Ingresos"
                amount={formatSignedCop(totals.income)}
                amountColor={totals.income > 0 ? 'success' : 'text'}
              />
              <StatTile compact label="Gastos" amount={formatSignedCop(-totals.expense)} />
              <StatTile compact label="Diferencia" amount={formatSignedCop(totals.difference)} />
            </View>
          </View>

          <View style={styles.section}>
            {view.data.tags.length > 0 ? (
              <TagFilterChips
                chips={view.data.tags}
                active={chip?.name ?? null}
                onChange={setChip}
              />
            ) : null}
            <MovementDayList movements={view.data.movements} today={summary.data.today} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  greetingText: { flex: 1 },
  section: { gap: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm },
});
