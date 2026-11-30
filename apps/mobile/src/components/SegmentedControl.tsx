import { Pressable, StyleSheet, View } from 'react-native';
import { colors, interaction, radius, spacing } from '../theme';
import { Text } from './Text';

/** Height of a segment; the track adds 4 on each side, so the touch row is 48. */
const SEGMENT_HEIGHT = 40;

/**
 * SegmentedControl of docs/design-system.md (spec 007): a `divider` track with the chosen segment
 * on `surface` (`text` 600) and the other in `textSecondary` (6.98). Read as a radio group.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Name of the radio group for screen readers ("Tipo de movimiento"). */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.track}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <Text
              variant={selected ? 'bodyStrong' : 'secondary'}
              color={selected ? 'text' : 'textSecondary'}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    backgroundColor: colors.divider,
    borderRadius: radius.control,
  },
  segment: {
    flex: 1,
    height: SEGMENT_HEIGHT,
    borderRadius: radius.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.surface,
    shadowColor: colors.text,
    shadowOpacity: 0.08,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  pressed: { opacity: interaction.pressedOpacity },
});
