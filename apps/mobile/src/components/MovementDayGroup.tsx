import { groupMovementsByDay, type IsoDate } from '@corte/domain';
import { StyleSheet, View } from 'react-native';
import type { Movement } from '../api/movements';
import { spacing } from '../theme';
import { ListPanel } from './ListPanel';
import { MovementRow } from './MovementRow';
import { Text } from './Text';

/**
 * The movements of a month grouped by day (docs/design-system.md → Lista agrupada por día; spec
 * 007 FR-012): a header per day ("Hoy · 29 nov", "Ayer · 28 nov", "27 nov") over a ListPanel.
 * Grouping and labels come from @corte/domain.
 */
export function MovementDayList({
  movements,
  today,
}: {
  movements: readonly Movement[];
  today: IsoDate;
}) {
  const groups = groupMovementsByDay(movements, today);
  if (groups.length === 0) {
    return (
      <View style={styles.empty}>
        <Text variant="bodyStrong">Sin movimientos</Text>
        <Text variant="secondary" color="textSecondary">
          Registra un gasto o un ingreso con los botones de arriba o con el botón central.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.list}>
      {groups.map((group) => (
        <View key={group.date} style={styles.day}>
          <Text variant="caption" color="textSecondary" accessibilityRole="header">
            {group.label}
          </Text>
          <ListPanel>
            {group.items.map((movement) => (
              <MovementRow key={movement.id} movement={movement} />
            ))}
          </ListPanel>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  day: { gap: spacing.sm },
  empty: { gap: spacing.xs, paddingVertical: spacing.lg },
});
