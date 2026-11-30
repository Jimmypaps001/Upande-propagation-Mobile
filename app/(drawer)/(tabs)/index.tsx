import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SkeletonDashboard } from '@/src/components/Skeleton';
import { unitOverview, type UnitOverview } from '@/src/services/batches-api';
import { consignments } from '@/src/services/operations-api';
import { onPlan, type IncomingItem, type PlanStatus } from '@/src/services/model-api';
import { PlanBadge, sayVerdict } from '@/src/components/PlanBadge';
import { useAuthStore } from '@/src/stores/authStore';
import { useNetworkStore } from '@/src/stores/networkStore';
import { useUnitStore } from '@/src/stores/unitStore';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * The home page: the unit's numbers and nothing else, in the production app's
 * dashboard design (dark hero, dark bento tiles, amber card, compact rows).
 * Everywhere else is reached from the sidebar.
 */

const HERO_BG = '#052E16';
const HERO_ACCENT = '#0A4A22';
const DARK_A = '#171717';
const DARK_B = '#1C1917';
const DARK_LOSS_ACTIVE = '#3B0A0A';

const DO: { label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>['name']; href: Href }[] = [
  { label: 'Receive', hint: 'A delivery at the gate', icon: 'cube-outline', href: '/arrival' },
  { label: 'Scan a batch', hint: 'See it, move it, dispatch it', icon: 'qr-code-outline', href: '/scan' },
  { label: 'Log activity', hint: 'Scan, then count, losses, what you saw', icon: 'create-outline', href: { pathname: '/scan', params: { then: 'log' } } },
  { label: 'Batches', hint: 'Everything on the bench', icon: 'layers-outline', href: '/batches' },
];

