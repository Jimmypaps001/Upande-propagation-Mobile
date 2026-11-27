/**
 * The propagation model as the server defines it: stages and activities per
 * route, protocols, batch materials, mother stock, seedling requests, plans and
 * every Select field's options. Nothing here keeps its own list -- each choice
 * the phone offers is one the server sent, so it is always one it accepts.
 */
import { api } from './api';
import { propGet, propPost } from './batches-api';

export interface BatchStages {
  current: string | null;
  sequence: string[];
  next: string[];
}

export interface LogActivity {
  name: string;
  starts_count: number;
  always_allowed: number;
  is_scouting: number;
  records_losses: number;
  adds_plants: number;
}

export interface ProtocolRow {
  name: string;
  variety: string | null;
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
  plants_per_sqm?: number;
}

export interface ProtocolDoc extends ProtocolRow {
  stages: ProtocolStage[];
  [k: string]: unknown;
}

export interface PlanRow {
  name: string;
  variety: string | null;
  farm: string | null;
  season: string | null;
  status: string | null;
  propagation_unit: string | null;
}

export const stageOrder = () => propGet<string[]>('stage_order');
export const batchStages = (batch: string) => propGet<BatchStages>('batch_stages', { batch });
export const logActivities = (batch?: string) =>
  propGet<LogActivity[]>('log_activities', batch ? { batch } : {});
export const batchMaterials = (batch: string) =>
  propGet<{ requests: Record<string, unknown>[]; outstanding: Record<string, unknown>[] }>('batch_materials', {
    batch,
  });
export const requestMaterials = (batch: string) => propPost<Record<string, unknown>>('request_materials', { batch });
export const protocols = (variety?: string) => propGet<ProtocolRow[]>('protocols', variety ? { variety } : {});
export const protocol = (name: string) => propGet<ProtocolDoc>('protocol', { name });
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
export const fieldOptions = (doctype: string, fieldname: string) =>
  propGet<string[]>('field_options', { doctype, fieldname });
export const stickCuttings = (log: string, qty?: number) =>
  propPost<Record<string, unknown>>('stick_cuttings', qty ? { log, qty } : { log });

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

export const stickableLogs = (batch: string) =>
  propGet<{ name: string; log_date: string; qty_done_today: number }[]>('stickable_logs', { batch });
