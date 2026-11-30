import { tagNameKey, validateTagName, type MovementType } from '@corte/domain';
import { useState } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityActionEvent } from 'react-native';
import { errorText, movementFieldErrorText } from '../api/errors';
import { isEditableTag, type Tag } from '../api/tags';
import { colors, interaction, layout, radius, spacing } from '../theme';
import { Button } from './Button';
import { Text } from './Text';
import { TextField } from './TextField';

const CHIP_HEIGHT = 40;
/** Extends the 40 px chip to the 44 px touch target (design-system rule 3). */
const HIT_SLOP = (layout.minTouchTarget - CHIP_HEIGHT) / 2;

function TagChip({
  tag,
  selected,
  onPress,
  onManage,
}: {
  tag: Tag;
  selected: boolean;
  onPress: () => void;
  onManage?: (tag: Tag, action?: 'rename' | 'delete') => void;
}) {
  // Long press and the accessibility actions are a shortcut to Perfil → Etiquetas (FR-010b).
  const manageable = onManage !== undefined && isEditableTag(tag);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tag.name}
      accessibilityState={{ selected }}
      accessibilityActions={
        manageable
          ? [
              { name: 'rename', label: 'Renombrar' },
              { name: 'delete', label: 'Eliminar' },
            ]
          : undefined
      }
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        const action = event.nativeEvent.actionName;
        if (manageable && (action === 'rename' || action === 'delete')) onManage(tag, action);
      }}
      onPress={onPress}
      onLongPress={manageable ? () => onManage(tag) : undefined}
      hitSlop={HIT_SLOP}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text
        variant={selected ? 'bodyStrong' : 'secondary'}
        color={selected ? 'primaryStrong' : 'textSecondary'}
      >
        {tag.name}
      </Text>
    </Pressable>
  );
}

/**
 * TagPicker of docs/design-system.md (spec 007): the tags of the current type as chips and
 * "+ Nueva", which creates a tag of that type and selects it (FR-010). A name that already exists
 * selects the existing tag.
 */
export function TagPicker({
  type,
  tags,
  selectedId,
  onSelect,
  onCreate,
  onManage,
  error,
}: {
  type: MovementType;
  /** Every tag of the user; only those of `type` are shown. */
  tags: readonly Tag[];
  selectedId: string;
  onSelect: (id: string) => void;
  onCreate: (name: string) => Promise<Tag>;
  onManage?: (tag: Tag, action?: 'rename' | 'delete') => void;
  error?: string;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const visible = tags.filter((tag) => tag.type === type);

  const create = async () => {
    const code = validateTagName(name);
    if (code) {
      setNameError(movementFieldErrorText('name', code));
      return;
    }
    const existing = visible.find((tag) => tagNameKey(tag.name) === tagNameKey(name));
    if (existing) {
      // US1-6: the name exists already; the existing tag is chosen.
      onSelect(existing.id);
      setNameError(null);
      setAdding(false);
      setName('');
      return;
    }
    setCreating(true);
    try {
      const tag = await onCreate(name);
      onSelect(tag.id);
      setAdding(false);
      setName('');
      setNameError(null);
    } catch (createError) {
      setNameError(errorText(createError));
    } finally {
      setCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text nativeID="tag-picker-label" variant="secondary" color="textSecondary">
        Etiqueta
      </Text>
      <View style={styles.chips} accessibilityLabelledBy="tag-picker-label">
        {visible.map((tag) => (
          <TagChip
            key={tag.id}
            tag={tag}
            selected={tag.id === selectedId}
            onPress={() => onSelect(tag.id)}
            onManage={onManage}
          />
        ))}
        {!adding ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nueva etiqueta"
            onPress={() => setAdding(true)}
            hitSlop={HIT_SLOP}
            style={({ pressed }) => [styles.chip, styles.add, pressed && styles.pressed]}
          >
            <Text variant="secondary" color="textSecondary">
              + Nueva
            </Text>
          </Pressable>
        ) : null}
      </View>
      {adding ? (
        <View style={styles.newTag}>
          <TextField
            label="Nueva etiqueta"
            value={name}
            onChangeText={setName}
            error={nameError ?? undefined}
            maxLength={40}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void create()}
          />
          <View style={styles.newActions}>
            <View style={styles.flex}>
              <Button
                label="Cancelar"
                variant="secondary"
                disabled={creating}
                onPress={() => {
                  setAdding(false);
                  setName('');
                  setNameError(null);
                }}
              />
            </View>
            <View style={styles.flex}>
              <Button label="Crear" loading={creating} onPress={() => void create()} />
            </View>
          </View>
        </View>
      ) : null}
      {error ? (
        <Text variant="secondary" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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
  selected: {
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  add: { borderStyle: 'dashed', borderColor: colors.textTertiary, backgroundColor: 'transparent' },
  newTag: { gap: spacing.sm },
  newActions: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  pressed: { opacity: interaction.pressedOpacity },
});
