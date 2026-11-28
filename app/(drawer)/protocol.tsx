import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { protocol as getProtocol, protocols as listProtocols, type ProtocolDoc, type ProtocolRow } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/** The propagation protocols: one per variety on its route, each stage with its weeks and loss. */
export default function Protocols() {
  const openMenu = useOpenMenu();
  const [rows, setRows] = useState<ProtocolRow[] | null>(null);
  const [open, setOpen] = useState<ProtocolDoc | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      listProtocols()
        .then((r) => {
          setError(null);
          setRows(r);
        })
        .catch((e) => setError(userMessage(e, 'Could not load the protocols.'))),
    [],
  );

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const show = (name: string) =>
    getProtocol(name)
      .then(setOpen)
      .catch((e) => setError(userMessage(e, 'Could not load the protocol.')));

  if (open) {
    return (
      <Screen title={open.variety_name || open.variety || open.name} leftIcon="arrow-back" onPressLeft={() => setOpen(null)}>
        <Card title="Protocol">
          {[
            ['Route', open.route],
            ['Crop type', open.crop_type],
            ['Farm', open.farm],
            ['Status', open.status],
            ['Effective from', open.effective_from],
            ['Arrives as', open.arrives_as],
            ['Total weeks', open.total_weeks],
            ['Survival', open.survival_pct != null ? `${open.survival_pct}%` : null],
          ]
            .filter(([, v]) => v != null && v !== '')
            .map(([k, v]) => (
              <View key={String(k)} style={s.kv}>
                <Text style={s.k}>{k}</Text>
                <Text style={s.v}>{String(v)}</Text>
              </View>
            ))}
        </Card>
        <Card title={`Stages (${open.stages.length})`}>
          {open.stages.map((st, i) => (
            <View key={`${st.stage}-${i}`} style={s.stage}>
              <Text style={s.stageName}>{st.stage}</Text>
              <Text style={s.stageMeta}>
                {[
                  `${st.weeks} wk`,
                  st.loss_pct ? `${st.loss_pct}% loss` : null,
                  st.counted_by,
                  st.can_dispatch ? 'can dispatch' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          ))}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Protocols" leftIcon="menu" onPressLeft={openMenu} loading={rows === null && !error} error={error} onRetry={load}>
      {rows && rows.length === 0 ? <Text style={s.none}>No protocols yet.</Text> : null}
      {(rows ?? []).map((p) => (
        <TouchableOpacity key={p.name} style={s.row} activeOpacity={0.7} onPress={() => show(p.name)}>
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {p.variety_name || p.variety || p.name}
            </Text>
            <Text style={s.sub} numberOfLines={1}>
              {[p.crop_type, p.route, p.farm, p.total_weeks ? `${p.total_weeks} wk` : null].filter(Boolean).join(' · ')}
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
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, gap: spacing.md },
  k: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  v: { flex: 1, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  stage: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.fieldBorder },
  stageName: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  stageMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
});
