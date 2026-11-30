import Ionicons from '@expo/vector-icons/Ionicons';
import { formatSignedCop } from '@corte/domain';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatCop } from '../features/money';
import {
  balanceGradient,
  cardGradient,
  colors,
  interaction,
  layout,
  onPrimaryAlpha,
  radius,
  spacing,
  typography,
} from '../theme';
import { Text } from './Text';

const ACTION_HEIGHT = 48;
const ICON_SIZE = 18;

function Action({
  label,
  icon,
  primary,
  onPress,
}: {
  label: string;
  icon: 'remove' | 'add';
  primary: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === 'Gasto' ? 'Registrar gasto' : 'Registrar ingreso'}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        primary ? styles.actionPrimary : styles.actionSecondary,
        pressed && styles.pressed,
      ]}
    >
      <Ionicons
        name={icon}
        size={ICON_SIZE}
        color={primary ? colors.primaryStrong : colors.onPrimary}
      />
      <Text
        variant="bodyStrong"
        style={{ color: primary ? colors.primaryStrong : colors.onPrimary }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * BalanceCard of docs/design-system.md (spec 007 US2, US3): "Saldo disponible" on the indigo
 * gradient and the Gasto / Ingreso buttons. Without movements it invites to register the opening
 * balance (FR-007). A negative balance carries "−".
 */
export function BalanceCard({ balance, hasMovements }: { balance: number; hasMovements: boolean }) {
  const text = balance < 0 ? formatSignedCop(balance) : formatCop(balance);
  return (
    <LinearGradient
      colors={balanceGradient}
      start={cardGradient.start}
      end={cardGradient.end}
      style={styles.card}
    >
      <View accessible accessibilityLabel={`Saldo disponible, ${text}`} style={styles.balance}>
        <Text variant="secondary" style={styles.label}>
          Saldo disponible
        </Text>
        <Text variant="amount" numberOfLines={1} adjustsFontSizeToFit style={styles.amount}>
          {text}
        </Text>
      </View>
      {!hasMovements ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Registra tu saldo inicial"
          onPress={() =>
            router.push({
              pathname: '/movement/new',
              params: { type: 'income', preset: 'initial' },
            })
          }
          style={({ pressed }) => [styles.invite, pressed && styles.pressed]}
        >
          <Text variant="bodyStrong" style={styles.inviteText}>
            Registra tu saldo inicial
          </Text>
          <Ionicons name="chevron-forward" size={ICON_SIZE} color={colors.onPrimary} />
        </Pressable>
      ) : null}
      <View style={styles.actions}>
        <Action
          label="Gasto"
          icon="remove"
          primary
          onPress={() => router.push({ pathname: '/movement/new', params: { type: 'expense' } })}
        />
        <Action
          label="Ingreso"
          icon="add"
          primary={false}
          onPress={() => router.push({ pathname: '/movement/new', params: { type: 'income' } })}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    paddingTop: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
  },
  balance: { gap: spacing.xs },
  label: { color: onPrimaryAlpha.label },
  amount: { ...typography.amount, color: colors.onPrimary },
  invite: {
    minHeight: layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inviteText: { color: colors.onPrimary, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: {
    flex: 1,
    height: ACTION_HEIGHT,
    borderRadius: radius.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  actionPrimary: { backgroundColor: colors.surface },
  actionSecondary: {
    backgroundColor: onPrimaryAlpha.fill,
    borderWidth: 1,
    borderColor: onPrimaryAlpha.border,
  },
  pressed: { opacity: interaction.pressedOpacity },
});
