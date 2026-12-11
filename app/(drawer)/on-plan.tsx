import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { onPlan, type IncomingItem, type OpenRequest, type PlanArrival, type PlanFarmWeek, type PlanStatus } from '@/src/services/model-api';
import { PlanBadge as Badge, sayVerdict as say } from '@/src/components/PlanBadge';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * Are we on plan? Answered from what has arrived, before anything has grown.
 *
 * Each delivery that comes in is worth a known number of plants at the farm
 * (the plan's own rate, its losses already in it), so the unit sees whether a
 * farm week will be met the day the material arrives -- not at dispatch.
 */
/** This ISO week as the server writes it, e.g. 2026-W50. */
function thisWeek(): string {
  const d = new Date();
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const wk = Math.ceil(((t.getTime() - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
  return `${y}-W${String(wk).padStart(2, '0')}`;
}

/** The first delivery still to come in, else the last one if all are past. */
function nextArrival(rows: PlanArrival[]): { row: PlanArrival; late: boolean } | null {
  const now = thisWeek();
  const open = rows.filter((r) => r.week && r.arrived < r.ordered).sort((a, b) => String(a.week).localeCompare(String(b.week)));
  if (!open.length) return null;
  const ahead = open.find((r) => String(r.week) >= now);
  return ahead ? { row: ahead, late: false } : { row: open[0], late: true };
}

function nextFarmWeek(rows: PlanFarmWeek[]): { row: PlanFarmWeek; late: boolean } | null {
  const now = thisWeek();
  const open = rows.filter((r) => r.delivered < r.promised).sort((a, b) => a.week.localeCompare(b.week));
  if (!open.length) return null;
  const ahead = open.find((r) => r.week >= now);
  return ahead ? { row: ahead, late: false } : { row: open[0], late: true };
}

/** When the next order lands at the unit and when the next plants go to the farm, on the card itself. */
function Next({ p }: { p: PlanStatus }) {
  if (!p.arrivals.length && !p.farm_weeks.length) {
    return <Text style={[s.nextLine, s.warn]}>No deliveries planned yet. Regenerate the plan to work them out.</Text>;
  }
  const a = nextArrival(p.arrivals);
  const f = nextFarmWeek(p.farm_weeks);
  const arrivedAll = p.arrivals.length > 0 && !a;
  return (
    <View style={s.next}>
      <Text style={s.nextLine}>
        <Text style={s.nextLabel}>Next arrival: </Text>
        {a
          ? `${a.row.week} · ${num(a.row.ordered - a.row.arrived)} ${a.row.form || ''}${a.row.source ? ` from ${a.row.source}` : ''}`
          : arrivedAll
            ? 'all arrived'
            : 'none planned'}
        {a?.late ? <Text style={s.warn}> · overdue</Text> : null}
      </Text>
      <Text style={s.nextLine}>
        <Text style={s.nextLabel}>Next to the farm: </Text>
        {f ? `${f.row.week} · ${num(f.row.promised - f.row.delivered)} plants` : p.farm_weeks.length ? 'all delivered' : 'none planned'}
        {f?.late ? <Text style={s.warn}> · overdue</Text> : null}
      </Text>
    </View>
  );
}

export default function OnPlan() {
  const openMenu = useOpenMenu();
  const [plans, setPlans] = useState<PlanStatus[] | null>(null);
  const [requests, setRequests] = useState<OpenRequest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<IncomingItem[]>([]);
  const [source, setSource] = useState('Both');
  const [view, setView] = useState<'incoming' | 'plan'>('incoming');

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          const r = await onPlan();
          setPlans(r.plans);
          setRequests(r.requests);
          setIncoming(r.incoming ?? []);
          setSource(r.source || 'Both');
        } catch (e) {
          setError(userMessage(e, 'Could not load the plans.'));
        }
      })(),
    [],
  );

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Screen
      title="Plans"
      leftIcon="menu"
      onPressLeft={openMenu}
      loading={plans === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await load();
        setRefreshing(false);
      }}
    >
      <View style={s.segment}>
        {(['incoming', 'plan'] as const).map((k) => (
          <TouchableOpacity key={k} style={[s.segBtn, view === k && s.segOn]} onPress={() => setView(k)} activeOpacity={0.8}>
            <Text style={[s.segText, view === k && s.segTextOn]}>{k === 'incoming' ? 'Coming in' : 'On plan?'}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={s.source}>
        Plans from {source === 'Both' ? 'production planning and seedling requests' : source.toLowerCase()}
      </Text>

      {view === 'incoming' ? (
        incoming.length === 0 ? (
          <Text style={s.none}>Nothing coming in.</Text>
        ) : (
          incoming.map((i, n) => (
            <View key={`${i.kind}-${i.plan ?? i.request}-${i.date}-${n}`} style={s.inRow}>
              <View style={s.inDate}>
                <Text style={[s.inWeek, i.late && { color: colors.error }]}>{i.week || '—'}</Text>
                <Text style={s.rowSub}>{i.date || ''}</Text>
              </View>
              <View style={{ flex: 1 }}>
                {i.kind === 'Delivery' ? (
                  <>
                    <Text style={s.rowText} numberOfLines={1}>
                      {i.variety} · {num(i.units)} {i.form === 'Roots' ? 'roots' : 'TC'}
                    </Text>
                    <Text style={s.rowSub} numberOfLines={2}>
                      {[i.source, i.farm, i.to_farm_week ? `to the farm ${i.to_farm_week}` : null].filter(Boolean).join(' · ')}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={s.rowText} numberOfLines={1}>
                      {i.farm || i.request} · {num(i.plants)} plants
                    </Text>
                    <Text style={s.rowSub} numberOfLines={2}>
                      {(i.varieties ?? []).map((v) => `${v.variety} ${num(v.qty)}`).join(' · ')}
                    </Text>
                  </>
                )}
              </View>
              <Pill value={i.late ? 'Late' : i.kind === 'Delivery' ? 'Delivery' : 'Request'} tone={i.late ? 'danger' : 'neutral'} />
            </View>
          ))
        )
      ) : null}

      {view === 'plan' && plans && plans.length === 0 && requests.length === 0 ? (
        <Text style={s.none}>No plans or open requests for this unit.</Text>
      ) : null}

      {(view === 'plan' ? plans ?? [] : []).map((p) => {
        const expanded = open === p.plan;
        return (
          <Card key={p.plan}>
            <TouchableOpacity onPress={() => setOpen(expanded ? null : p.plan)} activeOpacity={0.7}>
              <View style={s.head}>
                <View style={{ flex: 1 }}>
                  <Text style={s.title} numberOfLines={1}>
                    {p.variety || p.plan}
                  </Text>
                  <Text style={s.sub} numberOfLines={1}>
                    {[p.farm, p.season].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Badge v={p.verdict} />
              </View>
              <View style={s.figures}>
                <Figure label="Ordered" value={p.totals.ordered} />
                <Figure label="Arrived" value={p.totals.arrived} />
                <Figure label="Promised" value={p.totals.promised} />
                <Figure label="Will reach farm" value={p.totals.projected} />
              </View>
              <Next p={p} />
              <Text style={s.note}>
                Season: {say(p.season_verdict)}
                {p.totals.lost ? ` · ${num(p.totals.lost)} lost so far` : ''}
                {p.totals.survival_so_far_pct ? ` · ${Math.round(p.totals.survival_so_far_pct)}% surviving` : ''}
              </Text>
              <View style={s.actions}>
                <Text style={s.hint}>{expanded ? 'Tap to close' : 'Tap for every week'}</Text>
                <TouchableOpacity
                  onPress={() => router.push({ pathname: '/plan/[name]', params: { name: p.plan } })}
                  activeOpacity={0.7}
                >
                  <Text style={s.link}>Open plan ›</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>

            {expanded ? (
              <>
                <Text style={s.section}>Arriving at the unit</Text>
                {p.arrivals.map((a, i) => (
                  <View key={`${a.week}-${i}`} style={s.row}>
                    <Text style={s.week}>{a.week}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowText}>
                        {a.form} · {num(a.arrived)} of {num(a.ordered)} arrived
                      </Text>
                      <Text style={s.rowSub}>
                        {num(a.projected_plants)} of {num(a.planned_plants)} plants to the farm {a.to_farm_week ? `in ${a.to_farm_week}` : ''}
                        {a.days_late ? ` · ${a.days_late} days late` : ''}
                      </Text>
                    </View>
                    <Text style={s.state}>{a.state || ''}</Text>
                  </View>
                ))}
                <Text style={s.section}>Going to the farm</Text>
                {p.farm_weeks.map((w) => (
                  <View key={w.week} style={s.row}>
                    <Text style={s.week}>{w.week}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.rowText}>
                        {num(w.projected)} expected of {num(w.promised)} promised
                      </Text>
                      {w.delivered ? <Text style={s.rowSub}>{num(w.delivered)} delivered</Text> : null}
                    </View>
                    <Badge v={w} small />
                  </View>
                ))}
              </>
            ) : null}
          </Card>
        );
      })}

      {view === 'plan' && requests.length ? (
        <Card title={`Seedling requests (${requests.length})`}>
          {requests.map((r) => (
            <View key={r.name} style={s.row}>
              <Text style={s.week}>{r.required_by_date || '—'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.rowText}>{r.farm || r.name}</Text>
                <Text style={s.rowSub}>
                  {num(r.total_qty_dispatched)} of {num(r.total_qty_requested)} sent · {num(r.outstanding)} to go
                </Text>
              </View>
              {r.overdue ? <Pill value="Overdue" tone="danger" /> : null}
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View style={s.figure}>
      <Text style={s.figureValue}>{num(value)}</Text>
      <Text style={s.figureLabel}>{label}</Text>
    </View>
  );
}

const num = (n: number | null | undefined) => Math.round(n || 0).toLocaleString();

const s = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: borderRadius.full, padding: 3, marginBottom: spacing.sm },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: borderRadius.full, alignItems: 'center' },
  segOn: { backgroundColor: colors.surface },
  segText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.textSecondary },
  segTextOn: { color: colors.text, fontFamily: fontFamily.semiBold },
  source: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted, marginBottom: spacing.md },
  inRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  inDate: { width: 76 },
  inWeek: { fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: colors.text },
  none: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.textMuted, marginTop: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  sub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary },
  figures: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  figure: { minWidth: 70 },
  figureValue: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.text },
  figureLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary },
  note: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.sm },
  next: { marginTop: spacing.sm, gap: 2 },
  nextLine: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  nextLabel: { fontFamily: fontFamily.semiBold },
  warn: { color: colors.danger },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  hint: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  link: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.primary },
  section: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text, marginTop: spacing.md, marginBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  week: { width: 76, fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  rowText: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  rowSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  state: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.textSecondary },
});
