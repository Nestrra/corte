import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { colors, interaction, layout, radius, spacing } from '../theme';
import { Text } from './Text';

const CHIP_HEIGHT = 36;
/** Extends the 36 px chip to the 44 px touch target (design-system rule 3). */
const HIT_SLOP = (layout.minTouchTarget - CHIP_HEIGHT) / 2;

export interface FilterChip {
  name: string;
  tagIds: string[];
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Filtrar: ${label}`}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={HIT_SLOP}
      style={({ pressed }) => [styles.chip, active && styles.active, pressed && styles.pressed]}
    >
      <Text
        variant={active ? 'bodyStrong' : 'secondary'}
        color={active ? 'onPrimary' : 'textSecondary'}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * TagFilterChips of docs/design-system.md (spec 007 FR-014): "Todas" and the tags with movements in
 * the month, in a horizontal scroll. The active chip is dark (`text` with `onPrimary`, 17.75).
 */
export function TagFilterChips({
  chips,
  active,
  onChange,
}: {
  chips: readonly FilterChip[];
  /** Name of the active chip; null is "Todas". */
  active: string | null;
  onChange: (chip: FilterChip | null) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.scroll}
    >
      <Chip label="Todas" active={active === null} onPress={() => onChange(null)} />
      {chips.map((chip) => (
        <Chip
          key={chip.name}
          label={chip.name}
          active={active === chip.name}
          onPress={() => onChange(chip)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Bleeds to the screen edges so chips scroll under the margin.
  scroll: { marginHorizontal: -layout.screenMargin },
  content: { paddingHorizontal: layout.screenMargin, gap: spacing.sm, paddingVertical: HIT_SLOP },
  chip: {
    height: CHIP_HEIGHT,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.text, borderColor: colors.text },
  pressed: { opacity: interaction.pressedOpacity },
});
