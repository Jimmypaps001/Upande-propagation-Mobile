import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { motherStock } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

type Block = {
  name: string;
  variety: string | null;
  status: string | null;
  health_status: string | null;
  location: string | null;
  plant_count: number | null;
  planted_date: string | null;
  total_cuttings_taken: number | null;
  last_cutting_date: string | null;
};
type Harvest = {
  name: string;
  mother_block: string | null;
  item_name: string | null;
  number_of_stems: number | null;
  harvest_datetime: string | null;
  propagation_batch: string | null;
};

/** Mother blocks and the budwood cut off them, as the server keeps them. */
export default function Motherstock() {
  const openMenu = useOpenMenu();
  const [data, setData] = useState<{ blocks?: Block[]; harvests?: Harvest[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      motherStock()
        .then((d) => {
          setError(null);
          setData(d as { blocks?: Block[]; harvests?: Harvest[] });
        })
        .catch((e) => setError(userMessage(e, 'Could not load the mother stock.'))),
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

  const blocks = data?.blocks ?? [];
  const harvests = data?.harvests ?? [];

  return (
    <Screen
      title="Motherstock"
      leftIcon="menu"
      onPressLeft={openMenu}
      loading={data === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {data && blocks.length === 0 ? <Text style={s.none}>No mother blocks yet.</Text> : null}
      {blocks.length ? (
        <Card title={`Mother blocks (${blocks.length})`}>
          {blocks.map((b) => (
            <View key={b.name} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.title} numberOfLines={1}>
                  {b.variety ?? b.name}
                </Text>
                <Text style={s.sub} numberOfLines={1}>
                  {[b.name, b.location, b.plant_count ? `${b.plant_count.toLocaleString()} plants` : null]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <Text style={s.sub}>
                  {(b.total_cuttings_taken ?? 0).toLocaleString()} cut
                  {b.last_cutting_date ? ` · last ${b.last_cutting_date}` : ''}
                </Text>
              </View>
              {b.status ? <Pill value={b.status} /> : null}
            </View>
          ))}
        </Card>
      ) : null}
      {harvests.length ? (
        <Card title={`Budwood taken (${harvests.length})`}>
          {harvests.slice(0, 30).map((h) => (
            <View key={h.name} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.title} numberOfLines={1}>
                  {h.item_name ?? h.mother_block}
                </Text>
                <Text style={s.sub} numberOfLines={1}>
                  {[h.mother_block, (h.harvest_datetime ?? '').slice(0, 10), h.propagation_batch].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <Text style={s.num}>{(h.number_of_stems ?? 0).toLocaleString()}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  none: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, textAlign: 'center', padding: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.fieldBorder,
  },
  title: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  sub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  num: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.text },
});
