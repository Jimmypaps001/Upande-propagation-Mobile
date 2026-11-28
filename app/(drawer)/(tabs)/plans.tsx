import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Pill } from '@/src/components/Pill';
import { propagationPlans, type PlanRow } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/** The propagation plans the server keeps, newest first. */
export default function Plans() {
  const router = useRouter();
  const openMenu = useOpenMenu();
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      propagationPlans()
        .then((rows) => {
          setError(null);
          setPlans(rows);
        })
        .catch((e) => setError(userMessage(e, 'Could not load the plans.'))),
    [],
  );

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen
      title="Plans"
      leftIcon="menu"
      onPressLeft={openMenu}
      loading={plans === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {plans && plans.length === 0 ? <Text style={s.none}>No plans yet.</Text> : null}
      {(plans ?? []).map((p) => (
        <TouchableOpacity
          key={p.name}
          style={s.row}
          activeOpacity={0.7}
          onPress={() => router.push({ pathname: '/plan/[name]', params: { name: p.name } })}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {p.variety ?? p.name}
            </Text>
            <Text style={s.sub} numberOfLines={1}>
              {[p.name, p.farm, p.season, p.propagation_unit].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {p.status ? <Pill value={p.status} /> : null}
          <Ionicons name="chevron-forward" size={18} color={colors.text} />
        </TouchableOpacity>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  none: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, textAlign: 'center', padding: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  title: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  sub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
});
