import { useCallback, useEffect, useRef, useState } from "react";
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import QRCode from "react-native-qrcode-svg";
import { Screen } from "@/src/components/Screen";
import { Card } from "@/src/components/Card";
import { Pill } from "@/src/components/Pill";
import { Button } from "@/src/components/Button";
import { LabeledInput } from "@/src/components/LabeledInput";
import { PickerField, type PickerOption } from "@/src/components/PickerField";
import { PhotoCapture } from "@/src/components/PhotoCapture";
import {
  TypeaheadField,
  type TypeaheadOption,
} from "@/src/components/TypeaheadField";
import { useToast } from "@/src/components/Toast";
import { lightHaptic, successHaptic } from "@/src/services/feedback";
import {
  SCOUTING,
  addLog,
  batchDetail,
  diseases as listDiseases,
  type BatchDetail,
} from "@/src/services/batches-api";
import {
  batchActivities,
  dispatchBatch,
  dispatchTargets,
  moveBatches,
  stagePlan,
  warehouses,
  type ActivityVerdict,
  type BatchActivities,
  type DispatchTargets,
  type StageRung,
} from "@/src/services/operations-api";
import {
  batchMaterials,
  batchPerformance,
  batchStages,
  logActivities,
  requestMaterials,
  stickCuttings,
  stickableLogs,
  type BatchMaterials,
  type BatchPerformance,
  type BatchStages,
  type LogActivity,
  type StickableLog,
} from "@/src/services/model-api";
import { attachToDoc } from "@/src/services/upload";
import { useAuthStore } from "@/src/stores/authStore";
import { useSettingsStore } from "@/src/stores/settingsStore";
import { userMessage } from "@/src/services/user-message";
import {
  accentFor,
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  spacing,
} from "@/src/theme";

type Job = "log" | "move" | "dispatch" | "stick" | "materials" | "qr";
type Icon = React.ComponentProps<typeof Ionicons>["name"];

/**
 * One batch, as the person at the bench meets it: scan its label, see what it
 * is and where it stands, and log the work.
 *
 * Log activity is where everything done to the plants is written down: a count
 * that moves them into the next stage, the ones that died, a refill, what was
 * seen. The activities are the batch's own -- its route and protocol decide
 * them -- and one that cannot be logged yet says why. Moving, dispatching and
 * sticking cuttings are the other jobs, shown only when they apply.
 */
