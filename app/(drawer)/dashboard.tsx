import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { ChipChoice, PickerField } from '@/src/components/PickerField';
import { DateRangeField } from '@/src/components/DateRangeField';
import { performance, type PerformanceFilters, type SurvivalRow, type UnitPerformance } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

const PERIODS = ['1 month', '3 months', '6 months', '12 months', 'Dates'] as const;
const RAISED = ['All', 'Propagation Plan', 'Seedling Request', 'Own'] as const;
const STATES = ['All', 'Running', 'Finished'] as const;
const SHOWS = ['Actual vs expected', 'Actual', 'Expected', 'Gap'] as const;
const ROWS = ['All', 'Worse than protocol'] as const;
type Show = (typeof SHOWS)[number];
const ALL = '';

/**
 * How the unit's batches actually go against their protocols, filtered by
 * crop, variety, route, stage, what they were raised for, running or finished,
 * and when they started -- shown as actual, expected, both, or the gap.
 */
export default function Dashboard() {
  const openMenu = useOpenMenu();
  const router = useRouter();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('6 months');
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [crop, setCrop] = useState(ALL);
  const [variety, setVariety] = useState(ALL);
  const [route, setRoute] = useState(ALL);
  const [stage, setStage] = useState(ALL);
  const [raised, setRaised] = useState<(typeof RAISED)[number]>('All');
  const [state, setState] = useState<(typeof STATES)[number]>('All');
  const [show, setShow] = useState<Show>('Actual vs expected');
  const [rowsOf, setRowsOf] = useState<(typeof ROWS)[number]>('All');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [data, setData] = useState<UnitPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);

  const filters = useMemo<PerformanceFilters>(() => {
    const f: PerformanceFilters = {
      crop,
      variety,
      route,
      stage,
      raised_for: raised === 'All' ? null : raised,
      state: state === 'All' ? null : state,
    };
    if (period === 'Dates') {
      f.from_date = from;
      f.to_date = to;
    } else f.months = parseInt(period, 10);
    return f;
  }, [crop, variety, route, stage, raised, state, period, from, to]);

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          setLoading(true);
          setData(await performance(filters));
        } catch (e) {
          setError(userMessage(e, 'Could not load the dashboard.'));
        } finally {
          setLoading(false);
        }
      })(),
    [filters],
  );

  useEffect(() => {
    if (period === 'Dates' && !from) return;
    load();
  }, [load, period, from]);

  const active = [
    period === 'Dates' && from ? `${from} – ${to ?? 'today'}` : period !== 'Dates' ? period : null,
    crop,
    variety,
    route,
    stage,
    raised !== 'All' ? raised : null,
    state !== 'All' ? state : null,
    show !== 'Actual vs expected' ? show : null,
    rowsOf !== 'All' ? rowsOf : null,
  ].filter(Boolean) as string[];

  const clear = () => {
    setPeriod('6 months');
    setCrop(ALL);
    setVariety(ALL);
    setRoute(ALL);
    setStage(ALL);
    setRaised('All');
    setState('All');
    setShow('Actual vs expected');
    setRowsOf('All');
  };

  const worseOnly = rowsOf === 'Worse than protocol';
  const stages = (data?.stages ?? []).filter(
    (r) => !worseOnly || r.loss_pct > r.expected_loss_pct || (r.avg_days != null && !!r.expected_days && r.avg_days > r.expected_days),
  );
  const behind = (r: SurvivalRow) => r.survival_pct != null && r.expected_survival_pct != null && r.survival_pct < r.expected_survival_pct;
  const crops = (data?.crops ?? []).filter((r) => !worseOnly || behind(r));
  const varieties = (data?.varieties ?? []).filter((r) => !worseOnly || behind(r));
  const opts = (list: string[] | undefined, all: string) => async () => [
    { value: ALL, label: all },
    ...(list ?? []).map((v) => ({ value: v, label: v })),
  ];

  return (
    <Screen
      title="Dashboard"
      leftIcon="menu"
      onPressLeft={openMenu}
      loading={data === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <Card>
        <TouchableOpacity style={s.filterHead} onPress={() => setFiltersOpen(!filtersOpen)} activeOpacity={0.7}>
          <Ionicons name="options-outline" size={18} color={colors.text} />
          <Text style={s.filterTitle}>Filters</Text>
          {loading ? <Text style={s.rowSub}>loading…</Text> : null}
          <View style={{ flex: 1 }} />
          {active.length > 2 ? (
            <TouchableOpacity onPress={clear} hitSlop={8}>
              <Text style={s.clear}>Clear</Text>
            </TouchableOpacity>
          ) : null}
          <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
        </TouchableOpacity>
        <View style={s.activeRow}>
          {active.map((a) => (
            <View key={a} style={s.activeChip}>
              <Text style={s.activeText} numberOfLines={1}>
                {a}
              </Text>
            </View>
          ))}
        </View>

        {filtersOpen ? (
          <View style={{ marginTop: spacing.md }}>
            <ChipChoice label="Started" value={period} options={PERIODS} onChange={(v) => setPeriod(v as (typeof PERIODS)[number])} />
            {period === 'Dates' ? (
              <DateRangeField
                label="Started between"
                from={from}
                to={to}
                onChange={(f, t) => {
                  setFrom(f);
                  setTo(t);
                }}
              />
            ) : null}
            <PickerField
              key={`crop-${data?.options.crops.join()}`}
              label="Crop"
              value={crop || 'All crops'}
              load={opts(data?.options.crops, 'All crops')}
              onChange={(v) => setCrop(v)}
            />
            <PickerField
              key={`variety-${data?.options.varieties.join()}`}
              label="Variety"
              value={variety || 'All varieties'}
              load={opts(data?.options.varieties, 'All varieties')}
              onChange={(v) => setVariety(v)}
            />
            <PickerField
              key={`route-${data?.options.routes.join()}`}
              label="Route"
              value={route || 'All routes'}
              load={opts(data?.options.routes, 'All routes')}
              onChange={(v) => setRoute(v)}
            />
            <PickerField
              key={`stage-${data?.options.stages.join()}`}
              label="Stage"
              value={stage || 'All stages'}
              load={opts(data?.options.stages, 'All stages')}
              onChange={(v) => setStage(v)}
            />
            <ChipChoice label="Raised for" value={raised} options={RAISED} onChange={(v) => setRaised(v as (typeof RAISED)[number])} />
            <ChipChoice label="Batches" value={state} options={STATES} onChange={(v) => setState(v as (typeof STATES)[number])} />
            <ChipChoice label="Show" value={show} options={SHOWS} onChange={(v) => setShow(v as Show)} />
            <ChipChoice label="Rows" value={rowsOf} options={ROWS} onChange={(v) => setRowsOf(v as (typeof ROWS)[number])} />
          </View>
        ) : null}
      </Card>

      {data ? (
        <>
          <View style={s.kpis}>
            <Kpi label="Batches" value={num(data.batches)} />
            <Kpi label="Put in" value={num(data.put_in)} />
            <Kpi label="Standing" value={pair(data.standing, data.expected_standing, show, '')} bad={data.standing < data.expected_standing} />
            <Kpi label="Died" value={pair(data.died, data.expected_died, show, '')} bad={data.died > data.expected_died} />
            <Kpi
              label="Survival"
              value={pair(data.survival_pct, data.expected_survival_pct, show, '%')}
              bad={data.survival_pct != null && data.expected_survival_pct != null && data.survival_pct < data.expected_survival_pct}
            />
            <Kpi label="Running over" value={num(data.late.length)} bad={data.late.length > 0} />
          </View>

          {data.late.length ? (
            <Card title={`Running over (${data.late.length})`}>
              {data.late.slice(0, 15).map((l) => (
                <TouchableOpacity
                  key={`${l.batch}-${l.stage}`}
                  style={s.row}
                  activeOpacity={0.7}
                  onPress={() => router.push({ pathname: '/batch/[name]', params: { name: l.batch } })}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowText} numberOfLines={1}>
                      {l.variety || l.batch}
                    </Text>
                    <Text style={s.rowSub}>
                      {l.batch} · {l.stage} · {l.days} of {l.expected_days} days
                    </Text>
                  </View>
                  <Text style={s.bad}>+{l.days_over} days</Text>
                </TouchableOpacity>
              ))}
            </Card>
          ) : null}

          <Card title="Per stage">
            <Head first="Stage" cols={['Days', 'Lost']} show={show} />
            {stages.length === 0 ? <Text style={s.none}>Nothing to show.</Text> : null}
            {stages.map((r) => (
              <View key={r.stage} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowText} numberOfLines={1}>
                    {r.stage}
                  </Text>
                  <Text style={s.rowSub}>
                    {r.batches} batches · {num(r.died)} died
                  </Text>
                </View>
                <Text style={[s.col, r.avg_days != null && r.expected_days && r.avg_days > r.expected_days ? s.bad : null]}>
                  {pair(r.avg_days, r.expected_days, show, 'd')}
                </Text>
                <Text style={[s.col, r.loss_pct > r.expected_loss_pct ? s.bad : null]}>{pair(r.loss_pct, r.expected_loss_pct, show, '%')}</Text>
              </View>
            ))}
          </Card>

          <SurvivalCard title="Per crop" rows={crops.map((r) => ({ ...r, key: r.crop }))} show={show} behind={behind} />
          <SurvivalCard title="Per variety" rows={varieties.map((r) => ({ ...r, key: r.variety }))} show={show} behind={behind} />

          <Text style={s.note}>
            {show === 'Gap' ? 'Gap is actual minus the protocol.' : show === 'Actual vs expected' ? 'Actual / protocol.' : ''} Red is worse than the
            protocol. Batches started {data.since} to {data.to}.
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

function SurvivalCard({
  title,
  rows,
  show,
  behind,
}: {
  title: string;
  rows: (SurvivalRow & { key: string })[];
  show: Show;
  behind: (r: SurvivalRow) => boolean;
}) {
  return (
    <Card title={title}>
      <Head first={title.replace('Per ', '')} cols={['Standing', 'Survival']} show={show} />
      {rows.length === 0 ? <Text style={s.none}>Nothing to show.</Text> : null}
      {rows.map((r) => (
        <View key={r.key} style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.rowText} numberOfLines={1}>
              {r.key}
            </Text>
            <Text style={s.rowSub}>
              {r.batches} batches · {num(r.put_in)} put in
            </Text>
          </View>
          <Text style={[s.col, r.standing < r.expected_standing ? s.bad : null]}>{pair(r.standing, r.expected_standing, show, '')}</Text>
          <Text style={[s.col, behind(r) ? s.bad : null]}>{pair(r.survival_pct, r.expected_survival_pct, show, '%')}</Text>
        </View>
      ))}
    </Card>
  );
}

function Head({ first, cols, show }: { first: string; cols: string[]; show: Show }) {
  const tail = show === 'Actual vs expected' ? ' (act / exp)' : show === 'Gap' ? ' (gap)' : show === 'Expected' ? ' (exp)' : '';
  return (
    <View style={s.head}>
      <Text style={[s.name, s.headText]}>{first}</Text>
      {cols.map((c) => (
        <Text key={c} style={[s.col, s.headText]}>
          {c}
          {tail}
        </Text>
      ))}
    </View>
  );
}

function Kpi({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <View style={s.kpi}>
      <Text style={[s.kpiValue, bad ? s.bad : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={s.kpiLabel}>{label}</Text>
    </View>
  );
}

const num = (n: number | null | undefined) => Math.round(n || 0).toLocaleString();

const one = (n: number | null | undefined, unit: string) => {
  if (n === null || n === undefined) return '—';
  return unit ? `${Math.round(n * 10) / 10}${unit}` : num(n);
};

/** One figure as the Show filter asks: actual, expected, both, or the gap. */
function pair(actual: number | null | undefined, expected: number | null | undefined, show: Show, unit: string): string {
  if (show === 'Actual') return one(actual, unit);
  if (show === 'Expected') return one(expected, unit);
  if (show === 'Gap') {
    if (actual == null || expected == null) return '—';
    const g = actual - expected;
    return `${g > 0 ? '+' : ''}${one(g, unit)}`;
  }
  return expected == null || expected === 0 ? one(actual, unit) : `${one(actual, unit)} / ${one(expected, unit)}`;
}

const s = StyleSheet.create({
  filterHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filterTitle: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  clear: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.primary, marginRight: spacing.sm },
  activeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  activeChip: { backgroundColor: colors.surfaceAlt, borderRadius: borderRadius.full, paddingHorizontal: 10, paddingVertical: 4, maxWidth: '100%' },
  activeText: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  kpi: {
    width: '31.5%',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  kpiValue: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: colors.text },
  kpiLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary },
  head: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xs },
  headText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: colors.textSecondary },
  name: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowText: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  rowSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  col: { width: 96, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  bad: { color: colors.error, fontFamily: fontFamily.semiBold, fontSize: fontSize.xs },
  none: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.textMuted, paddingVertical: spacing.sm },
  note: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted, marginBottom: spacing.lg },
});
