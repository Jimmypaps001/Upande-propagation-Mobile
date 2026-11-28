import { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { showDialog } from '@/src/components/Dialog';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import { useOpenMenu } from '@/src/hooks/useOpenMenu';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { Card } from '@/src/components/Card';
import { api } from '@/src/services/api';
import { useAuthStore } from '@/src/stores/authStore';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';
import { ApkUpdateSection } from '@/src/updates/ApkUpdateSection';
import { compareVersions } from '@/src/updates/releases';
import { useApkUpdate } from '@/src/updates/UpdateProvider';
import { APP_VERSION } from '@/src/updates/version';
import { getInstallId, getRegisteredRowId } from '@/src/devices/install-register';

/** Apps on the connected site worth showing, in order. */
const SHOWN_APPS: [string, string][] = [
  ['frappe', 'Frappe Framework'],
  ['erpnext', 'ERPNext'],
  ['upande_propagation', 'Upande Propagation'],
];

type SiteApp = { version?: string };

/** The site's app versions, or [] when it will not say. Never throws. */
async function serverVersions(): Promise<{ label: string; version: string }[]> {
  try {
    const res = await api<{ message?: Record<string, SiteApp> }>({
      method: 'GET',
      url: '/api/method/frappe.utils.change_log.get_versions',
    });
    const apps = res?.message ?? {};
    return SHOWN_APPS.filter(([key]) => apps[key]).map(([key, label]) => ({
      label,
      version: apps[key].version || '—',
    }));
  } catch {
    return [];
  }
}

function initials(who: string | null): string {
  if (!who) return '?';
  const parts = who.trim().split(/[\s@._]+/).filter(Boolean);
  return (parts[0]?.[0] ?? '?').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

export default function Settings() {
  const router = useRouter();
  const openMenu = useOpenMenu();
  const { email, fullName, baseUrl, server, logout } = useAuthStore();
  const site = (baseUrl ?? server ?? '').replace(/^https?:\/\//, '');
  const [siteApps, setSiteApps] = useState<{ label: string; version: string }[] | null>(null);

  const [deviceId, setDeviceId] = useState<string | null>(null);
  useEffect(() => {
    serverVersions().then(setSiteApps);
    // The row the server files this phone under (it may be an older one, matched
    // by the hardware key), else this install's own id.
    Promise.all([getRegisteredRowId(), getInstallId()]).then(([row, own]) => setDeviceId(row || own));
  }, []);

  const newestRelease = useApkUpdate().check?.latestVersion ?? null;
  const latest = newestRelease && compareVersions(newestRelease, APP_VERSION) > 0 ? newestRelease : APP_VERSION;
  const otaId = (Updates.updateId ?? '').slice(0, 8);
  const otaDate = Updates.createdAt ? Updates.createdAt.toISOString().slice(0, 10) : '';
  const codeLine = Updates.isEmbeddedLaunch ? 'embedded build' : `OTA ${otaId || '—'}${otaDate ? ' · ' + otaDate : ''}`;

  const changeServer = () =>
    showDialog(
      'Change server',
      'You will be signed out.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Change',
          onPress: async () => {
            await logout();
            router.replace('/server');
          },
        },
      ],
      { icon: 'server-outline' },
    );

  return (
    <Screen title="Settings" leftIcon="menu" onPressLeft={openMenu}>
      <Card>
        <View style={s.profile}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials(fullName ?? email)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.name} numberOfLines={1}>
              {fullName ?? 'Signed in'}
            </Text>
            {email ? (
              <Text style={s.email} numberOfLines={1}>
                {email}
              </Text>
            ) : null}
            <View style={s.serverRow}>
              <Text style={s.server} numberOfLines={1}>
                {site || '—'}
              </Text>
              <TouchableOpacity onPress={changeServer} hitSlop={10} accessibilityLabel="Change server">
                <Ionicons name="create-outline" size={fontSize.md} color={colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Card>

      <Card title="Server">
        <Row label="Site" value={site || '—'} />
        {siteApps === null ? (
          <Row label="Apps" value="Loading…" />
        ) : siteApps.length === 0 ? (
          <Row label="Apps" value="Not available" />
        ) : (
          siteApps.map((a) => <Row key={a.label} label={a.label} value={`v${a.version}`} />)
        )}
      </Card>

      <Card title="App">
        <Row label="Installed" value={`v${APP_VERSION}`} />
        <Row label="Latest" value={`v${latest}`} />
        <Row label="Code" value={codeLine} />
        <Row label="Last updated" value={lastUpdated()} />
        <Row label="Device ID" value={deviceId ?? '—'} />
        <ApkUpdateSection />
      </Card>

      <TouchableOpacity style={s.link} onPress={() => router.push('/devices' as never)} activeOpacity={0.7}>
        <Ionicons name="phone-portrait-outline" size={20} color={colors.text} />
        <Text style={s.linkText}>Devices</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.text} />
      </TouchableOpacity>

      <Button
        label="Sign out"
        variant="outline"
        color={colors.danger}
        onPress={async () => {
          await logout();
          router.replace('/login');
        }}
        style={{ marginTop: spacing.lg }}
      />
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: colors.textOnPrimary },
  name: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  email: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text, marginTop: 2 },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  server: { flexShrink: 1, fontFamily: fontFamily.bold, fontSize: fontSize.xs, color: colors.text },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs, gap: spacing.md },
  label: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: colors.text },
  value: { flex: 1, textAlign: 'right', fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
    marginTop: spacing.sm,
  },
  linkText: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
});

/** When the code this phone runs was published: the OTA update's date, or the APK's build for embedded code. */
function lastUpdated(): string {
  const at = Updates.createdAt;
  if (!at || Number.isNaN(at.getTime())) return Updates.isEmbeddedLaunch ? 'with this APK' : '—';
  return at.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

