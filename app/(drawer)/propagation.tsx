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
import { useGoBack } from '@/src/hooks/useGoBack';
import { varieties as listVarieties } from '@/src/services/operations-api';
import { fieldOptions, logActivities } from '@/src/services/model-api';
import { useServerOptions } from '@/src/hooks/useServerOptions';
import {
  type PropagationBatch,
  type SeedlingRequest,
  type SeedlingRequestItem,
} from '@/src/services/seedling-api';
import { useSeedlingStore } from '@/src/stores/seedlingStore';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/** The production app's Propagation screen, as it is: batches with their logs, and seedling requests. */

type Section = 'batches' | 'requests';

export default function PropagationScreen() {
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<Section>('batches');
  const batches = useSeedlingStore((s) => s.batches);
  const batchesLoading = useSeedlingStore((s) => s.batchesLoading);
  const batchesError = useSeedlingStore((s) => s.batchesError);
  const loadBatches = useSeedlingStore((s) => s.loadBatches);
  const requests = useSeedlingStore((s) => s.requests);
  const requestsLoading = useSeedlingStore((s) => s.requestsLoading);
  const requestsError = useSeedlingStore((s) => s.requestsError);
  const loadRequests = useSeedlingStore((s) => s.loadRequests);

  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<PropagationBatch | null>(null);
  const [reqOpen, setReqOpen] = useState(false);

  const loadAll = useCallback(() => Promise.all([loadBatches(), loadRequests()]), [loadBatches, loadRequests]);
  useEffect(() => {
    Promise.resolve().then(loadAll);
  }, [loadAll]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  const loading = view === 'batches' ? batchesLoading : requestsLoading;
  const error = view === 'batches' ? batchesError : requestsError;
  const empty = view === 'batches' ? batches.length === 0 : requests.length === 0;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        title="Propagation"
        leftIcon="arrow-back"
        onPressLeft={goBack}
        loading={loading && empty}
        refreshing={refreshing}
        onRefresh={onRefresh}
      >
        <View style={s.segment}>
          {(['batches', 'requests'] as const).map((k) => (
            <TouchableOpacity
              key={k}
              style={[s.segBtn, view === k && s.segOn]}
              onPress={() => setView(k)}
              activeOpacity={0.8}
            >
              <Text style={[s.segText, view === k && s.segTextOn]}>
                {k === 'batches' ? 'Batches' : 'Seedling requests'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {error ? <Text style={s.error}>{error}</Text> : null}

        {view === 'batches' ? (
          batches.length === 0 ? (
            <Text style={s.empty}>No active batches.</Text>
          ) : (
            batches.map((b) => (
              <Pressable
                key={b.name}
                onPress={() => setSelected(b)}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
              >
                <View style={s.rowHeader}>
                  <Text style={s.rowTitle} numberOfLines={1}>
                    {b.varietyName || b.variety}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.text} />
                </View>
                <Text style={s.rowSub} numberOfLines={1}>
                  {b.name} · Wk{b.isoWeek}/{b.isoYear}
                </Text>
                <View style={s.rowPills}>
                  <Pill label="Stage" value={b.currentStage || '—'} />
                  <Pill label="Planned" value={String(b.totalCuttingsPlanned)} />
                  <Pill
                    label="Survived"
                    value={String(b.totalSurvived)}
                    tone={b.totalSurvived > 0 ? 'success' : 'neutral'}
                  />
                  {b.totalMortality > 0 ? (
                    <Pill label="Mortality" value={String(b.totalMortality)} tone="warn" />
                  ) : null}
                </View>
              </Pressable>
            ))
          )
        ) : requests.length === 0 ? (
          <Text style={s.empty}>No seedling requests.</Text>
        ) : (
          requests.map((r) => <RequestRow key={r.name} req={r} />)
        )}
      </Screen>

      {view === 'requests' ? (
        <TouchableOpacity
          style={[s.fab, { bottom: insets.bottom + spacing.xl }]}
          onPress={() => setReqOpen(true)}
          activeOpacity={0.85}
          accessibilityLabel="New seedling request"
        >
          <Ionicons name="add" size={28} color={colors.textOnPrimary} />
        </TouchableOpacity>
      ) : null}

      {selected ? <LogActivitySheet batch={selected} onClose={() => setSelected(null)} /> : null}
      {reqOpen ? <NewRequestSheet onClose={() => setReqOpen(false)} /> : null}
    </View>
  );
}

function RequestRow({ req }: { req: SeedlingRequest }) {
  const tone =
    req.status === 'Fulfilled'
      ? 'success'
      : req.status === 'Cancelled'
        ? 'danger'
        : req.status === 'Partially Fulfilled'
          ? 'warn'
          : 'neutral';
  const priorityTone = req.priority === 'Urgent' ? 'danger' : req.priority === 'High' ? 'warn' : 'neutral';
  return (
    <View style={s.row}>
      <View style={s.rowHeader}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {req.name}
        </Text>
        <Pill value={req.status || '—'} tone={tone} />
      </View>
      {req.farm ? (
        <Text style={s.rowSub} numberOfLines={1}>
          {req.farm}
        </Text>
      ) : null}
      <View style={s.rowPills}>
        <Pill label="Priority" value={req.priority || 'Medium'} tone={priorityTone} />
        <Pill label="Requested" value={String(req.totalQtyRequested)} />
        <Pill label="Dispatched" value={String(req.totalQtyDispatched)} />
        {req.requiredByDate ? <Pill label="Needed" value={req.requiredByDate} /> : null}
      </View>
    </View>
  );
}

/** A full-height sheet with a title row, used by both forms. */
function FormSheet({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible animationType="slide" transparent onRequestClose={onClose}>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <View style={s.sheetHead}>
            <View style={{ flex: 1 }}>
              <Text style={s.sheetTitle}>{title}</Text>
              {subtitle ? (
                <Text style={s.sheetSub} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <KeyboardScrollView contentContainerStyle={[s.sheetBody, { paddingBottom: insets.bottom + spacing.xl }]}>
            {children}
          </KeyboardScrollView>
        </View>
      </View>
    </Modal>
  );
}

function LogActivitySheet({ batch, onClose }: { batch: PropagationBatch; onClose: () => void }) {
  const { showSuccess, showError } = useToast();
  const acting = useSeedlingStore((st) => st.acting);
  const recordLog = useSeedlingStore((st) => st.recordLog);

  const [logDate, setLogDate] = useState(toISODate(new Date()));
  const [activity, setActivity] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [mortality, setMortality] = useState('');
  const [surviving, setSurviving] = useState('');
  const [weather, setWeather] = useState<string | null>(null);
  const [observations, setObservations] = useState('');
  // The batch's own route decides the activities; the doctype decides the weather.
  const activities = useServerOptions(
    async () => (await logActivities(batch.name)).map((a) => a.name),
    `activities:${batch.name}`,
  );
  const weathers = useServerOptions(
    () => fieldOptions('Daily Propagation Log', 'weather_conditions'),
    'weather',
  );

  const submit = async () => {
    if (!logDate || !activity || !qty) {
      showError('Date, activity and qty are required.');
      return;
    }
    const outcome = await recordLog({
      propagation_batch: batch.name,
      log_date: logDate,
      activity_type: activity,
      qty_done_today: Number(qty),
      mortality_today: mortality ? Number(mortality) : undefined,
      surviving_qty: surviving ? Number(surviving) : undefined,
      weather_conditions: weather || undefined,
      observations: observations || undefined,
    });
    if (outcome.ok) {
      showSuccess(outcome.message || 'Activity logged.');
      onClose();
    } else {
      showError(outcome.error);
    }
  };

  return (
    <FormSheet
      title="Log activity"
      subtitle={`${batch.varietyName || batch.variety} · ${batch.name}`}
      onClose={onClose}
    >
      <DateField label="Log date" value={logDate} onChange={setLogDate} maxDate={toISODate(new Date())} />
      <ChipChoice label="Activity" value={activity} options={activities} onChange={setActivity} />
      <LabeledInput
        label="Qty done today"
        value={qty}
        onChangeText={setQty}
        keyboardType="number-pad"
        placeholder="0"
      />
      <View style={s.row2}>
        <View style={{ flex: 1 }}>
          <LabeledInput
            label="Mortality"
            value={mortality}
            onChangeText={setMortality}
            keyboardType="number-pad"
            placeholder="0"
          />
        </View>
        <View style={{ flex: 1 }}>
          <LabeledInput
            label="Surviving"
            value={surviving}
            onChangeText={setSurviving}
            keyboardType="number-pad"
            placeholder="0"
          />
        </View>
      </View>
      <ChipChoice label="Weather" value={weather} options={weathers} onChange={setWeather} />
      <LabeledInput
        label="Observations"
        value={observations}
        onChangeText={setObservations}
        placeholder="Pests, diseases, health"
        multiline
      />
      <Button label="Submit log" loading={acting} onPress={submit} style={{ marginTop: spacing.sm }} />
    </FormSheet>
  );
}

function NewRequestSheet({ onClose }: { onClose: () => void }) {
  const { showSuccess, showError } = useToast();
  const acting = useSeedlingStore((st) => st.acting);
  const createRequest = useSeedlingStore((st) => st.createRequest);

  const [requiredBy, setRequiredBy] = useState<string | null>(null);
  const [priority, setPriority] = useState<string>('Medium');
  const [farm, setFarm] = useState('');
  const [reason, setReason] = useState('');
  const [items, setItems] = useState<SeedlingRequestItem[]>([{ variety: '', qty: 0 }]);
  const priorities = useServerOptions(() => fieldOptions('Seedling Request', 'priority'), 'priority');

  const updateItem = (i: number, patch: Partial<SeedlingRequestItem>) =>
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

  const loadVarietyOptions = async () =>
    (await listVarieties()).map((v) => ({ value: v.name, label: v.item_name || v.name, hint: v.item_group }));

  const submit = async () => {
    const cleaned = items.filter((it) => it.variety && it.qty > 0);
    if (!requiredBy) {
      showError('Required-by date is required.');
      return;
    }
    if (cleaned.length === 0) {
      showError('Add at least one variety and qty.');
      return;
    }
    const outcome = await createRequest({
      required_by_date: requiredBy,
      priority,
      farm: farm || undefined,
      reason: reason || undefined,
      items: cleaned,
    });
    if (outcome.ok) {
      showSuccess(outcome.message || 'Request created.');
      onClose();
    } else {
      showError(outcome.error);
    }
  };

  return (
    <FormSheet title="New seedling request" onClose={onClose}>
      <DateField label="Required by" value={requiredBy} onChange={setRequiredBy} />
      <ChipChoice label="Priority" value={priority} options={priorities} onChange={setPriority} />
      <LabeledInput label="Farm" value={farm} onChangeText={setFarm} placeholder="Optional" />

      <Text style={s.fieldLabel}>Items</Text>
      {items.map((it, i) => (
        <View key={i} style={s.itemRow}>
          <View style={{ flex: 2 }}>
            <PickerField
              label={`Variety ${i + 1}`}
              value={it.variety || null}
              placeholder="Variety"
              load={loadVarietyOptions}
              onChange={(v) => updateItem(i, { variety: v })}
            />
          </View>
          <View style={{ width: 96 }}>
            <LabeledInput
              label="Qty"
              value={it.qty ? String(it.qty) : ''}
              onChangeText={(t) => updateItem(i, { qty: Number(t) || 0 })}
              keyboardType="number-pad"
              placeholder="0"
            />
          </View>
          {items.length > 1 ? (
            <TouchableOpacity
              onPress={() => setItems((arr) => arr.filter((_, idx) => idx !== i))}
              hitSlop={8}
              style={s.removeItem}
              accessibilityLabel="Remove row"
            >
              <Ionicons name="close-circle" size={22} color={colors.text} />
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
      <TouchableOpacity
        onPress={() => setItems((arr) => [...arr, { variety: '', qty: 0 }])}
        style={s.addItem}
        activeOpacity={0.7}
      >
        <Ionicons name="add" size={16} color={colors.text} />
        <Text style={s.addItemText}>Add row</Text>
      </TouchableOpacity>

      <LabeledInput label="Reason" value={reason} onChangeText={setReason} placeholder="Optional" multiline />
      <Button label="Submit request" loading={acting} onPress={submit} style={{ marginTop: spacing.sm }} />
    </FormSheet>
  );
}

const s = StyleSheet.create({
  segment: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: borderRadius.full,
    padding: 3,
    marginBottom: spacing.lg,
  },
  segBtn: { flex: 1, paddingVertical: spacing.sm, borderRadius: borderRadius.full, alignItems: 'center' },
  segOn: { backgroundColor: colors.primary },
  segText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  segTextOn: { color: colors.textOnPrimary },
  error: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.error, marginBottom: spacing.md },
  empty: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.text,
    textAlign: 'center',
    padding: spacing.xl,
  },
  row: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTitle: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  rowSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  rowPills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    height: '70%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
  },
  sheetTitle: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: colors.text },
  sheetSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  sheetBody: { padding: spacing.lg },
  row2: { flexDirection: 'row', gap: spacing.md },
  fieldLabel: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.sm },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  removeItem: { paddingTop: 40 },
  addItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  addItemText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
});
