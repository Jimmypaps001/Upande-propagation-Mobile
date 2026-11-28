import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { DateField, toISODate } from '@/src/components/DateField';
import { useToast } from '@/src/components/Toast';
import { api } from '@/src/services/api';
import { userMessage } from '@/src/services/user-message';
import { useUnitStore } from '@/src/stores/unitStore';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

const ACTUAL = 'Summer Flower Propagation Actual';

/**
 * Record one thing that happened against the propagation plan: a submitted
 * Propagation Actual, written through Frappe's own insert and submit so the
 * doctype's controller decides what is valid. The event is one the server offered.
 */
export default function RecordEvent() {
  const router = useRouter();
  const { showSuccess, showError } = useToast();
  const { event } = useLocalSearchParams<{ event: string }>();
  const plan = useUnitStore((s) => s.plan);
  const unit = useUnitStore((s) => s.unit);

  const [on, setOn] = useState(toISODate(new Date()));
  const [units, setUnits] = useState('');
  const [plants, setPlants] = useState('');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const num = (v: string) => parseInt(v.replace(/[^0-9]/g, ''), 10) || 0;
  const canSave = !!plan && !!event && (num(units) > 0 || num(plants) > 0) && !busy;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    try {
      const ins = await api<{ message?: Record<string, unknown> }>({
        method: 'POST',
        url: '/api/method/frappe.client.insert',
        data: {
          doc: {
            doctype: ACTUAL,
            propagation_plan: plan,
            event,
            actual_date: on,
            units: num(units),
            plants: num(plants),
            reference: reference.trim() || undefined,
            reason: reason.trim() || undefined,
            warehouse: unit || undefined,
          },
        },
      });
      if (ins.message) {
        await api({ method: 'POST', url: '/api/method/frappe.client.submit', data: { doc: ins.message } });
      }
      showSuccess(`${event} recorded.`);
      router.back();
    } catch (e) {
      showError(userMessage(e, 'Could not record it.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={String(event ?? 'Record')} leftIcon="arrow-back" onPressLeft={() => router.back()}>
      {plan ? <Text style={s.plan}>{plan}</Text> : <Text style={s.none}>No propagation plan chosen.</Text>}
      <DateField label="On" value={on} onChange={setOn} maxDate={toISODate(new Date())} />
      <LabeledInput label="Units" value={units} onChangeText={setUnits} keyboardType="number-pad" placeholder="0" />
      <LabeledInput label="Plants" value={plants} onChangeText={setPlants} keyboardType="number-pad" placeholder="0" />
      <LabeledInput label="Reference" value={reference} onChangeText={setReference} placeholder="Optional" />
      <LabeledInput label="Reason" value={reason} onChangeText={setReason} placeholder="Optional" multiline />
      <Button label="Record" onPress={save} disabled={!canSave} loading={busy} style={{ marginTop: spacing.sm }} />
    </Screen>
  );
}

const s = StyleSheet.create({
  plan: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.md },
  none: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.error, marginBottom: spacing.md },
});
