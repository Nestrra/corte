import Ionicons from '@expo/vector-icons/Ionicons';
import type { MonthKey } from '@corte/domain';
import { Pressable, StyleSheet, View } from 'react-native';
import { monthTitle, shiftMonth } from '../features/months';
import { colors, interaction, layout, spacing } from '../theme';
import { Text } from './Text';

const ICON_SIZE = spacing.xl;
/** Disabled arrows (design-system: 35%). */
const DISABLED_OPACITY = 0.35;

function Arrow({
  direction,
  disabled,
  onPress,
}: {
  direction: 'back' | 'forward';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction === 'back' ? 'Mes anterior' : 'Mes siguiente'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.arrow,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons
        name={direction === 'back' ? 'chevron-back' : 'chevron-forward'}
        size={ICON_SIZE}
        color={colors.textSecondary}
      />
    </Pressable>
  );
}

/**
 * MonthSwitcher of docs/design-system.md (spec 007 FR-015): 44 × 44 arrows without background and
 * the month ("Noviembre 2026") in `section`, announced in a polite live region. Same limits as
 * MonthNavigator.
 */
export function MonthSwitcher({
  month,
  bounds,
  onChange,
}: {
  month: MonthKey;
  bounds: { minMonth: MonthKey; maxMonth: MonthKey };
  onChange: (month: MonthKey) => void;
}) {
  return (
    <View style={styles.row}>
      <Arrow
        direction="back"
        disabled={month <= bounds.minMonth}
        onPress={() => onChange(shiftMonth(month, -1))}
      />
      <View style={styles.label} accessibilityLiveRegion="polite">
        <Text variant="section" accessibilityRole="header" style={styles.center}>
          {monthTitle(month)}
        </Text>
      </View>
      <Arrow
        direction="forward"
        disabled={month >= bounds.maxMonth}
        onPress={() => onChange(shiftMonth(month, 1))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
  center: { textAlign: 'center' },
  disabled: { opacity: DISABLED_OPACITY },
  pressed: { opacity: interaction.pressedOpacity },
});
