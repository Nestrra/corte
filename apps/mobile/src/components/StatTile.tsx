import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing, type ColorToken } from '../theme';
import { Text } from './Text';

/**
 * StatTile of docs/design-system.md: label, amount and an optional secondary line ("Total del
 * mes", "Pagado"). Large amounts shrink to fit one line instead of being cut; read as one sentence.
 */
export function StatTile({
  label,
  amount,
  secondary,
  compact = false,
  amountColor = 'text',
}: {
  label: string;
  /** Already formatted (formatCop, or formatSignedCop in the compact row). */
  amount: string;
  secondary?: string;
  /** Spec 007: the row of three (Ingresos, Gastos, Diferencia) with `amountCompact`. */
  compact?: boolean;
  amountColor?: ColorToken;
}) {
  return (
    <View
      style={[styles.tile, compact && styles.compact]}
      accessible
      accessibilityLabel={[label, amount, secondary].filter(Boolean).join(', ')}
    >
      <Text variant={compact ? 'caption' : 'secondary'} color="textSecondary">
        {label}
      </Text>
      <Text
        variant={compact ? 'amountCompact' : 'amount'}
        color={amountColor}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={styles.tabular}
      >
        {amount}
      </Text>
      {secondary ? (
        <Text variant="caption" color="textSecondary">
          {secondary}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    gap: spacing.xs,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
  },
  compact: { padding: spacing.md, gap: spacing.xs },
  tabular: { fontVariant: ['tabular-nums'] },
});
