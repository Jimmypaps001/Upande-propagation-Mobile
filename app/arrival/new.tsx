import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { DateField, toISODate } from '@/src/components/DateField';
import { ChipChoice, PickerField, type PickerOption } from '@/src/components/PickerField';
import { PhotoCapture } from '@/src/components/PhotoCapture';
import { useToast } from '@/src/components/Toast';
import { successHaptic } from '@/src/services/feedback';
import {
  expectedArrivals,
  newConsignment,
  nextConsignmentCode,
  suppliers,
  varieties,
  warehouses,
  type ArrivalForm,
  type ExpectedArrival,
} from '@/src/services/operations-api';
import { fieldOptions } from '@/src/services/model-api';
import { attachToDoc } from '@/src/services/upload';
import { userMessage } from '@/src/services/user-message';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * A lorry at the gate: supplier, variety, how many.
 *
 * The number is shown before anything is saved, because it is what gets written
 * on the trays in the next ten minutes and the unit should not have to wait for
 * a round trip to know it.
 *
 * Nothing here receives stock. Saving records that the delivery happened; the
 * quality check is what puts it on the ledger, and that is the next screen.
 */
export default function NewArrival() {
  const router = useRouter();
  const toast = useToast();

  const [supplier, setSupplier] = useState<string | null>(null);
  const [variety, setVariety] = useState<string | null>(null);
  const [form, setForm] = useState<ArrivalForm | null>(null);
  const [qty, setQty] = useState('');
  const [arrivalDate, setArrivalDate] = useState(toISODate(new Date()));
  const [warehouse, setWarehouse] = useState<string | null>(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [rate, setRate] = useState('');
  const [notes, setNotes] = useState('');
  const [waybill, setWaybill] = useState<string | null>(null);
  // The delivery the plan was waiting for, when this is one of them.
  const [planned, setPlanned] = useState<ExpectedArrival[]>([]);
  const [plannedKey, setPlannedKey] = useState<string | null>(null);
  const expected = planned.find((e) => keyOf(e) === plannedKey) ?? null;

  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forms, setForms] = useState<string[]>([]);
  useEffect(() => {
    fieldOptions('Plant Consignment', 'form')
      .then((o) => {
        setForms(o);
        setForm((f) => f ?? o[0] ?? null);
      })
      .catch(() => setForms([]));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setCode((await nextConsignmentCode()).consignment);
      } catch {
        // Not worth a message: the server will number it either way, and a
        // failure here says nothing about whether the arrival can be saved.
        setCode(null);
      }
    })();
  }, []);


  const loadPlanned = useCallback(async (): Promise<PickerOption[]> => {
    const rows = await expectedArrivals();
    setPlanned(rows);
    return rows.map((e) => ({
      value: keyOf(e),
      label: `${e.variety} · ${e.units.toLocaleString()} ${(e.form ?? '').toLowerCase()}`,
      hint: `Week ${e.week}${e.late ? ' · late' : ''}${e.source ? ` · ${e.source}` : ''}${e.farm ? ` · for ${e.farm}` : ''}`,
    }));
  }, []);

  const pickPlanned = (key: string | null) => {
    setPlannedKey(key);
    const e = planned.find((x) => keyOf(x) === key);
    if (!e) return;
    setVariety(e.variety);
    if (e.form) setForm(e.form as ArrivalForm);
    if (!qty) setQty(String(e.units));
  };

  const loadSuppliers = useCallback(
    async (): Promise<PickerOption[]> =>
      (await suppliers()).map((r) => ({
        value: r.name,
        label: r.supplier_name ?? r.name,
        hint: r.supplier_group,
        favourite: r.used_before,
      })),
    [],
  );

  const loadVarieties = useCallback(
    async (): Promise<PickerOption[]> =>
      (await varieties()).map((r) => ({
        value: r.name,
        label: r.item_name ?? r.name,
        hint: r.item_group,
      })),
    [],
  );

  const loadWarehouses = useCallback(
    async (): Promise<PickerOption[]> =>
      (await warehouses()).map((r) => ({
        value: r.name,
        label: r.name,
        hint: r.is_unit
          ? `Propagation unit${r.capacity_plants ? ` · holds ${r.capacity_plants.toLocaleString()}` : ''}`
          : r.company,
        favourite: !!r.is_unit,
      })),
    [],
  );

  const count = Number(qty.replace(/[^0-9]/g, '')) || 0;
  const ready = !!supplier && !!variety && count > 0;


  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      const res = await newConsignment({
        supplier: supplier!,
        variety: variety!,
        qty: count,
        arrivalDate,
        form: form ?? undefined,
        warehouse: warehouse ?? undefined,
        deliveryNote: deliveryNote.trim() || undefined,
        rate: Number(rate.replace(/[^0-9.]/g, '')) || 0,
        notes: notes.trim() || undefined,
        plan: expected?.plan,
        expectedWeek: expected?.week,
        expectedUnits: expected?.units,
      });
      // The photo is taken at the gate, before the document it belongs to
      // exists, so it is uploaded the moment there is something to attach it
      // to. A failure here must not lose the arrival that did save.
      if (waybill) {
        try {
          await attachToDoc({
            doctype: 'Plant Consignment',
            docname: res.consignment.name,
            uri: waybill,
            fileName: `waybill-${res.consignment.consignment}.jpg`,
          });
        } catch {
          toast.notify(
            'The arrival was saved but the waybill picture did not upload. Add it on the next screen.',
            'info',
            5000,
          );
        }
      }
      successHaptic();
      toast.showSuccess(`${res.consignment.consignment} recorded. Check it in to receive the stock.`);
      router.replace({ pathname: '/arrival/[name]', params: { name: res.consignment.name } });
    } catch (e) {
      toast.showError(userMessage(e, 'The arrival could not be saved.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Record an arrival" leftIcon="arrow-back" onPressLeft={() => router.back()}>
      {code ? (
        <View style={s.codeCard}>
          <Text style={s.codeLabel}>This delivery will be</Text>
          <Text style={s.code}>{code}</Text>
          <Text style={s.codeNote}>
            Year, week, day — Sunday is 01. The batches raised from it and the dispatch that sends
            them to the farm all carry this number.
          </Text>
        </View>
      ) : null}

      <PickerField
        label="Planned delivery"
        value={plannedKey}
        placeholder="Pick the delivery the plan expects"
        load={loadPlanned}
        onChange={pickPlanned}
      />

      <PickerField
        label="Supplier"
        value={supplier}
        placeholder="Who delivered it"
        load={loadSuppliers}
        onChange={(v) => setSupplier(v)}
      />

      <PickerField
        label="Variety"
        value={variety}
        placeholder="What was in it"
        load={loadVarieties}
        onChange={setVariety}
      />


      <ChipChoice
        label="Form"
        value={form}
        options={forms}
        onChange={(v) => setForm(v as ArrivalForm)}
      />

      <DateField
        label="Arrival date"
        value={arrivalDate}
        onChange={setArrivalDate}
        maxDate={toISODate(new Date())}
      />

      <LabeledInput
        label="Quantity received"
        value={qty}
        onChangeText={setQty}
        keyboardType="number-pad"
        placeholder="0"
        iconLeft="cube-outline"
      />
      {expected && count > 0 ? (
        <Text style={[s.vsPlan, count < expected.units ? s.short : null]}>
          {count === expected.units
            ? `As planned: ${expected.units.toLocaleString()} due in week ${expected.week}.`
            : `${Math.abs(count - expected.units).toLocaleString()} ${count < expected.units ? 'short of' : 'over'} the ${expected.units.toLocaleString()} due in week ${expected.week}.`}
        </Text>
      ) : null}

      <PickerField
        label="Receive into"
        value={warehouse}
        placeholder="The unit it goes to"
        load={loadWarehouses}
        onChange={setWarehouse}
      />

      <LabeledInput
        label="Supplier delivery note"
        value={deliveryNote}
        onChangeText={setDeliveryNote}
        placeholder="The waybill number"
        iconLeft="receipt-outline"
        autoCapitalize="characters"
      />

      <PhotoCapture
        label="Waybill"
        hint="The supplier's delivery note. The receipt carries this picture."
        uri={waybill}
        onCapture={setWaybill}
        onClear={() => setWaybill(null)}
      />

      <LabeledInput
        label="Rate per plant"
        value={rate}
        onChangeText={setRate}
        keyboardType="decimal-pad"
        placeholder="0.00"
        iconLeft="pricetag-outline"
      />

      <LabeledInput
        label="Notes"
        value={notes}
        onChangeText={setNotes}
        placeholder="Anything about the state it arrived in"
        multiline
      />

      <Button
        label={ready ? `Record ${count.toLocaleString()} ${(form ?? '').toLowerCase()}` : 'Record the arrival'}
        onPress={save}
        loading={busy}
        disabled={!ready}
        iconLeft="checkmark-circle-outline"
      />
      <Text style={s.after}>
        Saving writes the delivery down. The quality check is what receives the stock.
      </Text>
    </Screen>
  );
}

const keyOf = (e: ExpectedArrival) => `${e.plan}|${e.date}|${e.form ?? ''}`;

const s = StyleSheet.create({
  vsPlan: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  short: { color: colors.error },
  codeCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    gap: 2,
  },
  codeLabel: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textMuted },
  code: { fontFamily: fontFamily.bold, fontSize: fontSize.xxl, color: colors.text, letterSpacing: 1 },
  codeNote: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  ordered: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.mistSoft,
    marginBottom: spacing.md,
  },
  orderedText: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.mist },
  after: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
