import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { colors, interaction, layout, spacing } from '../theme';
import { Text } from './Text';

/**
 * "Descontar de mi saldo" of the "Marcar pagado" sheet (spec 007 FR-016, FR-017;
 * docs/design-system.md): the label is the accessible name and the whole row toggles (≥ 44; the
 * native switch alone is about 31 high). On by default in the screens that use it.
 */
export function DeductSwitch({
  value,
  onChange,
  disabled = false,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Descontar de mi saldo"
      accessibilityHint="Crea un gasto por este pago en tus movimientos"
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text>Descontar de mi saldo</Text>
        <Text variant="secondary" color="textSecondary">
          Crea un gasto por este pago en tus movimientos
        </Text>
      </View>
      <Switch
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1, gap: spacing.xs },
  pressed: { opacity: interaction.pressedOpacity },
});
