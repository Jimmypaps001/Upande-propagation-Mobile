import { create } from 'zustand';
import { settings as fetchSettings, type PropagationSettings } from '@/src/services/model-api';

/**
 * What Propagation Settings switches on, read from the server.
 *
 * Until it has been read -- or if it cannot be -- everything is treated as on:
 * the server refuses a switched-off call anyway and says why, so hiding a
 * button the server would have allowed is the only real harm, and that is the
 * one this avoids.
 */
const ALL_ON: PropagationSettings = {
  plan_source: 'Both',
  use_plants_wanted: true,
  allow_refills: true,
  next_stage_count_moves: true,
  link_consignments_to_plans: true,
  materials_from_bom: true,
  require_protocol: false,
  app_new_consignment: true,
  app_new_batch: true,
  app_move_batches: true,
  app_stick_cuttings: true,
  app_request_materials: true,
  app_dispatch: true,
  default_company: null,
  default_propagation_unit: null,
  default_route: null,
  default_request_type: null,
  default_issue_warehouse: null,
  default_expense_account: null,
  max_backdate_days: 0,
};

interface SettingsState {
  loaded: boolean;
  settings: PropagationSettings;
  load: () => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  loaded: false,
  settings: ALL_ON,
  async load() {
    try {
      const s = await fetchSettings();
      set({ loaded: true, settings: { ...ALL_ON, ...s } });
    } catch {
      set({ loaded: true });
    }
  },
}));
