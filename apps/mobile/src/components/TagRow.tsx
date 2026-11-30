import { Pressable, StyleSheet, View } from 'react-native';
import { isEditableTag, type Tag } from '../api/tags';
import { interaction, layout, spacing, type ColorToken } from '../theme';
import { Text } from './Text';

function TextAction({
  label,
  accessibilityLabel,
  color,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  color: ColorToken;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Text variant="bodyStrong" color={color}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * A row of Perfil → Etiquetas (docs/design-system.md → TagsScreen; spec 007 FR-010b): the name and
 * "Del sistema", "En uso" or the "Renombrar" (`primaryStrong`, 9.93) and "Eliminar" (`danger`,
 * 6.57) actions, each with a 44 touch area.
 */
export function TagRow({
  tag,
  onRename,
  onDelete,
}: {
  tag: Tag;
  onRename: () => void;
  onDelete: () => void;
}) {
  const status = tag.system !== null ? 'Del sistema' : tag.inUse ? 'En uso' : null;
  return (
    <View
      style={styles.row}
      accessible={status !== null}
      accessibilityLabel={status !== null ? `${tag.name}, ${status.toLowerCase()}` : undefined}
    >
      <Text style={styles.name} numberOfLines={1}>
        {tag.name}
      </Text>
      {isEditableTag(tag) ? (
        <View style={styles.actions}>
          <TextAction
            label="Renombrar"
            accessibilityLabel={`Renombrar ${tag.name}`}
            color="primaryStrong"
            onPress={onRename}
          />
          <TextAction
            label="Eliminar"
            accessibilityLabel={`Eliminar ${tag.name}`}
            color="danger"
            onPress={onDelete}
          />
        </View>
      ) : (
        <Text variant="secondary" color="textSecondary">
          {status}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  name: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { minHeight: layout.minTouchTarget, justifyContent: 'center' },
  pressed: { opacity: interaction.pressedOpacity },
});
