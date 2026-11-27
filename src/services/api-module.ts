/**
 * The server app module every endpoint of this app lives in.
 *
 * Unlike Post Harvest, nothing here is a site Server Script: the endpoints are
 * whitelisted Python in the upande_propagation Frappe app, so there is no
 * script-routing table and a method name maps straight to a path.
 *
 * One module answers every call -- the plan, the protocol, the arrivals, the
 * batches and their logs. mobile/api.py is the face the server shows the phone,
 * so a refactor behind it needs no app release.
 */
export const API_MODULE = 'upande_propagation.mobile.api';

/** Batches answer on the same module; kept as its own name for the services that use it. */
export const BATCH_MODULE = API_MODULE;

/** `/api/method/...` path and the routing args for `module.function`. */
export function endpoint(method: string): { path: string; args: Record<string, string> } {
  // A dotted path that already names a module is taken as given, so a caller
  // can reach frappe's own endpoints (login, client.get_list) the same way.
  if (method.includes('.') && !method.startsWith('planning.')) {
    return { path: `/api/method/${method}`, args: {} };
  }
  return { path: `/api/method/${API_MODULE}.${method.replace(/^planning\./, '')}`, args: {} };
}
