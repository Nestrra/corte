import { validateTagName } from '@corte/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { errorText, movementFieldErrorText, TAG_NOT_FOUND_TEXT } from '../../../../api/errors';
import { listTags, renameTag, tagKeys } from '../../../../api/tags';
import { Button } from '../../../../components/Button';
import { Text } from '../../../../components/Text';
import { TextField } from '../../../../components/TextField';
import { invalidateTags } from '../../../../features/movement-cache';
import { colors, layout, spacing } from '../../../../theme';

/**
 * "Renombrar etiqueta" (spec 007 FR-010a; contracts/screens.md): a native sheet with the name. The
 * API answers 409 for a name already taken (TAG_NAME_TAKEN) or a tag in use (TAG_IN_USE).
 */
export default function RenameTagSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const tags = useQuery({ queryKey: tagKeys.all, queryFn: listTags });
  const tag = tags.data?.find((item) => item.id === id);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const value = name ?? tag?.name ?? '';

  const save = async () => {
    const code = validateTagName(value);
    if (code) {
      setError(movementFieldErrorText('name', code));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await renameTag(id, value);
      await invalidateTags(queryClient);
      router.back();
    } catch (saveError) {
      setError(errorText(saveError));
      setSaving(false);
      void invalidateTags(queryClient);
    }
  };

  return (
    <ScrollView
      style={styles.sheet}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text variant="section" accessibilityRole="header">
        Renombrar etiqueta
      </Text>
      {tags.data && !tag ? (
        <Text color="textSecondary">{TAG_NOT_FOUND_TEXT}</Text>
      ) : (
        <>
          <TextField
            label="Nombre"
            value={value}
            onChangeText={setName}
            error={error ?? undefined}
            maxLength={40}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => void save()}
          />
          <Button label="Guardar" onPress={() => void save()} loading={saving} />
        </>
      )}
      <Button
        label="Cancelar"
        variant="secondary"
        onPress={() => router.back()}
        disabled={saving}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingVertical: layout.sectionGap,
    gap: spacing.lg,
  },
});
