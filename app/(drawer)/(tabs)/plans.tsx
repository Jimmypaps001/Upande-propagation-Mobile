import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Pill } from '@/src/components/Pill';
import { propagationPlans, type PlanRow } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

type Show = 'all' | 'not' | 'started';
const SHOW: { key: Show; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'not', label: 'Not started' },
  { key: 'started', label: 'Started' },
];

interface FarmGroup {
  farm: string;
  plans: PlanRow[];
  started: number;
}
interface CompanyGroup {
  company: string;
  farms: FarmGroup[];
  total: number;
  started: number;
}

/** Business unit, then farm, then each plan, with whether work has started on it. */
function group(rows: PlanRow[]): CompanyGroup[] {
  const byCompany = new Map<string, Map<string, PlanRow[]>>();
  for (const p of rows) {
    const company = p.company || 'No company';
    const farm = p.farm || 'No farm';
    if (!byCompany.has(company)) byCompany.set(company, new Map());
    const farms = byCompany.get(company)!;
    if (!farms.has(farm)) farms.set(farm, []);
    farms.get(farm)!.push(p);
  }
  return [...byCompany.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([company, farms]) => {
      const fg = [...farms.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([farm, plans]) => ({ farm, plans, started: plans.filter((p) => p.started).length }));
      return {
        company,
        farms: fg,
        total: fg.reduce((n, f) => n + f.plans.length, 0),
        started: fg.reduce((n, f) => n + f.started, 0),
      };
    });
}

function workLine(p: PlanRow): string | null {
  if (!p.started) return null;
  const parts = [
    p.batches ? `${p.batches} batch${p.batches === 1 ? '' : 'es'}` : null,
    p.counts ? `${p.counts} weekly count${p.counts === 1 ? '' : 's'}` : null,
    p.arrivals ? `${p.arrivals} arrival${p.arrivals === 1 ? '' : 's'}` : null,
    p.last_activity ? `last ${p.last_activity}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** The propagation plans the server keeps, by business unit and farm, and which have started. */
export default function Plans() {
  const router = useRouter();
  const openMenu = useOpenMenu();
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [show, setShow] = useState<Show>('all');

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

  // An older server sends no `started`: say nothing rather than call every plan not started.
  const knowsStarted = (plans ?? []).some((p) => p.started !== undefined);
  const shown = useMemo(
    () =>
      (plans ?? []).filter((p) => show === 'all' || !knowsStarted || (show === 'started' ? p.started : !p.started)),
    [plans, show, knowsStarted],
  );
  const groups = useMemo(() => group(shown), [shown]);
  const total = plans?.length ?? 0;
  const startedTotal = (plans ?? []).filter((p) => p.started).length;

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

      {knowsStarted && total > 0 ? (
        <>
          <Text style={s.summary}>
            {startedTotal} of {total} plans started
          </Text>
          <View style={s.chips}>
            {SHOW.map((o) => (
              <TouchableOpacity
                key={o.key}
                style={[s.chip, show === o.key ? s.chipOn : null]}
                onPress={() => setShow(o.key)}
                activeOpacity={0.7}
              >
                <Text style={[s.chipText, show === o.key ? s.chipTextOn : null]}>{o.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      ) : null}

      {plans && plans.length > 0 && shown.length === 0 ? (
        <Text style={s.none}>{show === 'started' ? 'No plan has started yet.' : 'Every plan has started.'}</Text>
      ) : null}

      {groups.map((c) => (
        <View key={c.company} style={s.company}>
          <View style={s.companyHead}>
            <Text style={s.companyName} numberOfLines={1}>
              {c.company}
            </Text>
            {knowsStarted ? (
              <Text style={s.count}>
                {c.started} of {c.total} started
              </Text>
            ) : null}
          </View>

          {c.farms.map((f) => (
            <View key={f.farm} style={s.farm}>
              <View style={s.farmHead}>
                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                <Text style={s.farmName} numberOfLines={1}>
                  {f.farm}
                </Text>
                {knowsStarted ? (
                  <Text style={s.count}>
                    {f.started} of {f.plans.length} started
                  </Text>
                ) : null}
              </View>

              {f.plans.map((p) => {
                const work = workLine(p);
                return (
                  <TouchableOpacity
                    key={p.name}
                    style={s.row}
                    activeOpacity={0.7}
                    onPress={() => router.push({ pathname: '/plan/[name]', params: { name: p.name } })}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={s.title} numberOfLines={1}>
                        {p.variety_name ?? p.variety ?? p.name}
                      </Text>
                      <Text style={s.sub} numberOfLines={1}>
                        {[p.season, p.name, p.status, p.propagation_unit].filter(Boolean).join(' · ')}
                      </Text>
                      {work ? (
                        <Text style={s.work} numberOfLines={1}>
                          {work}
                        </Text>
                      ) : null}
                    </View>
                    {p.started === undefined ? null : p.started ? (
                      <Pill value="Started" tone="success" />
                    ) : (
                      <Pill value="Not started" tone="warn" />
                    )}
                    <Ionicons name="chevron-forward" size={18} color={colors.text} />
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  none: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, textAlign: 'center', padding: spacing.xl },
  summary: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: borderRadius.full, backgroundColor: colors.surfaceAlt },
  chipOn: { backgroundColor: colors.primary },
  chipText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.textSecondary },
  chipTextOn: { color: colors.textOnPrimary },
  company: { marginBottom: spacing.lg },
  companyHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.fieldBorder,
    paddingBottom: spacing.xs,
    marginBottom: spacing.sm,
  },
  companyName: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.lg, color: colors.text },
  farm: { marginBottom: spacing.sm },
  farmHead: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.xs },
  farmName: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  count: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.textSecondary },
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
  work: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: '#166534', marginTop: 2 },
});
