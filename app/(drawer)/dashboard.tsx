import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { performance, type UnitPerformance } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

const PERIODS = [3, 6, 12];

/**
 * How the unit's batches actually go against their protocols: what went in
 * and is still standing, the batches running over in their current stage,
 * days and losses per stage, and survival per variety.
 */
export default function Dashboard() {
  const openMenu = useOpenMenu();
  const router = useRouter();
  const [months, setMonths] = useState(6);
  const [data, setData] = useState<UnitPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          setData(await performance(months));
        } catch (e) {
          setError(userMessage(e, 'Could not load the dashboard.'));
        }
      })(),
    [months],
  );

  useEffect(() => {
    load();
  }, [load]);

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
      <View style={s.segment}>
        {PERIODS.map((m) => (
          <TouchableOpacity key={m} style={[s.segBtn, months === m && s.segOn]} onPress={() => setMonths(m)} activeOpacity={0.8}>
            <Text style={[s.segText, months === m && s.segTextOn]}>{m} months</Text>
          </TouchableOpacity>
        ))}
      </View>

      {data ? (
        <>
          <View style={s.kpis}>
            <Kpi label="Batches" value={num(data.batches)} />
            <Kpi label="Put in" value={num(data.put_in)} />
            <Kpi label="Standing" value={num(data.standing)} />
            <Kpi label="Died" value={num(data.died)} bad={data.died > 0} />
            <Kpi label="Survival" value={data.survival_pct != null ? `${data.survival_pct}%` : '—'} />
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
                      {l.batch} · {l.stage}
                    </Text>
                  </View>
                  <Text style={s.bad}>+{l.days_over} days</Text>
                </TouchableOpacity>
              ))}
            </Card>
          ) : null}

          <Card title="Per stage: actual against the protocol">
            <View style={s.head}>
              <Text style={[s.name, s.headText]}>Stage</Text>
              <Text style={[s.col, s.headText]}>Days</Text>
              <Text style={[s.col, s.headText]}>Lost</Text>
            </View>
            {data.stages.map((r) => (
              <View key={r.stage} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowText} numberOfLines={1}>
                    {r.stage}
                  </Text>
                  <Text style={s.rowSub}>{r.batches} batches</Text>
                </View>
                <Text style={[s.col, r.avg_days != null && r.expected_days && r.avg_days > r.expected_days ? s.bad : null]}>
                  {r.avg_days ?? '—'}
                  {r.expected_days ? ` / ${r.expected_days}` : ''}
                </Text>
                <Text style={[s.col, r.loss_pct > r.expected_loss_pct ? s.bad : null]}>
                  {r.loss_pct}%{r.expected_loss_pct ? ` / ${r.expected_loss_pct}%` : ''}
                </Text>
              </View>
            ))}
          </Card>

          <Card title="Per variety: survival against the protocol">
            {data.varieties.map((v) => (
              <View key={v.variety} style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowText} numberOfLines={1}>
                    {v.variety}
                  </Text>
                  <Text style={s.rowSub}>
                    {v.batches} batches · {num(v.standing)} of {num(v.put_in)} standing
                  </Text>
                </View>
                <Text
                  style={[
                    s.col,
                    v.survival_pct != null && v.expected_survival_pct != null && v.survival_pct < v.expected_survival_pct ? s.bad : null,
                  ]}
                >
                  {v.survival_pct ?? '—'}%{v.expected_survival_pct != null ? ` / ${v.expected_survival_pct}%` : ''}
                </Text>
              </View>
            ))}
          </Card>
          <Text style={s.note}>Actual / protocol. Red is worse than the protocol. Batches started since {data.since}.</Text>
        </>
      ) : null}
    </Screen>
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

const s = StyleSheet.create({
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: borderRadius.full, padding: 3, marginBottom: spacing.md },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: borderRadius.full, alignItems: 'center' },
  segOn: { backgroundColor: colors.surface },
  segText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.textSecondary },
  segTextOn: { color: colors.text, fontFamily: fontFamily.semiBold },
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
  col: { width: 92, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  bad: { color: colors.error, fontFamily: fontFamily.semiBold, fontSize: fontSize.xs },
  note: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted, marginBottom: spacing.lg },
});
