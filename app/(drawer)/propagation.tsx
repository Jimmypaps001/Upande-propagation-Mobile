import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { DateField, toISODate } from '@/src/components/DateField';
import { ChipChoice, PickerField } from '@/src/components/PickerField';
import { KeyboardScrollView } from '@/src/components/KeyboardScrollView';
import { Pill } from '@/src/components/Pill';
import { useToast } from '@/src/components/Toast';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { addLog, listBatches, type BatchRow } from '@/src/services/batches-api';
import { dispatchTargets, varieties as listVarieties } from '@/src/services/operations-api';
import { fieldOptions, logActivities, newSeedlingRequest, seedlingRequests } from '@/src/services/model-api';
import { userMessage } from '@/src/services/user-message';
import { useUnitStore } from '@/src/stores/unitStore';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

type Section = 'batches' | 'requests';
type RequestRow = {
  name: string;
  status?: string;
  priority?: string;
  farm?: string;
  required_by_date?: string;
  total_qty_requested?: number;
  total_qty_dispatched?: number;
};

/** Batches with their logs, and seedling requests -- every choice from the server. */
export default function PropagationScreen() {
  const openMenu = useOpenMenu();
  const insets = useSafeAreaInsets();
  const unit = useUnitStore((s) => s.unit);
  const [view, setView] = useState<Section>('batches');
  const [batches, setBatches] = useState<BatchRow[] | null>(null);
  const [requests, setRequests] = useState<RequestRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<BatchRow | null>(null);
  const [reqOpen, setReqOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [b, r] = await Promise.all([
        listBatches({ unit: unit ?? undefined }),
        seedlingRequests().then((d) => ((d as { requests?: RequestRow[] }).requests ?? []) as RequestRow[]),
      ]);
      setError(null);
      setBatches(b);
      setRequests(r);
    } catch (e) {
      setError(userMessage(e, 'Could not load.'));
    }
  }, [unit]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const list = view === 'batches' ? batches : requests;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Propagation"
        leftIcon="menu"
        onPressLeft={openMenu}
        loading={list === null && !error}
        refreshing={refreshing}
        onRefresh={refresh}
      >
        <View style={s.segment}>
          {(['batches', 'requests'] as const).map((k) => (
            <TouchableOpacity key={k} style={[s.segBtn, view === k && s.segOn]} onPress={() => setView(k)} activeOpacity={0.8}>
              <Text style={[s.segText, view === k && s.segTextOn]}>{k === 'batches' ? 'Batches' : 'Seedling requests'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}

        {view === 'batches' ? (
          (batches ?? []).length === 0 ? (
            <Text style={s.empty}>No active batches.</Text>
          ) : (
            (batches ?? []).map((b) => (
              <Pressable key={b.name} onPress={() => setSelected(b)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
                <View style={s.rowHeader}>
                  <Text style={s.rowTitle} numberOfLines={1}>
                    {b.variety_name || b.variety || b.name}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.text} />
                </View>
                <Text style={s.rowSub} numberOfLines={1}>
                  {[b.name, b.propagation_unit].filter(Boolean).join(' · ')}
                </Text>
                <View style={s.rowPills}>
                  <Pill label="Stage" value={b.current_stage || '—'} />
                  <Pill label="Survived" value={String(b.total_survived ?? 0)} tone={(b.total_survived ?? 0) > 0 ? 'success' : 'neutral'} />
                  {(b.total_mortality ?? 0) > 0 ? <Pill label="Mortality" value={String(b.total_mortality)} tone="warn" /> : null}
                </View>
              </Pressable>
            ))
          )
        ) : (requests ?? []).length === 0 ? (
          <Text style={s.empty}>No seedling requests.</Text>
        ) : (
          (requests ?? []).map((r) => (
            <View key={r.name} style={s.row}>
              <View style={s.rowHeader}>
                <Text style={s.rowTitle} numberOfLines={1}>
                  {r.name}
                </Text>
                <Pill value={r.status || '—'} />
              </View>
              {r.farm ? <Text style={s.rowSub}>{r.farm}</Text> : null}
              <View style={s.rowPills}>
                {r.priority ? <Pill label="Priority" value={r.priority} /> : null}
                <Pill label="Requested" value={String(r.total_qty_requested ?? 0)} />
                <Pill label="Dispatched" value={String(r.total_qty_dispatched ?? 0)} />
                {r.required_by_date ? <Pill label="Needed" value={String(r.required_by_date)} /> : null}
              </View>
            </View>
          ))
        )}
      </Screen>

      {view === 'requests' ? (
        <TouchableOpacity style={[s.fab, { bottom: insets.bottom + spacing.xl }]} onPress={() => setReqOpen(true)} activeOpacity={0.85} accessibilityLabel="New seedling request">
          <Ionicons name="add" size={28} color={colors.textOnPrimary} />
        </TouchableOpacity>
      ) : null}

      {selected ? <LogSheet batch={selected} onClose={() => setSelected(null)} onDone={load} /> : null}
      {reqOpen ? <RequestSheet onClose={() => setReqOpen(false)} onDone={load} /> : null}
    </View>
  );
}

function FormSheet({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <View style={s.sheetHead}>
            <View style={{ flex: 1 }}>
              <Text style={s.sheetTitle}>{title}</Text>
              {subtitle ? <Text style={s.sheetSub} numberOfLines={1}>{subtitle}</Text> : null}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <KeyboardScrollView contentContainerStyle={[s.sheetBody, { paddingBottom: insets.bottom + spacing.xl }]}>{children}</KeyboardScrollView>
        </View>
      </View>
    </Modal>
  );
}

function LogSheet({ batch, onClose, onDone }: { batch: BatchRow; onClose: () => void; onDone: () => void }) {
  const { showSuccess, showError } = useToast();
  const [activities, setActivities] = useState<string[]>([]);
  const [weathers, setWeathers] = useState<string[]>([]);
  const [logDate, setLogDate] = useState(toISODate(new Date()));
  const [activity, setActivity] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [mortality, setMortality] = useState('');
  const [weather, setWeather] = useState<string | null>(null);
  const [observations, setObservations] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    logActivities(batch.name).then((r) => setActivities(r.map((a) => a.name))).catch(() => setActivities([]));
    fieldOptions('Daily Propagation Log', 'weather_conditions').then(setWeathers).catch(() => setWeathers([]));
  }, [batch.name]);

  const submit = async () => {
    if (!activity || !qty) {
      showError('Activity and qty are required.');
      return;
    }
    setBusy(true);
    try {
      await addLog({
        batch: batch.name,
        activity,
        on: logDate,
        qtyDone: Number(qty) || 0,
        mortality: Number(mortality) || 0,
        weather: weather || undefined,
        observations: observations || undefined,
      });
      showSuccess('Activity logged.');
      onDone();
      onClose();
    } catch (e) {
      showError(userMessage(e, 'Could not log it.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet title="Log activity" subtitle={`${batch.variety_name || batch.variety || ''} · ${batch.name}`} onClose={onClose}>
      <DateField label="Log date" value={logDate} onChange={setLogDate} maxDate={toISODate(new Date())} />
      {activities.length ? <ChipChoice label="Activity" value={activity} options={activities} onChange={setActivity} /> : null}
      <LabeledInput label="Qty done today" value={qty} onChangeText={setQty} keyboardType="number-pad" placeholder="0" />
      <LabeledInput label="Mortality" value={mortality} onChangeText={setMortality} keyboardType="number-pad" placeholder="0" />
      {weathers.length ? <ChipChoice label="Weather" value={weather} options={weathers} onChange={setWeather} /> : null}
      <LabeledInput label="Observations" value={observations} onChangeText={setObservations} placeholder="Optional" multiline />
      <Button label="Submit log" loading={busy} onPress={submit} disabled={!activity || !qty} style={{ marginTop: spacing.sm }} />
    </FormSheet>
  );
}

function RequestSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { showSuccess, showError } = useToast();
  const [priorities, setPriorities] = useState<string[]>([]);
  const [requiredBy, setRequiredBy] = useState<string | null>(null);
  const [priority, setPriority] = useState<string | null>(null);
  const [farm, setFarm] = useState('');
  const [reason, setReason] = useState('');
  const [items, setItems] = useState<{ variety: string; qty: number }[]>([{ variety: '', qty: 0 }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fieldOptions('Seedling Request', 'priority')
      .then(setPriorities)
      .catch(() => setPriorities([]));
  }, []);

  const update = (i: number, patch: Partial<{ variety: string; qty: number }>) =>
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const loadVarietyOptions = async () =>
    (await listVarieties()).map((v) => ({ value: v.name, label: v.item_name || v.name, hint: v.item_group }));
  const cleaned = items.filter((it) => it.variety && it.qty > 0);

  const submit = async () => {
    if (!requiredBy || cleaned.length === 0) return;
    setBusy(true);
    try {
      const r = await newSeedlingRequest({ requiredBy, priority: priority ?? undefined, farm, reason, items: cleaned });
      showSuccess(`${r.name} created.`);
      onDone();
      onClose();
    } catch (e) {
      showError(userMessage(e, 'Could not create the request.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormSheet title="New seedling request" onClose={onClose}>
      <DateField label="Required by" value={requiredBy} onChange={setRequiredBy} />
      {priorities.length ? <ChipChoice label="Priority" value={priority} options={priorities} onChange={setPriority} /> : null}
      <PickerField
        label="Farm"
        value={farm || null}
        placeholder="Select farm"
        load={async () =>
          ((await dispatchTargets()).farms ?? []).map((f) => ({ value: f.name, label: f.farm_name ?? f.name, hint: f.company }))
        }
        onChange={(v) => setFarm(v)}
      />
      <Text style={s.fieldLabel}>Items</Text>
      {items.map((it, i) => (
        <View key={i} style={s.itemRow}>
          <View style={{ flex: 2 }}>
            <PickerField label={`Variety ${i + 1}`} value={it.variety || null} placeholder="Variety" load={loadVarietyOptions} onChange={(v) => update(i, { variety: v })} />
          </View>
          <View style={{ width: 96 }}>
            <LabeledInput label="Qty" value={it.qty ? String(it.qty) : ''} onChangeText={(t) => update(i, { qty: Number(t) || 0 })} keyboardType="number-pad" placeholder="0" />
          </View>
          {items.length > 1 ? (
            <TouchableOpacity onPress={() => setItems((arr) => arr.filter((_, idx) => idx !== i))} hitSlop={8} style={s.removeItem} accessibilityLabel="Remove row">
              <Ionicons name="close-circle" size={22} color={colors.text} />
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
      <TouchableOpacity onPress={() => setItems((arr) => [...arr, { variety: '', qty: 0 }])} style={s.addItem} activeOpacity={0.7}>
        <Ionicons name="add" size={16} color={colors.text} />
        <Text style={s.addItemText}>Add row</Text>
      </TouchableOpacity>
      <LabeledInput label="Reason" value={reason} onChangeText={setReason} placeholder="Optional" multiline />
      <Button label="Submit request" loading={busy} onPress={submit} disabled={!requiredBy || cleaned.length === 0} style={{ marginTop: spacing.sm }} />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  segment: { flexDirection: 'row', borderWidth: 1.5, borderColor: colors.fieldBorder, borderRadius: borderRadius.full, padding: 3, marginBottom: spacing.lg },
  segBtn: { flex: 1, paddingVertical: spacing.sm, borderRadius: borderRadius.full, alignItems: 'center' },
  segOn: { backgroundColor: colors.primary },
  segText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  segTextOn: { color: colors.textOnPrimary },
  error: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.error, marginBottom: spacing.md },
  empty: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text, textAlign: 'center', padding: spacing.xl },
  row: { backgroundColor: colors.surface, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.fieldBorder, padding: spacing.md, marginBottom: spacing.sm },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTitle: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  rowSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  rowPills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  fab: { position: 'absolute', right: spacing.xl, width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', elevation: 6 },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: { height: '70%', backgroundColor: colors.surface, borderTopLeftRadius: borderRadius.xl, borderTopRightRadius: borderRadius.xl, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.fieldBorder },
  sheetTitle: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: colors.text },
  sheetSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  sheetBody: { padding: spacing.lg },
  fieldLabel: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.sm },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  removeItem: { paddingTop: 40 },
  addItem: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: spacing.sm, marginBottom: spacing.md },
  addItemText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
});
