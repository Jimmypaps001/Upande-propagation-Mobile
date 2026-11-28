import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { protocol, whatToOrder, type ProtocolDetail, type WhatToOrder } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * One propagation protocol: its stages with weeks and losses, what it expects,
 * and what to order for any number of plants.
 */
export default function PropagationProtocol() {
  const router = useRouter();
  const { name } = useLocalSearchParams<{ name: string }>();
  const [doc, setDoc] = useState<ProtocolDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plants, setPlants] = useState('1000');
  const [order, setOrder] = useState<WhatToOrder | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          // The protocol and what to order for a thousand plants, in one go.
          const [d, o] = await Promise.all([
            protocol(String(name)),
            whatToOrder(String(name), 1000).catch(() => null),
          ]);
          setDoc(d);
          setOrder(o);
        } catch (e) {
          setError(userMessage(e, 'Could not load the protocol.'));
        }
      })(),
    [name],
  );

  const work = useCallback(async () => {
    const n = parseInt(plants.replace(/[^0-9]/g, ''), 10);
    if (!n) return;
    setBusy(true);
    try {
      setOrder(await whatToOrder(String(name), n));
    } catch (e) {
      setError(userMessage(e, 'Could not work out what to order.'));
    } finally {
      setBusy(false);
    }
  }, [name, plants]);

  useEffect(() => {
    load();
  }, [load]);

  const fmt = (v: number) => (Number.isInteger(v) ? v.toLocaleString() : v.toLocaleString(undefined, { maximumFractionDigits: 3 }));

  return (
    <Screen
      title={doc?.variety_name || doc?.variety || String(name)}
      leftIcon="arrow-back"
      onPressLeft={() => router.back()}
      loading={doc === null && !error}
      error={error}
      onRetry={load}
    >
      {doc ? (
        <>
          <Text style={s.sub}>{[doc.crop_type, doc.route, doc.farm].filter(Boolean).join(' · ')}</Text>
          <View style={s.pills}>
            <Pill value={doc.status || 'Draft'} tone={doc.status === 'Active' ? 'success' : 'neutral'} />
            {doc.total_weeks ? <Pill label="To farm" value={`${doc.total_weeks} wk`} /> : null}
            {doc.survival_pct ? <Pill label="Survive" value={`${Math.round(doc.survival_pct)}%`} /> : null}
            {doc.eyes_per_stem ? <Pill label="Eyes/stem" value={String(doc.eyes_per_stem)} /> : null}
          </View>

          <Card title="Stages">
            {doc.stages.map((st) => (
              <View key={st.stage} style={s.stage}>
                <Text style={s.stageName}>{st.stage}</Text>
                <Text style={s.stageFig}>{st.weeks} wk</Text>
                <Text style={s.stageFig}>{st.loss_pct ? `${st.loss_pct}%` : '—'}</Text>
                <Text style={s.stageBy} numberOfLines={1}>
                  {st.counted_by || ''}
                  {st.can_dispatch ? ' · to farm' : ''}
                </Text>
              </View>
            ))}
          </Card>

          {doc.rootstock_variety || doc.rooting_hormone || doc.rooting_medium ? (
            <Card title="Inputs">
              {doc.rootstock_variety ? <Text style={s.line}>Rootstock: {doc.rootstock_variety}</Text> : null}
              {doc.rooting_hormone ? (
                <Text style={s.line}>
                  Rooting hormone: {doc.rooting_hormone}
                  {doc.hormone_concentration ? ` (${doc.hormone_concentration})` : ''}
                </Text>
              ) : null}
              {doc.rooting_medium ? <Text style={s.line}>Medium: {doc.rooting_medium}</Text> : null}
            </Card>
          ) : null}

          <Card title="What to order">
            <LabeledInput label="Plants wanted" value={plants} onChangeText={setPlants} keyboardType="number-pad" />
            <Button label="Work it out" onPress={work} loading={busy} variant="outline" />
            {order ? (
              <View style={{ marginTop: spacing.md }}>
                <View style={s.orderRow}>
                  <Text style={s.orderName}>Plants to put in</Text>
                  <Text style={s.orderQty}>{fmt(order.put_in)}</Text>
                </View>
                {order.stems ? (
                  <View style={s.orderRow}>
                    <Text style={s.orderName}>Stems</Text>
                    <Text style={s.orderQty}>{fmt(order.stems)}</Text>
                  </View>
                ) : null}
                {order.inputs.map((i) => (
                  <View key={i.item_code} style={s.orderRow}>
                    <Text style={s.orderName} numberOfLines={1}>
                      {i.item_name || i.item_code}
                    </Text>
                    <Text style={s.orderQty}>
                      {fmt(i.qty)} {i.uom || ''}
                    </Text>
                  </View>
                ))}
                {!order.bom ? <Text style={s.note}>No inputs set on this protocol.</Text> : null}
              </View>
            ) : null}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  sub: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.textSecondary },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.md },
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stageName: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  stageFig: { width: 48, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  stageBy: { width: 120, fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  line: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.xs },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  orderName: { flex: 1, fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  orderQty: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  note: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted, marginTop: spacing.sm },
});
