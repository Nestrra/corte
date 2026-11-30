import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSignedCop, signedAmount } from '@corte/domain';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Movement } from '../api/movements';
import { formatCop } from '../features/money';
import { colors, interaction, layout, radius, spacing } from '../theme';
import { Text } from './Text';

const ORIGIN_ICON_SIZE = 12;

/** "Tarjeta" or "Pago recurrente", or null for a movement registered by hand. */
function originLabel(movement: Movement): string | null {
  if (movement.origin === null) return null;
  return movement.origin.kind === 'statement' ? 'Tarjeta' : 'Pago recurrente';
}

/** "Mercado de la semana, Mercado, gasto de $250.000" (+ ", pago con tarjeta"). */
export function movementAccessibilityLabel(movement: Movement): string {
  const kind = movement.type === 'income' ? 'ingreso' : 'gasto';
  const origin =
    movement.origin === null
      ? ''
      : movement.origin.kind === 'statement'
        ? ', pago con tarjeta'
        : ', pago recurrente';
  return `${movement.concept}, ${movement.tag.name}, ${kind} de ${formatCop(movement.amount)}${origin}`;
}

/**
 * MovementRow of docs/design-system.md (spec 007 FR-013): concept, tag chip, the origin when it has
 * one and the amount with its sign next to its color (rule 7). Tap → edit or detail.
 */
export function MovementRow({ movement }: { movement: Movement }) {
  const origin = originLabel(movement);
  const income = movement.type === 'income';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={movementAccessibilityLabel(movement)}
      onPress={() => router.push({ pathname: '/movement/[id]', params: { id: movement.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.start}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {movement.concept}
        </Text>
        <View style={styles.meta}>
          <View style={styles.tag}>
            <Text variant="caption" color="textSecondary">
              {movement.tag.name}
            </Text>
          </View>
          {origin !== null ? (
            <View style={styles.origin}>
              <Ionicons
                name={movement.origin?.kind === 'statement' ? 'card-outline' : 'calendar-outline'}
                size={ORIGIN_ICON_SIZE}
                color={colors.textSecondary}
              />
              <Text variant="caption" color="textSecondary">
                {origin}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <Text
        variant="bodyStrong"
        color={income ? 'success' : 'text'}
        style={styles.amount}
        numberOfLines={1}
      >
        {formatSignedCop(signedAmount(movement.type, movement.amount))}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  start: { flex: 1, gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  tag: {
    backgroundColor: colors.divider,
    borderRadius: radius.chip,
    paddingHorizontal: spacing.sm,
  },
  origin: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  amount: { fontVariant: ['tabular-nums'] },
  pressed: { opacity: interaction.pressedOpacity },
});
