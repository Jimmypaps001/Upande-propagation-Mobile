import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Pill } from '@/src/components/Pill';
import { motherStock } from '@/src/services/model-api';
import { motherstockBatches, type Motherstock as Stock } from '@/src/services/operations-api';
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

/**
 * Tissue culture kept as motherstock -- trays, pots, then cutting against what
 * the protocol expects this week -- and the rose mother blocks and their budwood.
 */
export default function Motherstock() {
  const openMenu = useOpenMenu();
  const router = useRouter();
  const [data, setData] = useState<{ blocks?: Block[]; harvests?: Harvest[] } | null>(null);
  const [stock, setStock] = useState<Stock[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([motherStock(), motherstockBatches().catch(() => [] as Stock[])])
        .then(([d, batches]) => {
          setError(null);
          setData(d as { blocks?: Block[]; harvests?: Harvest[] });
          setStock(batches);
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
      {data && blocks.length === 0 && stock.length === 0 ? (
        <Text style={s.none}>No motherstock yet. Tissue culture becomes motherstock once it is lifted into pots.</Text>
      ) : null}
      {stock.length ? (
        <Card title={`Tissue culture motherstock (${stock.length})`}>
          {stock.map((m) => {
            const w = m.this_week;
            return (
              <TouchableOpacity
                key={m.batch}
                style={s.row}
                onPress={() => router.push({ pathname: '/batch/[name]', params: { name: m.batch } })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.title} numberOfLines={1}>
                    {m.variety_name ?? m.variety} · {m.batch}
                  </Text>
                  <Text style={s.sub} numberOfLines={1}>
                    {m.in_trays ? `${m.in_trays.toLocaleString()} in trays · ` : ''}
                    {m.mother_plants.toLocaleString()} plants in {m.pots.toLocaleString()} pots
                  </Text>
                  <Text style={[s.sub, w && w.cut < w.expected ? s.behind : null]} numberOfLines={1}>
                    {w
                      ? `This week ${w.cut.toLocaleString()} cut of ${w.expected.toLocaleString()} expected`
                      : m.first_cut_due
                        ? `First cut due ${m.first_cut_due}`
                        : 'Waiting to be lifted into pots'}
                  </Text>
                </View>
                <Pill value={m.state} />
              </TouchableOpacity>
            );
          })}
        </Card>
      ) : null}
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
  behind: { color: colors.error },
});
