import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { cardKeys, listCards } from '../../../api/cards';
import { getSummary, summaryKeys } from '../../../api/summary';
import { Button } from '../../../components/Button';
import { CardCarousel } from '../../../components/CardCarousel';
import { CycleSummary } from '../../../components/CycleSummary';
import { EmptyCards } from '../../../components/EmptyCards';
import { QueryError } from '../../../components/QueryError';
import { Screen } from '../../../components/Screen';
import { SectionHeader } from '../../../components/SectionHeader';
import { Text } from '../../../components/Text';
import { useFrontCardStore } from '../../../features/front-card-store';
import { useRefetchOnAppActive } from '../../../features/use-refetch-on-app-active';
import { useRefetchOnFocus } from '../../../features/use-refetch-on-focus';
import { colors, interaction, layout, spacing } from '../../../theme';

/**
 * Tarjetas tab (spec 007 US7; docs/design-system.md → Pantallas → Tarjetas): what left the home in
 * spec 007. Carousel, the cycle summary of the card in front with its "Deuda total", "Registrar
 * compra" and "Ver extractos" of that card, and "Archivadas (n)" only when there are some. The card
 * in front is remembered for the center button's "Compra con tarjeta" (FR-023).
 */
export default function CardsScreen() {
  const summary = useQuery({ queryKey: summaryKeys.all, queryFn: getSummary });
  const archived = useQuery({ queryKey: cardKeys.list(true), queryFn: () => listCards(true) });
  const frontCardId = useFrontCardStore((state) => state.frontCardId);
  const setFrontCardId = useFrontCardStore((state) => state.setFrontCardId);
  useRefetchOnFocus(summary.refetch);
  useRefetchOnFocus(archived.refetch);
  useRefetchOnAppActive(summary.refetch);

  const cards = summary.data?.cards ?? [];
  // The stored card may have been archived meanwhile: then the first one is in front.
  const front = cards.find((item) => item.card.id === frontCardId) ?? cards[0];
  const archivedCount = archived.data?.length ?? 0;

  return (
    <Screen edges={['top']}>
      <SectionHeader
        title="Tarjetas"
        titleVariant="title"
        action="Agregar"
        actionLabel="Agregar tarjeta"
        onAction={() => router.push('/card/new')}
      />

      {summary.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Cargando tarjetas" />
      ) : summary.isError ? (
        <QueryError
          error={summary.error}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      ) : cards.length === 0 || !front ? (
        <EmptyCards />
      ) : (
        <>
          <CardCarousel
            cards={cards.map((item) => item.card)}
            onPressCard={(card) => router.push({ pathname: '/card/[id]', params: { id: card.id } })}
            onActiveChange={(card) => setFrontCardId(card.id)}
          />
          <CycleSummary summary={front} showDebt />
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                label="Registrar compra"
                onPress={() =>
                  router.push({ pathname: '/purchase/new', params: { cardId: front.card.id } })
                }
              />
            </View>
            <View style={styles.flex}>
              <Button
                label="Ver extractos"
                variant="secondary"
                onPress={() =>
                  router.push({ pathname: '/card/[id]/statements', params: { id: front.card.id } })
                }
              />
            </View>
          </View>
        </>
      )}

      {archivedCount > 0 ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Tarjetas archivadas: ${archivedCount}`}
          onPress={() => router.push('/card/archived')}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <Text variant="bodyStrong" color="primaryStrong">
            Archivadas ({archivedCount})
          </Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  link: {
    minHeight: layout.minTouchTarget,
    alignSelf: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: interaction.pressedOpacity },
});