export default function Batch() {
  const router = useRouter();
  const toast = useToast();
  const { name, action } = useLocalSearchParams<{
    name: string;
    action?: string;
  }>();
  const allow = useSettingsStore((st) => st.settings);
  const baseUrl = useAuthStore((st) => st.baseUrl);

  const [data, setData] = useState<BatchDetail | null>(null);
  const [acts, setActs] = useState<BatchActivities | null>(null);
  const [ladder, setLadder] = useState<StageRung[] | null>(null);
  const [perf, setPerf] = useState<BatchPerformance | null>(null);
  const [stages, setStages] = useState<BatchStages | null>(null);
  const [kinds, setKinds] = useState<LogActivity[]>([]);
  const [materials, setMaterials] = useState<BatchMaterials | null>(null);
  const [stickable, setStickable] = useState<StickableLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const opened = useRef(false);

  // one form's worth of input, cleared after every save
  const [logKind, setLogKind] = useState<string | null>(null);
  const [died, setDied] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [disease, setDisease] = useState<string | null>(null);
  const [severity, setSeverity] = useState<string | null>(null);
  const [affected, setAffected] = useState("");
  const [treatment, setTreatment] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [diseaseList, setDiseaseList] = useState<
    { name: string; common_name: string }[]
  >([]);

  const [moveStage, setMoveStage] = useState<string | null>(null);
  const [moveUnit, setMoveUnit] = useState<string | null>(null);
  const [targets, setTargets] = useState<DispatchTargets | null>(null);
  const [sendQty, setSendQty] = useState("");
  const [sendTo, setSendTo] = useState<string | null>(null);
  const [sendFarm, setSendFarm] = useState<string | null>(null);
  const [stickLog, setStickLog] = useState<string | null>(null);
  const [stickQty, setStickQty] = useState("");

  const load = useCallback(
    () =>
      (async () => {
        try {
          setError(null);
          const [detail, verdicts, plan, actual, route, kindList, mats, cuts] =
            await Promise.all([
              batchDetail(String(name)),
              batchActivities(String(name)).catch(() => null),
              stagePlan(String(name)).catch(() => null),
              batchPerformance(String(name)).catch(() => null),
              batchStages(String(name)).catch(() => null),
              logActivities(String(name)).catch(() => [] as LogActivity[]),
              batchMaterials(String(name)).catch(() => null),
              stickableLogs(String(name)).catch(() => [] as StickableLog[]),
            ]);
          setData(detail);
          setActs(verdicts);
          setLadder(plan?.ladder ?? null);
          setPerf(actual);
          setStages(route);
          setKinds(kindList);
          setMaterials(mats);
          setStickable(cuts);
          setSendQty(
            (q) =>
              q || String(Number(detail.batch.available_to_dispatch) || ""),
          );
          // Opened from Home's Log activity: go straight to the form, once.
          if ((action === "log" || action === "observe") && !opened.current) {
            opened.current = true;
            if (action === "observe") setLogKind(SCOUTING);
            setJob("log");
          }
        } catch (e) {
          setError(userMessage(e, "Could not load the batch."));
        }
      })(),
    [name, action],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (job !== "log" || diseaseList.length) return;
    listDiseases()
      .then(setDiseaseList)
      .catch(() => setDiseaseList([]));
  }, [job, diseaseList.length]);

  useEffect(() => {
    if (job !== "dispatch" || targets) return;
    dispatchTargets()
      .then(setTargets)
      .catch(() => setTargets(null));
  }, [job, targets]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const b = (data?.batch ?? {}) as Record<string, unknown>;
  const done = str(b.current_stage) === "Completed";
  const verdictOf = (n: string) =>
    acts?.activities.find((a) => a.activity === n);

  // What this batch can log today: only what its protocol allows where the
  // batch is now. The next move first, then work in the current stage, then
  // catch-up for earlier stages, then what goes with any stage.
  const allActs = acts?.activities ?? [];
  const logList = allActs.filter((a) => a.allowed);
  const order = acts?.stages ?? [];
  const here = order.indexOf(str(b.current_stage));
  const rank = (a: ActivityVerdict) =>
    a.moves_to ? 0 : !a.stage ? 3 : order.indexOf(a.stage) === here ? 1 : 2;
  const logOptions: TypeaheadOption[] = [...logList]
    .sort((x, y) => rank(x) - rank(y))
    .map((a) => ({
      value: a.activity,
      label: a.activity,
      hint: a.moves_to
        ? `Moves the batch to ${a.moves_to}`
        : a.stage
          ? rank(a) === 1
            ? `${a.stage} stage (now)`
            : `${a.stage} stage (catching up)`
          : "Any stage",
    }));
  const chosen =
    logKind && logList.some((a) => a.activity === logKind) ? logKind : null;
  const chosenVerdict = chosen ? verdictOf(chosen) : undefined;
  const chosenKind = kinds.find((k) => k.name === chosen);
  const isLoss = !!chosenKind?.records_losses;
  const isRefill = !!chosenKind?.adds_plants;
  const isScout = !!chosenKind?.is_scouting || chosen === SCOUTING;
  const canLog =
    !!chosen &&
    !!chosenVerdict?.allowed &&
    (isScout
      ? !!note.trim() || toInt(affected) > 0
      : isLoss
        ? toInt(died) > 0
        : toInt(qty) > 0 || toInt(died) > 0);

  const clear = () => {
    setQty("");
    setNote("");
    setDisease(null);
    setSeverity(null);
    setAffected("");
    setTreatment("");
    setPhoto(null);
    setLogKind(null);
    setDied("");
  };

  /** Write one log, attach its photo if there is one, and come back to the batch. */
  const write = async (
    activity: string,
    fields: { qty?: number; died?: number; observe?: boolean },
  ) => {
    if (!data || busy) return;
    setBusy(true);
    try {
      const res = await addLog({
        batch: data.batch.name,
        activity,
        qtyDone: fields.qty ?? 0,
        mortality: fields.died ?? 0,
        observations: note.trim() || null,
        disease: fields.observe ? disease : null,
        severity: fields.observe ? severity : null,
        affected: fields.observe ? toInt(affected) : 0,
        treatment: fields.observe ? treatment.trim() || null : null,
      });
      if (photo) {
        try {
          await attachToDoc({
            doctype: "Daily Propagation Log",
            docname: res.name,
            uri: photo,
          });
        } catch {
          toast.notify(
            `${res.name} saved, but the photo did not upload.`,
            "info",
            5000,
          );
        }
      }
      successHaptic();
      toast.showSuccess(`Saved ${res.name}.`);
      clear();
      setJob(null);
      await load();
    } catch (e) {
      toast.showError(userMessage(e, "Could not save that."));
    } finally {
      setBusy(false);
    }
  };

  const loadUnits = useCallback(
    async (): Promise<PickerOption[]> =>
      (await warehouses()).map((r) => ({
        value: r.name,
        label: r.name,
        hint: r.is_unit ? "Propagation unit" : r.company,
        favourite: !!r.is_unit,
      })),
    [],
  );

  const doMove = async () => {
    if (!data || busy || (!moveStage && !moveUnit)) return;
    setBusy(true);
    try {
      const res = await moveBatches({
        batches: [data.batch.name],
        stage: moveStage ?? undefined,
        unit: moveUnit ?? undefined,
      });
      if (res.refused.length)
        toast.notify(res.refused[0].reason, "error", 5000);
      else {
        successHaptic();
        toast.showSuccess(`Moved to ${res.moved[0]?.stage ?? moveUnit}.`);
      }
      setJob(null);
      setMoveStage(null);
      setMoveUnit(null);
      await load();
    } catch (e) {
      toast.showError(userMessage(e, "The batch did not move."));
    } finally {
      setBusy(false);
    }
  };

  const doDispatch = async () => {
    if (!data || busy) return;
    const n = toInt(sendQty);
    if (n <= 0) {
      toast.showError("How many are going?");
      return;
    }
    setBusy(true);
    try {
      const res = await dispatchBatch({
        batch: data.batch.name,
        qty: n,
        greenhouse: sendTo ?? undefined,
        farm: sendFarm ?? undefined,
      });
      successHaptic();
      toast.notify(
        res.stock_entry
          ? `${res.dispatch} sent. Stock moved on ${res.stock_entry}.`
          : `${res.dispatch} sent.`,
        "success",
        5000,
      );
      setJob(null);
      await load();
    } catch (e) {
      toast.showError(userMessage(e, "The dispatch did not go through."));
    } finally {
      setBusy(false);
    }
  };

  const doStick = async () => {
    if (!stickLog || busy) return;
    setBusy(true);
    try {
      const res = await stickCuttings({
        log: stickLog,
        qty: toInt(stickQty) || undefined,
      });
      successHaptic();
      toast.notify(
        `${num(res.stuck)} cuttings stuck in ${res.batch}.`,
        "success",
        5000,
      );
      setJob(null);
      setStickLog(null);
      setStickQty("");
      await load();
    } catch (e) {
      toast.showError(userMessage(e, "The cuttings were not stuck."));
    } finally {
      setBusy(false);
    }
  };

  const doRequest = async () => {
    if (!data || busy) return;
    setBusy(true);
    try {
      const res = await requestMaterials(data.batch.name);
      successHaptic();
      toast.notify(
        `${res.material_request} raised for ${res.items.length} item(s).`,
        "success",
        5000,
      );
      setJob(null);
      await load();
    } catch (e) {
      toast.showError(userMessage(e, "The request was not raised."));
    } finally {
      setBusy(false);
    }
  };

  const printLabel = () => {
    if (!baseUrl || !data) return;
    const q = `doctype=${encodeURIComponent("Propagation Batch")}&name=${encodeURIComponent(data.batch.name)}&format=${encodeURIComponent("Propagation Batch Label")}`;
    Linking.openURL(`${baseUrl}/printview?${q}`).catch(() =>
      toast.showError("Could not open the label."),
    );
  };

  // The jobs this batch can take today. A tile that does not apply is not shown.
  const nextMove = logList.find((a) => a.allowed && a.moves_to);
  const tiles: { job: Job; icon: Icon; label: string; hint: string }[] = done
    ? [
        {
          job: "log",
          icon: "create-outline",
          label: "Log activity",
          hint: "What you saw",
        },
      ]
    : [
        {
          job: "log",
          icon: "create-outline",
          label: "Log activity",
          hint: nextMove
            ? `${nextMove.activity} → ${nextMove.moves_to}, losses, refill…`
            : "Counts, losses, refill, what you saw",
        },
        ...(allow.app_move_batches && stages?.next.length
          ? [
              {
                job: "move" as Job,
                icon: "arrow-forward-circle-outline" as Icon,
                label: "Move",
                hint: `Next: ${stages.next[0]}`,
              },
            ]
          : []),
        ...(allow.app_dispatch && Number(b.available_to_dispatch) > 0
          ? [
              {
                job: "dispatch" as Job,
                icon: "paper-plane-outline" as Icon,
                label: "Dispatch",
                hint: `${num(Number(b.available_to_dispatch))} ready`,
              },
            ]
          : []),
        ...(allow.app_stick_cuttings && stickable.length
          ? [
              {
                job: "stick" as Job,
                icon: "git-branch-outline" as Icon,
                label: "Stick cuttings",
                hint: `${stickable.length} cut, not stuck`,
              },
            ]
          : []),
        ...(materials && (materials.rows.length || materials.requests.length)
          ? [
              {
                job: "materials" as Job,
                icon: "cart-outline" as Icon,
                label: "Materials",
                hint: materials.outstanding.length
                  ? `${materials.outstanding.length} to request`
                  : "Requested",
              },
            ]
          : []),
      ];

  const tone = accentFor(str(b.current_stage));
  const stuckFrom = stickable.find((l) => l.name === stickLog);

  return (
    <Screen
      title={String(name)}
      leftIcon="arrow-back"
      onPressLeft={() => router.back()}
      loading={data === null && !error}
      error={error}
      onRetry={load}
      refreshing={refreshing}
      onRefresh={refresh}
    >
      {data ? (
        <>
          {/* -------------------------------------------- what it is, and its label */}
          <View style={s.head}>
            <View style={{ flex: 1 }}>
              <Text style={s.variety}>
                {str(b.variety_name) || str(b.variety) || "—"}
              </Text>
              <Text style={s.sub}>
                {[str(b.propagation_method), str(b.propagation_unit)]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <View style={s.headPills}>
                <Pill value={str(b.current_stage) || "—"} />
                <Pill
                  label="Standing"
                  value={num(Number(b.total_survived))}
                  tone="success"
                />
              </View>
            </View>
            <TouchableOpacity
              style={s.qrBox}
              onPress={() => setJob("qr")}
              activeOpacity={0.8}
              accessibilityLabel="Show the batch label"
            >
              <QRCode value={data.batch.name} size={84} />
            </TouchableOpacity>
          </View>

          {/* ------------------------------------------------------------ the jobs */}
          <View style={s.tiles}>
            {tiles.map((t) => (
              <TouchableOpacity
                key={t.job}
                style={[s.tile, { borderLeftColor: tone.fg }]}
                activeOpacity={0.8}
                onPress={() => {
                  lightHaptic();
                  setJob(t.job);
                }}
              >
                <Ionicons name={t.icon} size={26} color={colors.text} />
                <Text style={s.tileLabel}>{t.label}</Text>
                <Text style={s.tileHint} numberOfLines={1}>
                  {t.hint}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* --------------------------------------------------------- the numbers */}
          <Card title="Plants">
            <View style={s.numbers}>
              {Number(b.plants_wanted) ? (
                <Figure label="Wanted" value={Number(b.plants_wanted)} />
              ) : null}
              {Number(b.stems_needed) ? (
                <Figure label="Stems needed" value={Number(b.stems_needed)} />
              ) : null}
              <Figure
                label="Put in"
                value={
                  Number(b.total_cuttings_actual) ||
                  Number(b.total_cuttings_planned)
                }
              />
              {Number(b.total_refilled) ? (
                <Figure label="Refilled" value={Number(b.total_refilled)} />
              ) : null}
              <Figure label="Died" value={Number(b.total_mortality)} />
              <Figure label="Standing" value={Number(b.total_survived)} />
              {Number(b.total_stems_cut) ? (
                <Figure label="Stems cut" value={Number(b.total_stems_cut)} />
              ) : null}
              {Number(b.total_dispatched) ? (
                <Figure label="Dispatched" value={Number(b.total_dispatched)} />
              ) : null}
            </View>
          </Card>

          {data.expected_delivery ? (
            <Card title="Ready for the farm">
              <Text style={s.big}>
                {data.expected_delivery.days_out === 0
                  ? "Ready now"
                  : `${data.expected_delivery.date} · in ${data.expected_delivery.days_out} days`}
              </Text>
              {data.expected_delivery.overdue_in_stage ? (
                <Text style={s.late}>
                  {data.expected_delivery.overdue_in_stage} days over the time
                  expected in this stage.
                </Text>
              ) : null}
            </Card>
          ) : null}

          {perf?.stages.length || ladder?.length ? (
            <Card title="Stages: actual against the protocol">
              <View style={s.perfHead}>
                <Text style={[s.perfStage, s.perfHeadText]}>Stage</Text>
                <Text style={[s.perfCol, s.perfHeadText]}>Days</Text>
                <Text style={[s.perfCol, s.perfHeadText]}>Lost</Text>
              </View>
              {(perf?.stages ?? []).map((r) => {
                const a = accentFor(r.stage);
                return (
                  <View key={r.stage} style={s.perfRow}>
                    <View
                      style={[
                        s.dot,
                        {
                          backgroundColor: a.fg,
                          borderColor: r.current ? a.fg : "transparent",
                        },
                      ]}
                    />
                    <Text
                      style={[s.perfStage, r.current ? s.rungNow : null]}
                      numberOfLines={1}
                    >
                      {r.stage}
                    </Text>
                    <Text
                      style={[
                        s.perfCol,
                        r.days_over ? { color: colors.error } : null,
                      ]}
                    >
                      {r.days}
                      {r.expected_days ? ` / ${r.expected_days}` : ""}
                    </Text>
                    <Text
                      style={[
                        s.perfCol,
                        r.loss_over ? { color: colors.error } : null,
                      ]}
                    >
                      {r.loss_pct}%
                      {r.expected_loss_pct ? ` / ${r.expected_loss_pct}%` : ""}
                    </Text>
                  </View>
                );
              })}
              {(ladder ?? [])
                .filter((r) => r.state === "ahead")
                .map((r) => (
                  <View key={r.stage} style={s.perfRow}>
                    <View
                      style={[
                        s.dot,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: "transparent",
                        },
                      ]}
                    />
                    <Text style={[s.perfStage, s.rungAhead]} numberOfLines={1}>
                      {r.stage}
                    </Text>
                    <Text style={[s.perfCol, s.rungAhead]}>
                      {r.expected_days ? `— / ${r.expected_days}` : "—"}
                    </Text>
                    <Text style={[s.perfCol, s.rungAhead]}>—</Text>
                  </View>
                ))}
              {perf?.survival_pct != null ? (
                <Text style={s.perfFoot}>
                  {perf.survival_pct}% standing of what went in
                  {perf.expected_survival_pct != null
                    ? `, against ${perf.expected_survival_pct}% the protocol expects by now`
                    : ""}
                  .
                </Text>
              ) : null}
            </Card>
          ) : null}

          {data.logs?.length ? (
            <Card title={`What was recorded (${data.logs.length})`}>
              {[...data.logs]
                .reverse()
                .slice(0, 25)
                .map((l) => (
                  <View key={l.name} style={s.logRow}>
                    <Text style={s.logDate}>{l.log_date}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={s.logActivity}>{l.activity_type}</Text>
                      {l.observations ? (
                        <Text style={s.logNote} numberOfLines={2}>
                          {l.observations}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={s.logQty}>
                      {l.qty_done_today ? num(l.qty_done_today) : ""}
                      {l.mortality_today ? ` −${num(l.mortality_today)}` : ""}
                    </Text>
                  </View>
                ))}
            </Card>
          ) : null}

          {data.dispatches?.length ? (
            <Card title={`Dispatched (${data.dispatches.length})`}>
              {data.dispatches.map((d, i) => (
                <View key={str(d.name) || i} style={s.logRow}>
                  <Text style={s.logDate}>{str(d.dispatch_date)}</Text>
                  <Text style={[s.logActivity, { flex: 1 }]}>
                    {str(d.target_greenhouse) ||
                      str(d.farm) ||
                      str(d.customer) ||
                      "—"}
                  </Text>
                  <Text style={s.logQty}>
                    {num(Number(d.qty_dispatched) || 0)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      {/* -------------------------------------------------------------- the forms */}
      <Sheet
        open={job === "qr"}
        title={data?.batch.name ?? ""}
        onClose={() => setJob(null)}
      >
        <View style={s.qrBig}>
          {data ? <QRCode value={data.batch.name} size={240} /> : null}
        </View>
        <Text style={s.qrText}>{str(b.variety_name) || str(b.variety)}</Text>
        <Button
          label="Print the label"
          onPress={printLabel}
          iconLeft="print-outline"
          variant="outline"
        />
      </Sheet>

      <Sheet
        open={job === "log"}
        title="Log activity"
        onClose={() => setJob(null)}
      >
        {order.length ? (
          <View style={s.ladderLine}>
            {order.map((st, i) => (
              <Text
                key={st}
                style={[
                  s.ladderStep,
                  i === here ? s.ladderHere : i < here ? s.ladderDone : null,
                ]}
              >
                {st}
                {i < order.length - 1 ? "  →  " : ""}
              </Text>
            ))}
          </View>
        ) : null}
        <TypeaheadField
          label="Activity"
          value={chosen}
          options={logOptions}
          onChange={setLogKind}
          placeholder={
            logOptions.length
              ? "Type an activity, e.g. losses"
              : "Nothing to log on this batch now"
          }
        />
        {chosenVerdict && !chosenVerdict.allowed ? (
          <Why
            text={`${chosenVerdict.reason ?? ""}${chosenVerdict.next_allowed_on ? ` Next on ${chosenVerdict.next_allowed_on}.` : ""}`}
          />
        ) : chosen ? (
          <>
            {chosenVerdict?.moves_to ? (
              <Text style={s.moveNote}>
                Saving this moves the batch into {chosenVerdict.moves_to}.
              </Text>
            ) : null}
            {isScout ? null : isLoss ? (
              <LabeledInput
                label="Plants that died"
                value={died}
                onChangeText={setDied}
                keyboardType="number-pad"
                placeholder="0"
              />
            ) : isRefill ? (
              <LabeledInput
                label="Plants put back"
                value={qty}
                onChangeText={setQty}
                keyboardType="number-pad"
                placeholder="0"
              />
            ) : (
              <View style={s.pair}>
                <View style={{ flex: 1 }}>
                  <LabeledInput
                    label="How many"
                    value={qty}
                    onChangeText={setQty}
                    keyboardType="number-pad"
                    placeholder="0"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <LabeledInput
                    label="Died"
                    value={died}
                    onChangeText={setDied}
                    keyboardType="number-pad"
                    placeholder="0"
                  />
                </View>
              </View>
            )}
            <LabeledInput
              label={isScout ? "What you saw" : "Note"}
              value={note}
              onChangeText={setNote}
              placeholder={
                isScout
                  ? "Health, pests, disease, the conditions"
                  : isLoss
                    ? "Why they died"
                    : "Optional"
              }
              multiline
            />
            {isScout ? (
              <>
                <Text style={s.fieldLabel}>Disease, if any</Text>
                <View style={s.chips}>
                  {diseaseList.map((d) => (
                    <Chip
                      key={d.name}
                      label={d.common_name}
                      on={d.name === disease}
                      onPress={() =>
                        setDisease(d.name === disease ? null : d.name)
                      }
                    />
                  ))}
                </View>
                {disease ? (
                  <>
                    <View style={s.chips}>
                      {["Low", "Medium", "High"].map((v) => (
                        <Chip
                          key={v}
                          label={v}
                          on={v === severity}
                          onPress={() => setSeverity(v)}
                        />
                      ))}
                    </View>
                    <LabeledInput
                      label="Plants affected"
                      value={affected}
                      onChangeText={setAffected}
                      keyboardType="number-pad"
                      placeholder="0"
                    />
                    <LabeledInput
                      label="Treatment"
                      value={treatment}
                      onChangeText={setTreatment}
                      placeholder="What was sprayed, if anything"
                    />
                  </>
                ) : null}
              </>
            ) : null}
            <PhotoCapture
              label="Photo"
              hint="Optional"
              uri={photo}
              onCapture={setPhoto}
              onClear={() => setPhoto(null)}
            />
            <Button
              label="Save the log"
              loading={busy}
              disabled={!canLog}
              onPress={() =>
                write(chosen, {
                  qty: isLoss || isScout ? 0 : toInt(qty),
                  died: isRefill || isScout ? 0 : toInt(died),
                  observe: isScout,
                })
              }
            />
          </>
        ) : (
          <Text style={s.logNote}>Nothing can be logged on this batch.</Text>
        )}
      </Sheet>

      <Sheet open={job === "move"} title="Move" onClose={() => setJob(null)}>
        <View style={s.chips}>
          {(stages?.next ?? []).map((st) => (
            <Chip
              key={st}
              label={st}
              on={moveStage === st}
              onPress={() => setMoveStage(st)}
            />
          ))}
        </View>
        <PickerField
          label="And into"
          value={moveUnit}
          placeholder="Leave where it is"
          load={loadUnits}
          onChange={setMoveUnit}
        />
        <Button
          label={moveStage ? `Move to ${moveStage}` : "Move"}
          onPress={doMove}
          loading={busy}
          disabled={!moveStage && !moveUnit}
        />
      </Sheet>

      <Sheet
        open={job === "dispatch"}
        title="Dispatch"
        onClose={() => setJob(null)}
      >
        <LabeledInput
          label="How many"
          value={sendQty}
          onChangeText={setSendQty}
          keyboardType="number-pad"
          helperText={`${num(Number(b.available_to_dispatch) || 0)} ready`}
        />
        <PickerField
          label="Farm"
          value={sendFarm}
          placeholder="Where it is going"
          load={async () =>
            (targets?.farms ?? []).map((f) => ({
              value: f.name,
              label: f.farm_name ?? f.name,
              hint: f.company,
            }))
          }
          onChange={setSendFarm}
        />
        <PickerField
          label="Greenhouse"
          value={sendTo}
          placeholder="Which house it lands in"
          load={async () =>
            (targets?.greenhouses ?? []).map((g) => ({
              value: g.name,
              label: g.name,
              hint: g.company,
            }))
          }
          onChange={setSendTo}
        />
        <Button
          label="Send them"
          onPress={doDispatch}
          loading={busy}
          iconLeft="paper-plane-outline"
        />
      </Sheet>

      <Sheet
        open={job === "stick"}
        title="Stick cuttings"
        onClose={() => setJob(null)}
      >
        <View style={s.chips}>
          {stickable.map((l) => (
            <Chip
              key={l.name}
              label={`${l.log_date} · ${num(l.qty_done_today)} stems`}
              on={stickLog === l.name}
              onPress={() => {
                setStickLog(l.name);
                setStickQty(String(l.qty_done_today || ""));
              }}
            />
          ))}
        </View>
        {stickLog ? (
          <LabeledInput
            label="Cuttings stuck"
            value={stickQty}
            onChangeText={setStickQty}
            keyboardType="number-pad"
            helperText={`${num(stuckFrom?.qty_done_today ?? 0)} stems cut`}
          />
        ) : null}
        <Button
          label="Stick them"
          onPress={doStick}
          loading={busy}
          disabled={!stickLog}
          iconLeft="git-branch-outline"
        />
      </Sheet>

      <Sheet
        open={job === "materials"}
        title="Materials"
        onClose={() => setJob(null)}
      >
        {(materials?.rows ?? []).map((m) => (
          <View key={m.item_code} style={s.logRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.logActivity}>{m.item_name || m.item_code}</Text>
              <Text style={s.logNote}>
                {num(m.needed)} needed · {num(m.requested)} requested ·{" "}
                {num(m.issued)} issued{m.uom ? ` ${m.uom}` : ""}
              </Text>
            </View>
          </View>
        ))}
        {(materials?.requests ?? []).map((r) => (
          <Text key={r.name} style={s.logNote}>
            {r.name} · {r.status || (r.docstatus ? "Submitted" : "Draft")}
          </Text>
        ))}
        {allow.app_request_materials && materials?.outstanding.length ? (
          <Button
            label={`Request ${materials.outstanding.length} item(s)`}
            onPress={doRequest}
            loading={busy}
            iconLeft="cart-outline"
            style={{ marginTop: spacing.md }}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View style={s.figure}>
      <Text style={s.figureValue}>{num(value)}</Text>
      <Text style={s.figureLabel}>{label}</Text>
    </View>
  );
}

function Chip({
  label,
  on,
  off,
  onPress,
}: {
  label: string;
  on?: boolean;
  off?: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[s.chip, on ? s.chipOn : null]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {off ? (
        <Ionicons
          name="lock-closed"
          size={11}
          color={on ? colors.textOnPrimary : colors.textMuted}
        />
      ) : null}
      <Text
        style={[
          s.chipText,
          on ? s.chipTextOn : null,
          off && !on ? s.chipTextOff : null,
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function Why({ text }: { text: string }) {
  return (
    <View style={s.blocked}>
      <Ionicons
        name="information-circle-outline"
        size={16}
        color={colors.root}
      />
      <Text style={s.blockedText}>{text}</Text>
    </View>
  );
}

function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal
      visible={open}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={s.backdrop}>
        <SafeAreaView style={s.sheet} edges={["bottom"]}>
          <View style={s.sheetHead}>
            <Text style={s.sheetTitle}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
          <ScrollView
            contentContainerStyle={s.sheetBody}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const num = (n: number | undefined | null): string =>
  n ? Math.round(n).toLocaleString() : "0";
const toInt = (v: string): number => {
  const n = parseInt((v || "").replace(/[^0-9]/g, ""), 10);
  return Number.isNaN(n) ? 0 : n;
};

const s = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  variety: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  sub: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 2,
  },
  headPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  qrBox: {
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
  },
  qrBig: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    backgroundColor: "#FFFFFF",
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  qrText: {
    textAlign: "center",
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  tile: {
    width: "48.5%",
    minHeight: 96,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    justifyContent: "flex-end",
  },
  tileLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: colors.text,
    marginTop: spacing.sm,
  },
  tileHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  numbers: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  figure: { minWidth: 88 },
  figureValue: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  figureLabel: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  big: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.md,
    color: colors.text,
  },
  late: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.warning,
    marginTop: spacing.xs,
  },
  rung: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 5,
  },
  perfHead: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingLeft: 18,
    marginBottom: spacing.xs,
  },
  perfHeadText: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  perfRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  perfStage: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  perfCol: {
    width: 82,
    textAlign: "right",
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.text,
  },
  perfFoot: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 3 },
  rungName: {
    flex: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  rungNow: { fontFamily: fontFamily.semiBold },
  rungAhead: { color: colors.textMuted },
  rungDays: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  chipOn: { backgroundColor: colors.primary },
  chipText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.primary,
  },
  chipTextOn: { color: colors.textOnPrimary },
  chipTextOff: { color: colors.textMuted },
  ladderLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: spacing.md,
  },
  ladderStep: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
  ladderDone: { color: colors.textSecondary },
  ladderHere: { fontFamily: fontFamily.bold, color: colors.primary },
  blocked: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.rootSoft,
    marginBottom: spacing.md,
  },
  blockedText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.root,
    lineHeight: 19,
  },
  fieldLabel: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.sm,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  moveNote: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.text,
    marginBottom: spacing.md,
  },
  pair: { flexDirection: "row", gap: spacing.sm },
  logRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  logDate: {
    width: 76,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.text,
  },
  logActivity: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  logNote: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    lineHeight: 15,
  },
  logQty: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xs,
    color: colors.text,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    minHeight: "45%",
    maxHeight: "92%",
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: fontSize.lg,
    color: colors.text,
  },
  sheetBody: { padding: spacing.lg, paddingBottom: spacing.xxl },
});
