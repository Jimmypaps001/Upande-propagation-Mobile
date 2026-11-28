# Upande Propagation (mobile)

The propagation unit's phone app: batches on the bench and their daily logs, arrivals checked in, plants moved and
dispatched, seedling requests, protocols, mother stock and reports.

The app keeps no data and no lists of its own. Every stage, activity, form, priority and record event it offers comes
from the server, so a choice made on the phone is always one the server accepts.

## What it talks to

Everything lands on the **`upande_propagation`** Frappe app
([Jimmypaps001/upande-propagation](https://github.com/Jimmypaps001/upande-propagation), branch `wilfred`), through
`upande_propagation.mobile.api`. No Server Scripts: a method name maps straight to a path.

| Screen | Server |
| --- | --- |
| Server, Sign in | `/api/method/ping`, `/api/method/login`, `frappe.auth.get_logged_user` |
| Home (KPIs) | `unit_overview`, `consignments` |
| Configure station | `propagation_units` (Warehouses flagged as propagation units) |
| Unit | `propagation_units`, `unit_overview` |
| Batches, batch detail | `batches`, `batch_detail`, `batch_stages`, `log_activities`, `batch_activities`, `add_log`, `move_batches`, `record_mortality`, `dispatch_batch`, `batch_materials`, `request_materials`, `stickable_logs`, `stick_cuttings` |
| Arrivals | `consignments`, `consignment_detail`, `new_consignment`, `check_consignment`, `create_batch` |
| Scan | `scan` (camera only) |
| Propagation | `batches`, `add_log`, `seedling_requests`, `new_seedling_request` |
| Plans, Record | `propagation_plans`; a record is a submitted Summer Flower Propagation Actual (`frappe.client.insert` / `submit`) |
| Protocol | `protocols`, `protocol` (Propagation Protocol with its stages and route) |
| Motherstock | `mother_stock` (Mother Blocks and budwood) |
| Reports | `reports` (between two dates) |
| Choices everywhere | `stage_order`, `field_options` (a doctype's Select options) |
| Settings | `frappe.utils.change_log.get_versions` |
| Devices | `upande_quality.mobile.mobile_app.register_install` / `installs` (the shared Upande device register) |

Plans and Record show nothing on a site that does not keep Summer Flower Propagation Plans.

## Running it

Needs Node 22 and Expo SDK 58. Expo Go must be the SDK 58 build.

```bash
npm install                      # runs patch-package (expo-updates, expo-router)
npm start                        # scan the QR with Expo Go
npm run typecheck
npm run lint
npm test                         # versioning rules
```

On first launch the app asks for the server (`erp.upande.com`, or a LAN address such as `10.169.18.204:8000`; http and
https are both tried), then for the email and password. The propagation unit is set under **Configure station** in
the sidebar.

## Layout

```
app/
  _layout.tsx           fonts, boot screen, server/sign-in gate, the stack, update provider
  server.tsx, login.tsx  server address, then sign-in
  (drawer)/             the sidebar; its pages and the tabs
    (tabs)/             Home, Record, Plans
    unit, batches, propagation, arrival, scan, reports, protocol, motherstock, settings
  batch/[name].tsx      one batch: logs, moves, losses, dispatch, materials, stick cuttings
  arrival/              record and check in a delivery
  plan/[name].tsx       one propagation plan
  record/[event].tsx    one recorded event
  configure-station.tsx company and propagation unit
  devices.tsx           the device register
src/
  theme.ts              Upande design tokens
  components/           Screen, Card, Button, fields (text, date, date range, picker), Dialog, Skeleton
  services/             http and session, the server calls (model-api, batches-api, operations-api)
  stores/               auth, network, unit
  updates/              OTA and in-app APK updates
  devices/              the device register
```

## Building and releasing

CI is ported from the packhouse app. A pull request runs lint, typecheck and the versioning rules and assembles a debug
APK. A merge advances the version one odometer step and ships it:

- **x.y.z patch** — a JS bundle on GitHub Pages (`gh-pages`, `ota/android/<runtime>/manifest.json`); installed APKs of
  that runtime apply it on their next opening.
- **x.y.0** — a signed APK on a GitHub Release, which installed apps find, download and offer from Settings.

A change of Expo SDK always ships as an APK. See `docs/RELEASING.md`, and `scripts/setup-signing.sh` for the keystore.
GitHub Pages has to be enabled for the repository, serving the `gh-pages` branch.

All of it runs for the repository's default branch (`main`): pull requests into it are checked, merges into it are
released. **Publish OTA** (`.github/workflows/ota.yml`) re-publishes the current version's JS bundle by hand, with no
version bump and no APK.