export default function Home() {
  const insets = useSafeAreaInsets();
  const drawer = useNavigation<{ openDrawer: () => void }>();
  const router = useRouter();
  const unit = useUnitStore((s) => s.unit);
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  const online = useNetworkStore((s) => s.online);
  const firstName = (fullName || email || 'there').split(' ')[0];

  const [data, setData] = useState<UnitOverview | null>(null);
  const [awaiting, setAwaiting] = useState(0);
  const [plans, setPlans] = useState<PlanStatus[]>([]);
  const [incoming, setIncoming] = useState<IncomingItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const overview = await unitOverview(unit ?? undefined);
      setData(overview);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the unit.');
    }
    try {
      const r = await onPlan();
      setPlans(r.plans);
      setIncoming((r.incoming ?? []).slice(0, 3));
    } catch {
      setPlans([]);
      setIncoming([]);
    }
    try {
      const rows = await consignments();
      setAwaiting(rows.filter((c) => c.status === 'Awaiting Check' || c.status === 'Held').length);
    } catch {
      setAwaiting(0);
    }
  }, [unit]);

  // Started from a promise continuation, so nothing is set while the effect body runs.
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const k = useMemo(() => {
    const batches = data?.batches ?? [];
    const onHand = data?.space?.on_hand ?? batches.reduce((n, b) => n + (b.total_survived || 0), 0);
    const ready = batches.reduce((n, b) => n + (b.available_to_dispatch || 0), 0);
    const losses = batches.reduce((n, b) => n + (b.total_mortality || 0), 0);
    const byStage = new Map((data?.by_stage ?? []).map((r) => [r.stage, r]));
    const varieties = [...(data?.varieties ?? [])].sort((a, b) => b.plants - a.plants).slice(0, 6);
    return {
      onHand,
      batchCount: batches.length,
      free: data?.space?.free ?? null,
      used: data?.space?.utilisation_pct ?? null,
      // Free bench area in hectares: the bench's m² times the share not in use.
      freeHa: freeHectares(data?.space?.bench_sqm, data?.space?.utilisation_pct),
      benchHa: data?.space?.bench_sqm ? data.space.bench_sqm / 10000 : null,
      ready,
      losses,
      dueOut: data?.due_out?.length ?? 0,
      scouting: data?.diseases?.length ?? 0,
      byStage,
      varieties,
    };
  }, [data]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[s.bar, { paddingTop: insets.top + spacing.sm }]}>
        <TouchableOpacity onPress={() => drawer.openDrawer()} hitSlop={8} accessibilityLabel="Open menu">
          <Ionicons name="menu" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={s.barTitle} numberOfLines={1}>
          {unit ?? 'All units'}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.text} />}
      >
        <Text style={s.greeting}>Welcome back, {firstName}</Text>

        <View style={s.topRow}>
          <Text style={s.dateText}>{formatToday()}</Text>
          <View style={[s.statusPill, online ? s.pillLive : s.pillOffline]}>
            <View style={[s.statusDot, online ? s.dotLive : s.dotOffline]} />
            <Text style={[s.statusText, online ? s.statusTextLive : s.statusTextOffline]}>
              {online ? 'Live' : 'Offline'}
            </Text>
          </View>
        </View>

        {/* The day's work, first: take a delivery in, scan a batch to work on it, find a batch. */}
        <View style={s.doGrid}>
          {DO.map((d) => (
            <TouchableOpacity
              key={d.label}
              style={s.doTile}
              activeOpacity={0.8}
              onPress={() => router.push(d.href)}
              accessibilityLabel={d.label}
            >
              <Ionicons name={d.icon} size={28} color={colors.textOnPrimary} />
              <Text style={s.doLabel}>{d.label}</Text>
              <Text style={s.doHint}>{d.hint}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {incoming.length ? (
          <TouchableOpacity style={s.planCard} activeOpacity={0.8} onPress={() => router.push('/on-plan')}>
            <View style={s.planHead}>
              <Text style={s.planTitle}>Coming in</Text>
              <Text style={s.planCount}>next {incoming.length}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
            {incoming.map((i, n) => (
              <View key={`${i.kind}-${n}`} style={s.planRow}>
                <Text style={[s.planSay, { width: 64 }, i.late && { color: colors.error }]}>{i.week || '—'}</Text>
                <Text style={s.planName} numberOfLines={1}>
                  {i.kind === 'Delivery'
                    ? `${i.variety} · ${Math.round(i.units ?? 0).toLocaleString()} ${i.form === 'Roots' ? 'roots' : 'TC'}`
                    : `${i.farm || i.request} · ${Math.round(i.plants).toLocaleString()} plants`}
                </Text>
              </View>
            ))}
          </TouchableOpacity>
        ) : null}

        {plans.length ? (
          <TouchableOpacity style={s.planCard} activeOpacity={0.8} onPress={() => router.push('/on-plan')}>
            <View style={s.planHead}>
              <Text style={s.planTitle}>On plan?</Text>
              <Text style={s.planCount}>
                {plans.filter((p) => p.verdict.status === 'on plan').length} on plan ·{' '}
                {plans.filter((p) => p.verdict.status === 'short').length} short
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
            {[...plans]
              .filter((p) => p.verdict.status !== 'waiting')
              .sort((a, b) => a.verdict.by - b.verdict.by)
              .slice(0, 3)
              .map((p) => (
                <View key={p.plan} style={s.planRow}>
                  <Text style={s.planName} numberOfLines={1}>
                    {p.variety || p.plan}
                  </Text>
                  <Text style={s.planSay} numberOfLines={1}>
                    {sayVerdict(p.verdict)}
                  </Text>
                  <PlanBadge v={p.verdict} small />
                </View>
              ))}
          </TouchableOpacity>
        ) : null}

        {error ? (
          <TouchableOpacity style={s.errorBanner} onPress={refresh} activeOpacity={0.8}>
            <Ionicons name="alert-circle-outline" size={16} color="#991B1B" />
            <Text style={s.errorText}>{error}</Text>
            <Ionicons name="refresh" size={16} color="#991B1B" />
          </TouchableOpacity>
        ) : null}

        {data === null && !error ? (
          <SkeletonDashboard />
        ) : (
          <Animated.View entering={FadeInDown.duration(260)}>
            <View style={s.hero}>
              <View style={s.heroBubble} />
              <Text style={s.heroChip}>PLANTS ON HAND</Text>
              <Text style={s.heroNumber} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                {k.onHand.toLocaleString()}
              </Text>
              <Text style={s.heroUnit}>
                plants · {k.batchCount} {k.batchCount === 1 ? 'batch' : 'batches'} on the bench
              </Text>
              <Ionicons name="leaf" size={72} color="rgba(255,255,255,0.06)" style={s.heroIcon} />
            </View>

            <View style={s.row}>
              <View style={[s.tile, { backgroundColor: DARK_A }]}>
                <Text style={s.tileChip}>FREE SPACE</Text>
                <Text style={s.tileNumber} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {k.freeHa == null ? '—' : formatHa(k.freeHa)}
                </Text>
                <Text style={s.tileUnit}>
                  {k.freeHa == null
                    ? 'no bench area set'
                    : `ha of ${formatHa(k.benchHa ?? 0)} ha${k.used != null ? ` · ${k.used}% used` : ''}`}
                </Text>
              </View>
              <View style={[s.tile, { backgroundColor: DARK_B }]}>
                <Text style={s.tileChip}>READY TO DISPATCH</Text>
                <Text style={s.tileNumber} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                  {k.ready.toLocaleString()}
                </Text>
                <Text style={s.tileUnit}>
                  plants · {k.dueOut} {k.dueOut === 1 ? 'batch' : 'batches'} due out
                </Text>
              </View>
            </View>

            <View style={[s.lossTile, k.losses > 0 && s.lossTileActive]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.tileChip, k.losses > 0 && { color: '#FECACA' }]}>LOSSES</Text>
                <Text
                  style={[s.lossNumber, k.losses > 0 ? { color: '#FCA5A5' } : { color: colors.textMuted }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.5}
                >
                  {k.losses.toLocaleString()}
                </Text>
                <Text style={[s.tileUnit, k.losses > 0 && { color: '#FCA5A5' }]}>plants on these batches</Text>
              </View>
              <View style={s.lossSide}>
                <View style={s.lossSideRow}>
                  <Text style={s.lossSideLabel}>Scouting logs</Text>
                  <Text style={s.lossSideValue}>{k.scouting.toLocaleString()}</Text>
                </View>
              </View>
            </View>

            {awaiting > 0 ? (
              <View style={s.pendingBanner}>
                <Ionicons name="time-outline" size={15} color="#92400E" />
                <Text style={s.pendingText}>
                  <Text style={s.pendingNum}>{awaiting.toLocaleString()}</Text>{' '}
                  {awaiting === 1 ? 'delivery' : 'deliveries'} waiting to be checked in
                </Text>
              </View>
            ) : null}

            <View style={s.stageCard}>
              <Text style={s.stageLabel}>PLANTS BY STAGE</Text>
              <View style={s.stageGrid}>
                {/* The stages plants are standing at now, in the server's order: no fixed ladder. */}
                {(data?.by_stage ?? []).map((r) => {
                  const st = r.stage;
                  return (
                    <View key={st} style={s.stageStat}>
                      <Text style={s.stageNum} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                        {(r.plants ?? 0).toLocaleString()}
                      </Text>
                      <Text style={s.stageName} numberOfLines={1}>
                        {st}
                      </Text>
                      <Text style={s.stageSub}>
                        {r.batches ?? 0} {r.batches === 1 ? 'batch' : 'batches'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {k.varieties.length > 0 ? (
              <View style={s.section}>
                <Text style={s.sectionLabel}>TOP VARIETIES</Text>
                <View style={s.varietyRow}>
                  {k.varieties.map((v) => (
                    <View key={v.variety} style={s.varietyChip}>
                      <Text style={s.varietyChipNum}>{v.plants.toLocaleString()}</Text>
                      <Text style={s.varietyChipName} numberOfLines={1}>
                        {v.variety_name || v.variety}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

function formatToday(): string {
  const d = new Date();
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

const s = StyleSheet.create({
  planCard: {
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  planHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  planTitle: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  planCount: { flex: 1, textAlign: 'right', fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  planName: { flex: 1, fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  planSay: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  doGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  doTile: {
    width: '48.5%',
    minHeight: 112,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: HERO_BG,
    justifyContent: 'flex-end',
    gap: 2,
  },
  doLabel: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.textOnPrimary, marginTop: spacing.sm },
  doHint: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: 'rgba(255,255,255,0.7)' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  barTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: colors.text,
  },
  scroll: { padding: spacing.lg, paddingBottom: spacing.xxl },
  greeting: { fontFamily: fontFamily.semiBold, fontSize: fontSize.lg, color: colors.text, marginBottom: spacing.md },

  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  dateText: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  pillLive: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  pillOffline: { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  dotLive: { backgroundColor: '#16A34A' },
  dotOffline: { backgroundColor: '#D97706' },
  statusText: { fontFamily: fontFamily.medium, fontSize: fontSize.xs },
  statusTextLive: { color: '#16A34A' },
  statusTextOffline: { color: '#D97706' },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FEF2F2',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: { flex: 1, fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: '#991B1B' },

  hero: {
    backgroundColor: HERO_BG,
    borderRadius: 24,
    padding: spacing.xl,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    minHeight: 160,
  },
  heroBubble: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: HERO_ACCENT,
    bottom: -60,
    right: -40,
  },
  heroChip: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: 'rgba(255,255,255,0.55)',
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
  },
  heroNumber: { fontFamily: fontFamily.bold, fontSize: 52, color: '#FFFFFF', lineHeight: 56 },
  heroUnit: { fontFamily: fontFamily.regular, fontSize: fontSize.md, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  heroIcon: { position: 'absolute', bottom: spacing.lg, right: spacing.xl },

  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  tile: { flex: 1, borderRadius: 20, padding: spacing.lg, minHeight: 110, justifyContent: 'flex-end' },
  tileChip: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  tileNumber: { fontFamily: fontFamily.bold, fontSize: 34, color: '#FFFFFF', lineHeight: 38 },
  tileUnit: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: 'rgba(255,255,255,0.5)', marginTop: 2 },

  lossTile: {
    backgroundColor: DARK_B,
    borderRadius: 20,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  lossTileActive: { backgroundColor: DARK_LOSS_ACTIVE },
  lossNumber: { fontFamily: fontFamily.bold, fontSize: 36, lineHeight: 40 },
  lossSide: { justifyContent: 'center', gap: spacing.xs, paddingTop: 6 },
  lossSideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minWidth: 110,
  },
  lossSideLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: 'rgba(255,255,255,0.45)' },
  lossSideValue: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: '#FFFFFF' },

  pendingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  pendingText: { flex: 1, fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: '#92400E' },
  pendingNum: { fontFamily: fontFamily.bold },

  stageCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 20,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  stageLabel: { fontFamily: fontFamily.medium, fontSize: 10, color: '#92400E', letterSpacing: 1.2 },
  stageGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md, rowGap: spacing.md },
  stageStat: { width: '33.33%', alignItems: 'center' },
  stageNum: { fontFamily: fontFamily.bold, fontSize: fontSize.xl, color: colors.text },
  stageName: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: '#92400E', marginTop: 2 },
  stageSub: { fontFamily: fontFamily.regular, fontSize: 10, color: colors.textMuted },

  section: { marginTop: spacing.sm, marginBottom: spacing.sm },
  sectionLabel: { fontFamily: fontFamily.semiBold, fontSize: 10, color: colors.textMuted, letterSpacing: 1.4 },
  varietyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  varietyChip: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minWidth: 92,
  },
  varietyChipNum: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.text },
  varietyChipName: {
    fontFamily: fontFamily.regular,
    fontSize: 10,
    color: colors.textMuted,
    marginTop: 1,
    maxWidth: 100,
  },
});

/** Free bench area in hectares, or null when the unit has no bench area or capacity set. */
function freeHectares(benchSqm: number | null | undefined, usedPct: number | null | undefined): number | null {
  if (!benchSqm) return null;
  const used = usedPct == null ? 0 : Math.min(Math.max(usedPct, 0), 100);
  return (benchSqm * (100 - used)) / 100 / 10000;
}

/** Hectares to a readable figure: bench areas are small, so keep enough decimals. */
function formatHa(ha: number): string {
  if (ha >= 10) return ha.toLocaleString(undefined, { maximumFractionDigits: 1 });
  if (ha >= 1) return ha.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return ha.toLocaleString(undefined, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

