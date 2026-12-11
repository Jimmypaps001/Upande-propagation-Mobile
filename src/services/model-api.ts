/**
 * The propagation model as the server holds it: stages, activities, protocols,
 * a batch's materials, and what Propagation Settings switches on.
 *
 * Nothing here is a list of the phone's own. Which stages a batch passes
 * through, which counts can be logged on it and which options a field offers
 * are set up on the desk -- per crop, per route, per protocol -- and read here,
 * so a route added on the desk is on the phone the moment it is saved.
 */
import { api } from './api';
import { propGet, propPost } from './batches-api';

// ------------------------------------------------------------------ settings
export interface PropagationSettings {
  /** Where plans come from: 'Both' | 'Production Planning' | 'Seedling Requests'. */
  plan_source: string | null;
  use_plants_wanted: boolean;
  allow_refills: boolean;
  next_stage_count_moves: boolean;
  link_consignments_to_plans: boolean;
  materials_from_bom: boolean;
  require_protocol: boolean;
  app_new_consignment: boolean;
  app_new_batch: boolean;
  app_move_batches: boolean;
  app_stick_cuttings: boolean;
  app_request_materials: boolean;
  app_dispatch: boolean;
  default_company: string | null;
  default_propagation_unit: string | null;
  default_route: string | null;
  default_request_type: string | null;
  default_issue_warehouse: string | null;
  default_expense_account: string | null;
  max_backdate_days: number;
}

export function settings(): Promise<PropagationSettings> {
  return propGet<PropagationSettings>('settings');
}

// -------------------------------------------------------- stages, activities
/** Every stage in the order screens list them, ending with Completed. */
export function stageOrder(): Promise<string[]> {
  return propGet<string[]>('stage_order');
}

export interface BatchStages {
  current: string | null;
  /** The stages this batch's route goes through, in order. */
  sequence: string[];
  /** The stages it can still move to. */
  next: string[];
}

export function batchStages(batch: string): Promise<BatchStages> {
  return propGet<BatchStages>('batch_stages', { batch });
}

export interface LogActivity {
  name: string;
  starts_count: number;
  always_allowed: number;
  is_scouting: number;
  records_losses: number;
  adds_plants: number;
}

/** Activities that can be logged -- on a batch, only those its route uses. */
export function logActivities(batch?: string): Promise<LogActivity[]> {
  return propGet<LogActivity[]>('log_activities', batch ? { batch } : {});
}

/** A Select field's options, straight from the doctype. */
export function fieldOptions(doctype: string, fieldname: string): Promise<string[]> {
  return propGet<string[]>('field_options', { doctype, fieldname });
}

// ----------------------------------------------------------------- protocols
export interface ProtocolRow {
  name: string;
  variety: string;
  variety_name: string | null;
  crop_type: string | null;
  route: string | null;
  farm: string | null;
  status: string | null;
  effective_from: string | null;
  total_weeks: number | null;
  survival_pct: number | null;
  arrives_as: string | null;
}

export interface ProtocolStage {
  stage: string;
  weeks: number;
  loss_pct: number;
  counted_by: string | null;
  can_dispatch: number;
  plants_per_sqm: number;
}

export interface ProtocolDetail extends ProtocolRow {
  eyes_per_stem: number | null;
  grade_a_pct: number | null;
  grade_b_pct: number | null;
  cull_pct: number | null;
  rooting_hormone: string | null;
  hormone_concentration: string | null;
  rooting_medium: string | null;
  cost_per_plant: number | null;
  rootstock_variety: string | null;
  stages: ProtocolStage[];
}

export function protocols(args: { variety?: string; cropType?: string } = {}): Promise<ProtocolRow[]> {
  const params: Record<string, unknown> = {};
  if (args.variety) params.variety = args.variety;
  if (args.cropType) params.crop_type = args.cropType;
  return propGet<ProtocolRow[]>('protocols', params);
}

export function protocol(name: string): Promise<ProtocolDetail> {
  return propGet<ProtocolDetail>('protocol', { name });
}

export interface OrderInput {
  item_code: string;
  item_name: string | null;
  uom: string | null;
  qty: number;
  warehouse: string | null;
}

