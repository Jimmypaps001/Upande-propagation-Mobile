import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useGoBack } from '@/src/hooks/useGoBack';
import { Screen } from '@/src/components/Screen';
import { LabeledInput } from '@/src/components/LabeledInput';
import { Pill } from '@/src/components/Pill';
import { protocols, type ProtocolRow } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * Propagation protocols: one per variety on its crop's route, with the weeks
 * and losses at every stage. The same records the desk keeps, read as they are.
 */
export default function Protocols() {
  const goBack = useGoBack();
  const router = useRouter();
  const [rows, setRows] = useState<ProtocolRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          setRows(await protocols());
        } catch (e) {
          setError(userMessage(e, 'Could not load the protocols.'));
        }
      })(),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows ?? []).filter(
      (r) =>
        !q ||
        (r.variety_name || r.variety).toLowerCase().includes(q) ||
        (r.crop_type || '').toLowerCase().includes(q) ||
        (r.route || '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  return (
    <Screen
      title="Propagation protocols"
      leftIcon="arrow-back"
      onPressLeft={goBack}
      loading={rows === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <LabeledInput label="Find" value={search} onChangeText={setSearch} placeholder="Variety, crop or route" />
      {shown.length === 0 && rows !== null ? <Text style={s.none}>No protocols.</Text> : null}
      {shown.map((r) => (
        <TouchableOpacity
          key={r.name}
          style={s.row}
          activeOpacity={0.7}
          onPress={() => router.push({ pathname: '/propagation-protocol/[name]', params: { name: r.name } })}
        >
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {r.variety_name || r.variety}
            </Text>
            <Text style={s.sub} numberOfLines={1}>
              {[r.crop_type, r.route, r.farm].filter(Boolean).join(' · ')}
            </Text>
            <View style={s.pills}>
              <Pill value={r.status || 'Draft'} tone={r.status === 'Active' ? 'success' : 'neutral'} />
              {r.total_weeks ? <Pill label="To farm" value={`${r.total_weeks} wk`} /> : null}
              {r.survival_pct ? <Pill label="Survive" value={`${Math.round(r.survival_pct)}%`} /> : null}
            </View>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  none: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.textMuted, marginTop: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  sub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
});
