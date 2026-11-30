import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { errorText } from '../../../../api/errors';
import { getStatement, payStatement, statementKeys } from '../../../../api/statements';
import { Button } from '../../../../components/Button';
import { DeductSwitch } from '../../../../components/DeductSwitch';
import { QueryError } from '../../../../components/QueryError';
import { statementAmountText } from '../../../../components/StatementRow';
import { Text } from '../../../../components/Text';
import { formatLongDate } from '../../../../features/dates';
import { invalidateCardLedger } from '../../../../features/ledger-cache';
import { colors, layout, spacing } from '../../../../theme';

/**
 * "Marcar pagado" of a statement (spec 007 FR-017; docs/design-system.md → Hoja "Marcar pagado"):
 * the same sheet as the recurring payments, without the amount field (the amount is its "A
 * pagar"), with "Descontar de mi saldo" on by default. The switch value is always sent.
 */
export default function PayStatementSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const detail = useQuery({ queryKey: statementKeys.detail(id), queryFn: () => getStatement(id) });
  const [deduct, setDeduct] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const confirm = async (cardId: string) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await payStatement(id, deduct);
      await invalidateCardLedger(queryClient, cardId);
      router.back();
    } catch (error) {
      setFormError(errorText(error));
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.sheet} contentContainerStyle={styles.content}>
      {detail.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando extracto" />
      ) : detail.isError ? (
        <QueryError
          error={detail.error}
          onRetry={() => void detail.refetch()}
          retrying={detail.isFetching}
        />
      ) : (
        <>
          <Text variant="section" accessibilityRole="header">
            Marcar pagado · extracto del {formatLongDate(detail.data.cutoffDate)}
          </Text>
          <View accessible accessibilityLabel={`A pagar: ${statementAmountText(detail.data)}`}>
            <Text variant="secondary" color="textSecondary">
              A pagar{detail.data.hasInterest ? ' (estimado)' : ''}
            </Text>
            <Text variant="amount" style={styles.tabular}>
              {statementAmountText(detail.data)}
            </Text>
            <Text variant="secondary" color="textSecondary">
              Se registra con la fecha de hoy.
            </Text>
          </View>
          <DeductSwitch value={deduct} onChange={setDeduct} disabled={submitting} />
          {formError !== null ? (
            <Text color="danger" accessibilityLiveRegion="polite">
              {formError}
            </Text>
          ) : null}
          <Button
            label="Confirmar pago"
            onPress={() => void confirm(detail.data.cardId)}
            loading={submitting}
          />
          <Button
            label="Cancelar"
            variant="secondary"
            onPress={() => router.back()}
            disabled={submitting}
          />
        </>
      )}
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
  tabular: { fontVariant: ['tabular-nums'] },
});