export interface WhatToOrder {
  plants: number;
  put_in: number;
  stems: number;
  bom: string | null;
  inputs: OrderInput[];
}

/** For this many plants ready for the farm: what goes in, the stems, every input. */
export function whatToOrder(protocolName: string, plants: number): Promise<WhatToOrder> {
  return propGet<WhatToOrder>('what_to_order', { protocol: protocolName, plants });
}

// ----------------------------------------------------------------- materials
export interface MaterialRow {
  item_code: string;
  item_name: string | null;
  uom: string | null;
  warehouse: string | null;
  needed: number;
  requested: number;
  issued: number;
  amount: number;
}

export interface BatchMaterials {
  rows: MaterialRow[];
  requests: {
    name: string;
    material_request_type: string;
    status: string | null;
    docstatus: number;
    transaction_date: string | null;
  }[];
  outstanding: { item_code: string; item_name: string | null; uom: string | null; qty: number }[];
}

export function batchMaterials(batch: string): Promise<BatchMaterials> {
  return propGet<BatchMaterials>('batch_materials', { batch });
}

export interface RequestedMaterials {
  material_request: string;
  docstatus: number;
  items: { item_code: string; qty: number }[];
}

/** Raise and save a Material Request for what the batch still has to ask for. */
export function requestMaterials(batch: string, requestType?: string): Promise<RequestedMaterials> {
  return propPost<RequestedMaterials>('request_materials', {
    batch,
    request_type: requestType ?? undefined,
    save: 1,
  });
}

// --------------------------------------------------------- motherstock cuts
export interface StickableLog {
  name: string;
  log_date: string;
  qty_done_today: number;
}

/** A motherstock's cutting logs whose stems are not stuck yet. */
export function stickableLogs(batch: string): Promise<StickableLog[]> {
  return propGet<StickableLog[]>('stickable_logs', { batch });
}

export interface StuckCuttings {
  batch: string;
  protocol: string | null;
  route: string | null;
  stage: string | null;
  stuck: number;
  from: string;
}

/** Stick a cutting log's stems as their own rooting batch. */
export function stickCuttings(input: { log: string; qty?: number; startDate?: string }): Promise<StuckCuttings> {
  return propPost<StuckCuttings>('stick_cuttings', {
    log: input.log,
    qty: input.qty ?? undefined,
    start_date: input.startDate ?? undefined,
  });
}

// ------------------------------------------------- stock, requests, plans
export type ProtocolDoc = ProtocolDetail;

export interface PlanRow {
  name: string;
  variety: string | null;
  farm: string | null;
  season: string | null;
  status: string | null;
  propagation_unit: string | null;
  /** The farm's company: the business unit the plan belongs to. */
  company?: string | null;
  variety_name?: string | null;
  /** Work recorded against the plan: any batch, weekly count or arrival. Absent on an older server. */
  started?: boolean;
  batches?: number;
  counts?: number;
  arrivals?: number;
  last_activity?: string | null;
}

export const motherStock = () => propGet<Record<string, unknown>>('mother_stock');
export const seedlingRequests = () => propGet<Record<string, unknown>>('seedling_requests');
export const newSeedlingRequest = (input: {
  requiredBy: string;
  priority?: string;
  farm?: string;
  reason?: string;
  items: { variety: string; qty: number }[];
}) =>
  propPost<{ name: string; status: string }>('new_seedling_request', {
    required_by_date: input.requiredBy,
    priority: input.priority || undefined,
    farm: input.farm || undefined,
    reason: input.reason || undefined,
    items: JSON.stringify(input.items),
  });
export const propagationPlans = () => propGet<PlanRow[]>('propagation_plans');

/** One document as the server holds it (permission-checked there). */
export async function getDoc<T = Record<string, unknown>>(doctype: string, name: string): Promise<T> {
  const res = await api<{ message?: T }>({
    method: 'GET',
    url: '/api/method/frappe.client.get',
    params: { doctype, name },
  });
  if (!res.message) throw new Error('The server returned nothing.');
  return res.message;
}

// ------------------------------------------------------------------ on plan?
export interface Verdict {
  /** 'on plan' | 'short' | 'ahead' | 'waiting' */
  status: string;
  by: number;
  pct: number | null;
}

