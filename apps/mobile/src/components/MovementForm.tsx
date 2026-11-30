import type { IsoDate, MovementType } from '@corte/domain';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { errorText, movementFieldErrorText } from '../api/errors';
import type { MovementInput } from '../api/movements';
import { createTag, type Tag } from '../api/tags';
import { applyApiFieldErrors } from '../features/forms';
import { invalidateTags } from '../features/movement-cache';
import {
  MOVEMENT_FORM_FIELDS,
  movementFormSchema,
  toMovementInput,
  type MovementFormValues,
} from '../features/movement-schema';
import { confirmDeleteTag, openRenameTag, showTagActions } from '../features/tag-actions';
import { spacing } from '../theme';
import { AmountInput } from './AmountInput';
import { Button } from './Button';
import { DateField, monthsBefore } from './DateField';
import { SegmentedControl } from './SegmentedControl';
import { TagPicker } from './TagPicker';
import { Text } from './Text';
import { TextField } from './TextField';

const TYPE_OPTIONS = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
] as const satisfies readonly { value: MovementType; label: string }[];

/** The date picker goes back this far; older dates are rare for a personal ledger. */
const DATE_PICKER_MONTHS = 120;

export interface MovementFormProps {
  defaultValues: MovementFormValues;
  /** The user's "today" from the API. */
  today: IsoDate;
  tags: readonly Tag[];
  /** Called with the chosen type, so the screen title follows it ("Nuevo gasto / ingreso"). */
  onTypeChange?: (type: MovementType) => void;
  submitLabel: (type: MovementType) => string;
  /** Sends the movement; a thrown error is shown on the form and the values are kept. */
  onSubmit: (input: MovementInput) => Promise<void>;
}

/**
 * The single movement form of specs/007-movements/contracts/screens.md: SegmentedControl Gasto /
 * Ingreso, AmountInput, Concepto, Fecha and TagPicker. Changing the type keeps amount, concept and
 * date and drops a tag of the other type (US1-3). Local validation uses the @corte/domain rules.
 */
export function MovementForm({
  defaultValues,
  today,
  tags,
  onTypeChange,
  submitLabel,
  onSubmit,
}: MovementFormProps) {
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => movementFormSchema(today), [today]);
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { isSubmitting },
  } = useForm<MovementFormValues>({ resolver: zodResolver(schema), defaultValues });
  const type = useWatch({ control, name: 'type' });

  const changeType = (next: MovementType) => {
    setValue('type', next);
    const tagId = getValues('tagId');
    const tag = tags.find((item) => item.id === tagId);
    if (tag && tag.type !== next) setValue('tagId', '');
    onTypeChange?.(next);
  };

  const manageTag = (tag: Tag, action?: 'rename' | 'delete') => {
    const onDeleted = () => {
      if (getValues('tagId') === tag.id) setValue('tagId', '');
    };
    if (action === 'rename') openRenameTag(tag);
    else if (action === 'delete') confirmDeleteTag(tag, queryClient, onDeleted);
    else showTagActions(tag, queryClient, onDeleted);
  };

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await onSubmit(toMovementInput(values));
    } catch (error) {
      if (!applyApiFieldErrors(error, setError, MOVEMENT_FORM_FIELDS, movementFieldErrorText)) {
        setFormError(errorText(error));
      }
    }
  });

  return (
    <View style={styles.form}>
      <SegmentedControl
        label="Tipo de movimiento"
        options={TYPE_OPTIONS}
        value={type}
        onChange={changeType}
      />
      <Controller
        control={control}
        name="amount"
        render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
          <AmountInput
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            error={error?.message}
            autoFocus={value === ''}
          />
        )}
      />
      <Controller
        control={control}
        name="concept"
        render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
          <TextField
            label="Concepto"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            error={error?.message}
            maxLength={80}
          />
        )}
      />
      <Controller
        control={control}
        name="date"
        render={({ field: { onChange, value }, fieldState: { error } }) => (
          <DateField
            label="Fecha"
            value={value}
            onChange={onChange}
            maximumDate={today}
            minimumDate={monthsBefore(today, DATE_PICKER_MONTHS)}
            error={error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="tagId"
        render={({ field: { onChange, value }, fieldState: { error } }) => (
          <TagPicker
            type={type}
            tags={tags}
            selectedId={value}
            onSelect={onChange}
            onCreate={async (name) => {
              const tag = await createTag({ type, name });
              await invalidateTags(queryClient);
              return tag;
            }}
            onManage={manageTag}
            error={error?.message}
          />
        )}
      />
      {formError !== null ? (
        <Text color="danger" accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
      <Button label={submitLabel(type)} onPress={() => void submit()} loading={isSubmitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
});
