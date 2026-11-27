import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

type OtaExtra = { expoClient?: { version?: string }; appVersion?: string };
const otaExtra = (Updates.manifest as { extra?: OtaExtra } | null)?.extra;

/**
 * The running version. Under an OTA bundle that is the bundle's own, read from
 * its manifest: bundles published before `extra.expoClient` was added leave
 * `Constants.expoConfig` reporting the APK's version.
 */
export const APP_VERSION: string =
  otaExtra?.expoClient?.version ?? otaExtra?.appVersion ?? Constants.expoConfig?.version ?? '0.0.0';

/** The app's own name (app.json `name`), shown beside its version. */
export const APP_NAME: string = Constants.expoConfig?.name ?? 'Upande Propagation';

/** Version of the installed APK (the native build), which OTA updates never change. */
export const INSTALLED_APK_VERSION: string = Constants.nativeAppVersion ?? APP_VERSION;
/** Android versionCode of the installed APK. */
export const INSTALLED_APK_BUILD: string | null = Constants.nativeBuildVersion ?? null;
