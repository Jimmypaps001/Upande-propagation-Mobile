import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useGoBack } from '@/src/hooks/useGoBack';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { getDoc } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

type Row = Record<string, unknown>;

/** One propagation plan, as the server holds it: its figures and its weeks. */
export default function PlanDetail() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const goBack = useGoBack();
  const [doc, setDoc] = useState<Row | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      getDoc<Row>('Summer Flower Propagation Plan', String(name))
        .then((d) => {
          setError(null);
          setDoc(d);
        })
        .catch((e) => setError(userMessage(e, 'Could not load the plan.'))),
    [name],
  );

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  // The plan's own scalar figures, as the doctype names them; tables are listed apart.
  const figures = doc
    ? Object.entries(doc).filter(
        ([k, v]) =>
          !k.startsWith('_') &&
          !['name', 'owner', 'creation', 'modified', 'modified_by', 'docstatus', 'idx', 'doctype'].includes(k) &&
          (typeof v === 'number' || (typeof v === 'string' && v !== '')),
      )
    : [];
  const weeks = (doc?.weeks as Row[] | undefined) ?? [];

  return (
    <Screen title={String(name)} leftIcon="arrow-back" onPressLeft={goBack} loading={!doc && !error} error={error} onRetry={load}>
      {doc ? (
        <>
          <Card title="Plan">
            {figures.map(([k, v]) => (
              <View key={k} style={s.row}>
                <Text style={s.label}>{k.replace(/_/g, ' ')}</Text>
                <Text style={s.value} numberOfLines={1}>
                  {typeof v === 'number' ? v.toLocaleString() : String(v)}
                </Text>
              </View>
            ))}
          </Card>
          {weeks.length ? (
            <Card title={`Weeks (${weeks.length})`}>
              {weeks.slice(0, 60).map((w, i) => {
                const [label, value] = rowSummary(w);
                return (
                  <View key={i} style={s.row}>
                    <Text style={s.label}>{label ?? String(i + 1)}</Text>
                    <Text style={s.value}>{value ?? ''}</Text>
                  </View>
                );
              })}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 3 },
  label: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text, textTransform: 'capitalize' },
  value: { flex: 1, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
});

/** A child row in one line: its first text field, then its first figure -- whatever the doctype calls them. */
function rowSummary(row: Row): [string | null, string | null] {
  const skip = new Set(['name', 'owner', 'creation', 'modified', 'modified_by', 'parent', 'parentfield', 'parenttype', 'doctype']);
  const entries = Object.entries(row).filter(([k]) => !skip.has(k) && !k.startsWith('_') && k !== 'idx' && k !== 'docstatus');
  const text = entries.find(([, v]) => typeof v === 'string' && v !== '');
  const num = entries.find(([, v]) => typeof v === 'number' && v !== 0);
  return [text ? String(text[1]) : null, num ? Number(num[1]).toLocaleString() : null];
}

