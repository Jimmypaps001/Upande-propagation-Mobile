import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useGoBack } from '@/src/hooks/useGoBack';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { api } from '@/src/services/api';
import { getDoc } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

type Row = Record<string, any>;

interface Actuals {
  installed: number;
  totals?: {
    arrived: number; put_in: number; died: number; standing: number; to_farm: number;
    planned_in: number; planned_out: number;
  };
  batches?: Row[];
}

const ACTUALS = '/api/method/upande_summer_flowers.summer_flowers.propagation_actuals.app_actuals';
const SHOW = 12;

const n = (v: unknown) => (Number(v) ? Math.round(Number(v)).toLocaleString() : '—');

function tone(state?: string): 'neutral' | 'success' | 'warn' | 'danger' {
  if (!state) return 'neutral';
  if (['Arrived', 'Delivered', 'Over'].includes(state)) return 'success';
  if (['Short', 'Part', 'Late'].includes(state)) return 'warn';
  if (['Missed', 'Overdue'].includes(state)) return 'danger';
  return 'neutral';
}

/** One propagation plan: what arrives, what goes to the farm, and what actually happened. */
export default function PlanDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const goBack = useGoBack();
  const [doc, setDoc] = useState<Row | null>(null);
  const [act, setAct] = useState<Actuals | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allIn, setAllIn] = useState(false);
  const [allOut, setAllOut] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([
        getDoc<Row>('Summer Flower Propagation Plan', String(name)),
        api<{ message?: Actuals }>({ method: 'GET', url: ACTUALS, params: { plan: name } })
          .then((r) => r.message ?? null)
          .catch(() => null),
      ])
        .then(([d, a]) => {
          setError(null);
          setDoc(d);
          setAct(a);
        })
        .catch((e) => setError(userMessage(e, 'Could not load the plan.'))),
    [name],
  );

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const intake: Row[] = doc?.intake ?? [];
  const weeks: Row[] = doc?.weeks ?? [];
  const t = act?.totals;

  return (
    <Screen title={String(name)} leftIcon="arrow-back" onPressLeft={goBack} loading={!doc && !error} error={error} onRetry={load}>
      {doc ? (
        <>
          <Card title={doc.variety}>
            <Line label="Propagation unit" value={doc.propagation_unit || '—'} />
            <Line label="Farm" value={doc.farm || '—'} />
            <Line label="Season" value={String(doc.season || doc.season_start_year || '—')} />
            <Line label="Status" value={doc.status || '—'} />
          </Card>

          {t ? (
            <Card title="So far">
              <View style={s.tiles}>
                <Tile label="Arrived" value={t.arrived} sub={`of ${n(t.planned_in)}`} />
                <Tile label="On the bench" value={t.put_in} />
                <Tile label="Died" value={t.died} />
                <Tile label="Standing" value={t.standing} />
                <Tile label="To the farm" value={t.to_farm} sub={`of ${n(t.planned_out)}`} />
              </View>
            </Card>
          ) : null}

          <Card title={`Incoming deliveries (${intake.length})`} collapsible defaultOpen>
            <Head cols={['Week', 'From', 'Planned', 'Arrived', '']} />
            {(allIn ? intake : intake.slice(0, SHOW)).map((r, i) => (
              <View key={i} style={s.tr}>
                <Text style={[s.td, s.wk]}>{r.week_iso || ''}</Text>
                <Text style={[s.td, s.wide]} numberOfLines={1}>{r.source || r.form || ''}</Text>
                <Text style={[s.td, s.num]}>{n(r.units)}</Text>
                <Text style={[s.td, s.num]}>{r.actual_units ? n(r.actual_units) : ''}</Text>
                <View style={s.state}>{r.state ? <Pill value={r.state} tone={tone(r.state)} /> : null}</View>
              </View>
            ))}
            <More count={intake.length} open={allIn} onPress={() => setAllIn(true)} />
          </Card>

          <Card title={`To the farm (${weeks.length})`} collapsible defaultOpen>
            <Head cols={['Planting', 'Deliver', 'Planned', 'Delivered', '']} />
            {(allOut ? weeks : weeks.slice(0, SHOW)).map((r, i) => (
              <View key={i} style={s.tr}>
                <Text style={[s.td, s.wk]}>{r.plant_week || ''}</Text>
                <Text style={[s.td, s.wide]}>{r.deliver_on || ''}</Text>
                <Text style={[s.td, s.num]}>{n(r.plants_to_stick)}</Text>
                <Text style={[s.td, s.num]}>{r.actual_plants ? n(r.actual_plants) : ''}</Text>
                <View style={s.state}>{r.state ? <Pill value={r.state} tone={tone(r.state)} /> : null}</View>
              </View>
            ))}
            <More count={weeks.length} open={allOut} onPress={() => setAllOut(true)} />
          </Card>

          {act?.batches?.length ? (
            <Card title={`Batches (${act.batches.length})`}>
              <Head cols={['Batch', 'Stage', 'Put in', 'Died', 'To farm']} />
              {act.batches.map((b) => (
                <Pressable
                  key={b.name}
                  style={s.tr}
                  onPress={() => router.push({ pathname: '/batch/[name]', params: { name: b.name } })}
                >
                  <Text style={[s.td, s.wk, s.link]}>{b.name}</Text>
                  <Text style={[s.td, s.wide]} numberOfLines={1}>{b.current_stage || ''}</Text>
                  <Text style={[s.td, s.num]}>{n(b.total_cuttings_actual || b.total_cuttings_received)}</Text>
                  <Text style={[s.td, s.num]}>{n(b.total_mortality)}</Text>
                  <Text style={[s.td, s.num]}>{n(b.total_dispatched)}</Text>
                </Pressable>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <View style={s.tile}>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={s.tileValue}>{Number(value || 0).toLocaleString()}</Text>
      {sub ? <Text style={s.tileLabel}>{sub}</Text> : null}
    </View>
  );
}

function Head({ cols }: { cols: string[] }) {
  const style = [s.wk, s.wide, s.num, s.num, s.state];
  return (
    <View style={[s.tr, s.th]}>
      {cols.map((c, i) => (
        <Text key={i} style={[s.td, s.thText, style[i]]}>{c}</Text>
      ))}
    </View>
  );
}

function More({ count, open, onPress }: { count: number; open: boolean; onPress: () => void }) {
  if (open || count <= SHOW) return null;
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={s.more}>Show all {count}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 3 },
  label: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  value: { flex: 1, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { minWidth: '28%' },
  tileLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  tileValue: { fontFamily: fontFamily.semiBold, fontSize: fontSize.lg, color: colors.text },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  th: { borderBottomColor: colors.text },
  td: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  thText: { fontFamily: fontFamily.medium, fontSize: fontSize.xs },
  wk: { width: 78 },
  wide: { flex: 1 },
  num: { width: 58, textAlign: 'right' },
  state: { width: 74, alignItems: 'flex-end' },
  link: { textDecorationLine: 'underline' },
  more: { marginTop: spacing.sm, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, textDecorationLine: 'underline' },
});
