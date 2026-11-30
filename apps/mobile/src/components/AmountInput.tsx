import { StyleSheet, TextInput, View } from 'react-native';
import { formatCop, parseAmountInput } from '../features/money';
import { colors, spacing, typography } from '../theme';
import { Text } from './Text';

/**
 * AmountInput of docs/design-system.md (spec 007): "Valor" centered and the amount in
 * `amountLarge`, tabular, without a border; formatted as pesos while typing.
 */
export function AmountInput({
  value,
  onChange,
  onBlur,
  error,
  autoFocus = false,
}: {
  value: string;
  onChange: (text: string) => void;
  onBlur?: () => void;
  error?: string;
  autoFocus?: boolean;
}) {
  return (
    <View style={styles.container}>
      <Text variant="secondary" color="textSecondary">
        Valor
      </Text>
      <TextInput
        accessibilityLabel="Valor"
        accessibilityHint={error}
        value={value}
        onChangeText={(text) => {
          const amount = parseAmountInput(text);
          onChange(amount === null ? text : formatCop(amount));
        }}
        onBlur={onBlur}
        placeholder="$0"
        placeholderTextColor={colors.textTertiary}
        keyboardType="number-pad"
        autoFocus={autoFocus}
        style={styles.input}
      />
      {error ? (
        <Text variant="secondary" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: spacing.xs },
  input: {
    ...typography.amountLarge,
    color: colors.text,
    textAlign: 'center',
    alignSelf: 'stretch',
    padding: 0,
  },
});
