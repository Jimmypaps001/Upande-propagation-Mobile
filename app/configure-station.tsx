import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Button } from '@/src/components/Button';
import { PickerField, type PickerOption } from '@/src/components/PickerField';
import { useToast } from '@/src/components/Toast';
import { useGoBack } from '@/src/hooks/useGoBack';
import { propagationUnits, type PropUnit } from '@/src/services/batches-api';
import { useUnitStore } from '@/src/stores/unitStore';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * Configure Station, the way packhouse does it: pick the station (here the
 * propagation unit, a Warehouse flagged as one) from a searchable list, then
 * Save Station Info. Saved on the phone; every screen that needs the unit reads it.
 */
export default function ConfigureStation() {
  const goBack = useGoBack();
  const { showSuccess, showError } = useToast();
  const savedUnit = useUnitStore((s) => s.unit);
  const savedCompany = useUnitStore((s) => s.company);
  const setUnit = useUnitStore((s) => s.setUnit);

  const [unit, setUnitDraft] = useState<string | null>(savedUnit);
  const [company, setCompany] = useState<string | null>(savedCompany);
  const [picked, setPicked] = useState<PropUnit | null>(null);
  const [saving, setSaving] = useState(false);
  const [byName, setByName] = useState<Record<string, PropUnit>>({});

  // Companies that have a propagation unit: the station is a unit, so a company
  // without one has nothing to pick under it.
  const loadCompanies = async (): Promise<PickerOption[]> => {
    const rows = await propagationUnits();
    setByName(Object.fromEntries(rows.map((u) => [u.name, u])));
    const names = [...new Set(rows.map((u) => u.company).filter((c): c is string => !!c))].sort();
    return names.map((c) => ({
      value: c,
      label: c,
      hint: `${rows.filter((u) => u.company === c).length} propagation units`,
    }));
  };

  const loadUnits = async (): Promise<PickerOption[]> => {
    const rows = (await propagationUnits()).filter((u) => !company || u.company === company);
    setByName((m) => ({ ...m, ...Object.fromEntries(rows.map((u) => [u.name, u])) }));
    return rows.map((u) => ({
      value: u.name,
      label: u.name,
      hint: [u.company, u.capacity_plants ? `${u.capacity_plants.toLocaleString()} plants` : null]
        .filter(Boolean)
        .join(' · '),
    }));
  };

  const onSave = async () => {
    if (!company) {
      showError('Company required.');
      return;
    }
    if (!unit) {
      showError('Propagation unit required.');
      return;
    }
    setSaving(true);
    try {
      await setUnit(unit, company);
      showSuccess('Station saved.');
      goBack();
    } finally {
      setSaving(false);
    }
  };

  const facts = picked
    ? [
        picked.capacity_plants ? `${picked.capacity_plants.toLocaleString()} plants` : null,
        picked.bench_sqm ? `${picked.bench_sqm.toLocaleString()} m² bench` : null,
        picked.spec,
      ].filter(Boolean)
    : [];

  return (
    <Screen title="Configure Station" leftIcon="arrow-back" onPressLeft={goBack}>
      <Card>
        <PickerField
          label="Company"
          value={company}
          placeholder="Select company"
          load={loadCompanies}
          onChange={(value) => {
            if (value === company) return;
            setCompany(value);
            setUnitDraft(null);
            setPicked(null);
          }}
        />
        {/* Re-keyed by company so the unit list is fetched again for the company chosen. */}
        <PickerField
          key={company ?? 'none'}
          label="Propagation unit"
          value={unit}
          placeholder={company ? 'Select propagation unit' : 'Select a company first'}
          disabled={!company}
          load={loadUnits}
          onChange={(value) => {
            setUnitDraft(value);
            setPicked(byName[value] ?? null);
          }}
        />
        {facts.length ? (
          <View style={s.facts}>
            {facts.map((f) => (
              <Text key={String(f)} style={s.fact}>
                {f}
              </Text>
            ))}
          </View>
        ) : null}

        <View style={{ height: spacing.lg }} />
        <Button label={saving ? 'Saving…' : 'Save Station Info'} loading={saving} onPress={onSave} />
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  facts: { gap: 2, marginTop: -spacing.xs },
  fact: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text },
});
