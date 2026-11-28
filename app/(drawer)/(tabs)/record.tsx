import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/components/Screen';
import { PickerField } from '@/src/components/PickerField';
import { fieldOptions, propagationPlans, type PlanRow } from '@/src/services/model-api';
import { useUnitStore } from '@/src/stores/unitStore';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';



/**
 * The four things this unit can report, given room to say what each one is.
 * Home keeps the same four as quick tiles; this is the deliberate way in.
 */
export default function Record() {
  const router = useRouter();
  const openMenu = useOpenMenu();
  const plan = useUnitStore((s) => s.plan);
  const setPlan = useUnitStore((s) => s.setPlan);
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // The plan each entry is recorded against: the last one used, else the newest.
  useEffect(() => {
    fieldOptions('Summer Flower Propagation Actual', 'event').then(setEvents).catch(() => setEvents([]));
    propagationPlans()
      .then((rows) => {
        setError(null);
        setPlans(rows);
        const keep = plan && rows.some((r) => r.name === plan) ? plan : rows[0]?.name ?? null;
        if (keep !== plan) setPlan(keep);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the plans.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen title="Record" leftIcon="menu" onPressLeft={openMenu} loading={plans === null && !error}>
      {error ? <Text style={s.error}>{error}</Text> : null}
      {plans && plans.length === 0 ? (
        <Text style={s.none}>No propagation plans yet.</Text>
      ) : plans ? (
        <PickerField
          label="Propagation plan"
          value={plan}
          placeholder="Select plan"
          load={async () =>
            plans.map((p) => ({ value: p.name, label: p.name, hint: [p.variety, p.farm, p.season].filter(Boolean).join(' · ') }))
          }
          onChange={(v) => setPlan(v)}
        />
      ) : null}

      <View style={s.list}>
        {events.map((ev) => (
          <TouchableOpacity
            key={ev}
            style={s.row}
            activeOpacity={0.7}
            disabled={!plan}
            onPress={() => router.push({ pathname: '/record/[event]', params: { event: ev } })}
          >
            <View style={s.rowBody}>
              <Text style={[s.rowTitle, !plan ? { color: colors.placeholder } : null]}>{ev}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={plan ? colors.text : colors.placeholder} />
          </TouchableOpacity>
        ))}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  error: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.error, marginBottom: spacing.md },
  none: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.md },
  intro: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 19,
  },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.lg,
  },
  contextText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    maxWidth: 240,
  },
  list: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  rowBlurb: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary },
  rowCounts: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
});