export interface PlanArrival {
  week: string | null;
  form: string | null;
  source: string | null;
  ordered: number;
  arrived: number;
  state: string | null;
  days_late: number;
  planned_plants: number;
  projected_plants: number;
  to_farm_week: string | null;
  due: boolean;
}

export interface PlanFarmWeek extends Verdict {
  week: string;
  promised: number;
  projected: number;
  delivered: number;
}

export interface PlanStatus {
  plan: string;
  variety: string | null;
  farm: string | null;
  unit: string | null;
  season: string | null;
  status: string | null;
  /** As of today: the deliveries already due, and what they will make. */
  verdict: Verdict;
  season_verdict: Verdict;
  totals: {
    ordered: number;
    arrived: number;
    promised: number;
    projected: number;
    delivered: number;
    lost: number;
    survival_so_far_pct: number | null;
  };
  arrivals: PlanArrival[];
  farm_weeks: PlanFarmWeek[];
}

export interface OpenRequest {
  name: string;
  farm: string | null;
  required_by_date: string | null;
  priority: string | null;
  status: string | null;
  total_qty_requested: number;
  total_qty_dispatched: number;
  outstanding: number;
  overdue: boolean;
}

export interface IncomingItem {
  /** 'Delivery' from production planning, 'Request' from a farm's seedling request. */
  kind: 'Delivery' | 'Request';
  date: string | null;
  week: string | null;
  variety?: string | null;
  farm: string | null;
  form?: string | null;
  source?: string | null;
  units?: number;
  plants: number;
  to_farm_week?: string | null;
  late: boolean;
  plan?: string;
  request?: string;
  priority?: string | null;
  varieties?: { variety: string; qty: number }[];
}

export interface OnPlan {
  source: string;
  plans: PlanStatus[];
  requests: OpenRequest[];
  incoming: IncomingItem[];
}

/** From what has arrived: what will reach the farm against the plan; what is coming; open requests. */
export function onPlan(): Promise<OnPlan> {
  return propGet<OnPlan>('on_plan');
}

// ---------------------------------------------------- actual vs protocol
export interface StageActual {
  stage: string;
  current: boolean;
  start: string;
  end: string | null;
  days: number;
  expected_days: number;
  days_over: number;
  entered: number;
  exited: number;
  died: number;
  refilled: number;
  loss_pct: number;
  expected_loss_pct: number;
  loss_over: number;
}

export interface BatchPerformance {
  batch: string;
  variety: string | null;
  plan: string | null;
  stages: StageActual[];
  put_in: number;
  standing: number;
  survival_pct: number | null;
  expected_survival_pct: number | null;
  days_so_far: number;
}

export function batchPerformance(batch: string): Promise<BatchPerformance> {
  return propGet<BatchPerformance>('batch_performance', { batch });
}

export interface SurvivalRow {
  batches: number;
  put_in: number;
  standing: number;
  expected_standing: number;
  survival_pct: number | null;
  expected_survival_pct: number | null;
}

export interface UnitPerformance {
  batches: number;
  since: string;
  to: string;
  put_in: number;
  standing: number;
  expected_standing: number;
  died: number;
  expected_died: number;
  survival_pct: number | null;
  expected_survival_pct: number | null;
  stages: {
    stage: string;
    batches: number;
    avg_days: number | null;
    expected_days: number | null;
    loss_pct: number;
    expected_loss_pct: number;
    died: number;
  }[];
  varieties: (SurvivalRow & { variety: string })[];
  crops: (SurvivalRow & { crop: string })[];
  late: { batch: string; variety: string | null; stage: string; days: number; expected_days: number; days_over: number }[];
  options: { crops: string[]; varieties: string[]; routes: string[]; stages: string[] };
}

export interface PerformanceFilters {
  months?: number;
  from_date?: string | null;
  to_date?: string | null;
  crop?: string | null;
  variety?: string | null;
  route?: string | null;
  stage?: string | null;
  raised_for?: string | null;
  state?: string | null;
}

export function performance(filters: PerformanceFilters = {}): Promise<UnitPerformance> {
  const args: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(filters)) if (v !== null && v !== undefined && v !== '') args[k] = v;
  return propGet<UnitPerformance>('performance', args);
}
