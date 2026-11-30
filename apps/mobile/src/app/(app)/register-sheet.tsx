import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { cardKeys, listCards } from '../../api/cards';
import { Button } from '../../components/Button';
import { ListPanel } from '../../components/ListPanel';
import { Text } from '../../components/Text';
import { useFrontCardStore } from '../../features/front-card-store';
import { colors, interaction, layout, radius, spacing, type ColorToken } from '../../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const ICON_BOX = layout.minTouchTarget;
const ICON_SIZE = 22;

function Option({
  title,
  description,
  icon,
  iconColor,
  iconBackground,
  onPress,
}: {
  title: string;
  description: string;
  icon: IconName;
  iconColor: ColorToken;
  iconBackground: ColorToken;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <View style={[styles.iconBox, { backgroundColor: colors[iconBackground] }]}>
        <Ionicons name={icon} size={ICON_SIZE} color={colors[iconColor]} />
      </View>
      <View style={styles.optionText}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="secondary" color="textSecondary">
          {description}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={ICON_SIZE - 4} color={colors.textTertiary} />
    </Pressable>
  );
}

/**
 * ActionSheet of the center button (spec 007 US7; docs/design-system.md): Gasto, Ingreso and
 * Compra con tarjeta. A native form sheet that the chosen screen replaces; it closes with the gesture or "Cancelar". "Compra con
 * tarjeta" opens "Registrar compra" with the card in front of the Tarjetas tab (FR-023); without
 * active cards that screen shows EmptyCards.
 */
export default function RegisterSheet() {
  const frontCardId = useFrontCardStore((state) => state.frontCardId);
  const cards = useQuery({ queryKey: cardKeys.list(false), queryFn: () => listCards(false) });

  const purchaseCardId =
    cards.data?.find((card) => card.id === frontCardId)?.id ?? cards.data?.[0]?.id;

  return (
    <ScrollView style={styles.sheet} contentContainerStyle={styles.content}>
      <Text variant="section" accessibilityRole="header">
        ¿Qué quieres registrar?
      </Text>
      <ListPanel>
        <Option
          title="Gasto"
          description="Resta de tu saldo disponible"
          icon="remove"
          iconColor="danger"
          iconBackground="dangerSoft"
          onPress={() => router.replace({ pathname: '/movement/new', params: { type: 'expense' } })}
        />
        <Option
          title="Ingreso"
          description="Suma a tu saldo disponible"
          icon="add"
          iconColor="success"
          iconBackground="successSoft"
          onPress={() => router.replace({ pathname: '/movement/new', params: { type: 'income' } })}
        />
        <Option
          title="Compra con tarjeta"
          description="Va al extracto; no toca tu saldo hasta que pagues"
          icon="card-outline"
          iconColor="primaryStrong"
          iconBackground="primarySoft"
          onPress={() =>
            router.replace({
              pathname: '/purchase/new',
              params: purchaseCardId === undefined ? {} : { cardId: purchaseCardId },
            })
          }
        />
      </ListPanel>
      <Button label="Cancelar" variant="secondary" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.surface },
  content: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: spacing['2xl'],
    paddingBottom: layout.sectionGap,
    gap: spacing.lg,
  },
  option: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1, gap: spacing.xs },
  pressed: { opacity: interaction.pressedOpacity },
});
