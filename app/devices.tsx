import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/src/components/Screen';
import { Card } from '@/src/components/Card';
import { Button } from '@/src/components/Button';
import { useGoBack } from '@/src/hooks/useGoBack';
import { mapAxiosError } from '@/src/services/api';
import {
  fetchInstalls,
  mergeInstallRows,
  parseServerTime,
  type InstallRow,
  type InstallsReply,
  type InstallStatus,
} from '@/src/devices/devices-api';
import { APP_NAME_FOR_REGISTER, getInstallId, getRegisteredRowId } from '@/src/devices/install-register';
import { colors as COLORS, borderRadius, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * The device register: each device running this app, the build it runs, every
 * account that has used it (each on its own last version) and what the server
 * says it should update to. System Managers only.
 * A row's status and "update to" are the server's; nothing is worked out here.
 *
 * Timestamps come in the site's timezone without an offset, so "x ago" is
 * measured against the same response's `server_time`, not the phone's clock.
 */

const PAGE_SIZE = 30;
/** The server's cap; a search reads this many and filters them here. */
const SEARCH_SIZE = 500;

type Window = '0' | '7' | '30';

const STATUS: Record<InstallStatus, { label: string; fg: string; bg: string }> = {
  current: { label: 'Current', fg: '#166534', bg: '#DCFCE7' },
  behind_ota: { label: 'Behind', fg: '#92400E', bg: '#FEF3C7' },
  needs_apk: { label: 'Needs APK', fg: '#991B1B', bg: '#FEE2E2' },
  ahead: { label: 'Ahead', fg: '#1E40AF', bg: '#DBEAFE' },
  dormant: { label: 'Dormant', fg: COLORS.textSecondary, bg: COLORS.surfaceAlt },
  unknown: { label: 'Unknown', fg: COLORS.textSecondary, bg: COLORS.surfaceAlt },
};

function ago(ts: string | null | undefined, serverNow: string | null | undefined): string {
  const t = parseServerTime(ts);
  const now = parseServerTime(serverNow) ?? Date.now();
  if (t == null) return '—';
  const mins = Math.max(0, Math.round((now - t) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days < 60 ? `${days}d ago` : (ts ?? '').slice(0, 10);
}

function matches(r: InstallRow, q: string): boolean {
  const hay = [
    r.full_name,
    r.user,
    r.device_name,
    r.device_brand,
    r.device_model,
    r.os_version,
    r.app_version,
    r.ip_address,
    r.app,
    ...(r.users ?? []).flatMap((u) => [u.full_name, u.user, u.app_version]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q.toLowerCase());
}

/** Who may read the register is the server's call; a refusal shows its message. */
export default function DevicesScreen() {
  return <DevicesRegister />;
}

function DevicesRegister() {
  const goBack = useGoBack();
  const [days, setDays] = useState<Window>('0');
  const [dormant, setDormant] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const [data, setData] = useState<InstallsReply | null>(null);
  const [rows, setRows] = useState<InstallRow[]>([]);
  // Rows read from the server so far (the next page's start); `rows` can be
  // fewer once an install that moved between pages is counted once.
  const [fetched, setFetched] = useState(0);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myInstallId, setMyInstallId] = useState<string | null>(null);
  const [myRowId, setMyRowId] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    getInstallId().then(setMyInstallId).catch(() => {});
    getRegisteredRowId().then(setMyRowId).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const key = `${days}|${dormant ? 1 : 0}|${query ? 'q' : ''}`;

  const load = useCallback(
    async (more: boolean) => {
      const mine = ++seq.current;
      if (more) setLoadingMore(true);
      try {
        const res = await fetchInstalls({
          app: APP_NAME_FOR_REGISTER,
          since_days: Number(days) || undefined,
          include_dormant: dormant,
          start: more ? fetched : 0,
          page_length: query ? SEARCH_SIZE : PAGE_SIZE,
        });
        if (mine !== seq.current) return;
        setData(res);
        setRows((prev) => mergeInstallRows(more ? prev : [], res.rows));
        setFetched((prev) => (more ? prev : 0) + res.rows.length);
        setError(null);
      } catch (err) {
        if (mine !== seq.current) return;
        setError(mapAxiosError(err).message);
      } finally {
        if (mine === seq.current) {
          setSettledKey(key);
          setLoadingMore(false);
        }
      }
    },
    [days, dormant, query, fetched, key],
  );

  // From the top whenever a filter changes (`load` also changes with `fetched`).
  useEffect(() => {
    const t = setTimeout(() => load(false), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = settledKey !== key;
  const shown = query ? rows.filter((r) => matches(r, query)) : rows;
  const hasMore = !query && fetched < (data?.total ?? 0);
  // Searching filters here, so the count is what is shown.
  const count = query ? shown.length : (data?.total ?? 0);
  const byStatus = data?.by_status ?? {};

  return (
    <Screen
      title="Devices"
      leftIcon="arrow-back"
      onPressLeft={goBack}
      loading={loading && !data}
      error={!data ? error : null}
      onRetry={() => load(false)}
      onRefresh={() => load(false)}
    >
      <Card>
        <View style={s.windows}>
          {([['0', 'All'], ['7', '7 days'], ['30', '30 days']] as const).map(([v, label]) => (
            <Pressable key={v} onPress={() => setDays(v)} style={[s.window, days === v && s.windowOn]}>
              <Text style={[s.windowText, days === v && s.windowTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.searchRow}>
          <View style={s.searchBox}>
            <Ionicons name="search" size={16} color={COLORS.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="User, device or version"
              placeholderTextColor={COLORS.textMuted}
              style={s.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable onPress={() => setDormant((d) => !d)} style={[s.chip, dormant && s.chipOn]}>
            <Text style={[s.chipText, dormant && s.chipTextOn]}>Dormant</Text>
          </Pressable>
        </View>
        {data ? (
          <View style={s.counts}>
            {(Object.keys(STATUS) as InstallStatus[])
              .filter((st) => byStatus[st])
              .map((st) => (
                <StatusBadge key={st} status={st} count={byStatus[st]} />
              ))}
          </View>
        ) : null}
      </Card>

      <View>
        <Text style={s.listTitle}>{data ? `${count} ${count === 1 ? 'device' : 'devices'}` : 'Devices'}</Text>
        {error && data ? <Text style={s.errorText}>{error}</Text> : null}
        {!shown.length && !loading ? <Text style={s.empty}>No devices</Text> : null}
        {shown.map((r) => (
          <DeviceRow key={r.install_id} row={r} serverNow={data?.server_time} mine={r.install_id === myInstallId || r.install_id === myRowId} />
        ))}
        {hasMore ? (
          <Button
            label={`Show more (${fetched} of ${data?.total ?? 0})`}
            variant="ghost"
            onPress={() => load(true)}
            loading={loadingMore}
            style={s.more}
          />
        ) : null}
      </View>
    </Screen>
  );
}

function StatusBadge({ status, count }: { status: InstallStatus; count?: number }) {
  const st = STATUS[status] ?? STATUS.unknown;
  return (
    <View style={[s.badge, { backgroundColor: st.bg }]}>
      <Text style={[s.badgeText, { color: st.fg }]}>
        {st.label}
        {count != null ? ` ${count}` : ''}
      </Text>
    </View>
  );
}

function DeviceRow({ row, serverNow, mine }: { row: InstallRow; serverNow?: string; mine: boolean }) {
  const [open, setOpen] = useState(false);
  const [usersOpen, setUsersOpen] = useState(false);
  const [userQuery, setUserQuery] = useState('');
  const model = [row.device_brand, row.device_model].filter(Boolean).join(' ') || 'Unknown device';
  const name = row.device_name && row.device_name !== row.device_model ? row.device_name : model;
  const os = `${row.platform ?? ''} ${row.os_version ?? ''}`.trim();
  const users = row.users ?? [];
  const lastUser = row.full_name || row.user || 'No user';
  // Everyone who has signed in on this device, most recent first; the pop-up's search narrows it.
  const everyone = (users.length
    ? users
    : row.user
      ? [{ user: row.user, full_name: lastUser, app_version: row.app_version, last_seen: row.last_seen, logins: row.logins }]
      : []) as { user: string; full_name: string; app_version: string | null; last_seen: string | null; logins?: number }[];
  const q = userQuery.trim().toLowerCase();
  const shownUsers = q
    ? everyone.filter((u) => `${u.full_name ?? ''} ${u.user ?? ''}`.toLowerCase().includes(q))
    : everyone;
  return (
    <Pressable onPress={() => setOpen((o) => !o)} style={({ pressed }) => [s.card, mine && s.cardMine, pressed && { opacity: 0.9 }]}>
      <View style={s.cardHead}>
        <View style={s.iconCircle}>
          <Ionicons name={row.is_physical_device ? 'phone-portrait-outline' : 'desktop-outline'} size={18} color={COLORS.textOnPrimary} />
        </View>
        <View style={s.flex}>
          <View style={s.titleRow}>
            <Text style={s.cardTitle} numberOfLines={1}>
              {name}
            </Text>
            {mine ? (
              <View style={s.mineChip}>
                <Text style={s.mineText}>This device</Text>
              </View>
            ) : null}
          </View>
          <Text style={s.cardMeta} numberOfLines={1}>
            {row.app_version ? `v${row.app_version}` : 'v?'}
            {os ? ` · ${os}` : ''} · seen {ago(row.last_seen, serverNow)}
          </Text>
          <Text style={s.cardMeta} numberOfLines={1}>
            Updated {(row.version_changed_at ?? row.first_seen ?? '—').slice(0, 10)}
            {row.version_changed_at ? ` (${ago(row.version_changed_at, serverNow)})` : ''}
          </Text>
        </View>
        <StatusBadge status={row.status} />
      </View>

      <View style={s.cardBody}>
        <Pressable onPress={() => setUsersOpen(true)} style={({ pressed }) => [s.usersBtn, pressed && { opacity: 0.8 }]} accessibilityRole="button">
          <Ionicons name="people-outline" size={15} color={COLORS.text} />
          <Text style={s.usersBtnText}>Users ({everyone.length})</Text>
        </Pressable>
        <View style={s.idChip}>
          <Ionicons name="finger-print-outline" size={13} color={COLORS.text} />
          <Text style={s.idText} numberOfLines={1} selectable>
            {row.install_id}
          </Text>
        </View>
        {row.update_to ? (
          <Text style={s.updateTo} numberOfLines={2}>
            Update to {row.update_to}
          </Text>
        ) : null}
      </View>

      {open ? (
        <View style={s.details}>
          <Detail label="Model" value={model} />
          <Detail label="OS" value={os || '—'} />
          {row.previous_app_version ? (
            <Detail
              label="Upgraded"
              value={`${row.previous_app_version} → ${row.app_version} · ${ago(row.version_changed_at, serverNow)}`}
            />
          ) : null}
          <Detail label="Sign-ins" value={String(row.logins)} />
          <Detail label="Launches" value={String(row.launches)} />
          <Detail label="First seen" value={(row.first_seen ?? '—').slice(0, 16)} />
          <Detail label="IP" value={row.ip_address || '—'} />
          <Detail label="Hardware key" value={row.keyed ? 'Yes' : 'No'} />
        </View>
      ) : null}

      <View style={s.expand}>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.text} />
      </View>

      <Modal
        visible={usersOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setUsersOpen(false)}
        onDismiss={() => setUserQuery('')}
      >
        <Pressable style={s.popBackdrop} onPress={() => setUsersOpen(false)}>
          <Pressable style={s.popCard} onPress={() => {}}>
            <View style={s.popHead}>
              <View style={{ flex: 1 }}>
                <Text style={s.popTitle}>Users ({everyone.length})</Text>
                <Text style={s.popSub} numberOfLines={1}>
                  {name}
                </Text>
              </View>
              <Pressable onPress={() => setUsersOpen(false)} hitSlop={10} accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>
            <View style={s.popSearch}>
              <Ionicons name="search" size={16} color={COLORS.text} />
              <TextInput
                value={userQuery}
                onChangeText={setUserQuery}
                placeholder="Search name or email"
                placeholderTextColor={COLORS.placeholder}
                style={s.popSearchInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {userQuery ? (
                <Pressable onPress={() => setUserQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                  <Ionicons name="close-circle" size={16} color={COLORS.text} />
                </Pressable>
              ) : null}
            </View>
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: spacing.xl }} keyboardShouldPersistTaps="handled">
              {everyone.length === 0 ? <Text style={s.popEmpty}>No one has signed in on this device.</Text> : null}
              {everyone.length > 0 && shownUsers.length === 0 ? <Text style={s.popEmpty}>No match.</Text> : null}
              {shownUsers.map((u) => (
                <View key={u.user} style={s.popRow}>
                  <View style={s.popAvatar}>
                    <Text style={s.popAvatarText}>{(u.full_name || u.user || '?').slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.popName} numberOfLines={1}>
                      {u.full_name || u.user}
                    </Text>
                    {u.full_name && u.full_name !== u.user ? (
                      <Text style={s.popMeta} numberOfLines={1}>
                        {u.user}
                      </Text>
                    ) : null}
                    <Text style={s.popMeta} numberOfLines={1}>
                      {u.app_version ? `v${u.app_version} · ` : ''}last seen {ago(u.last_seen, serverNow)}
                      {u.logins ? ` · ${u.logins} sign-in${u.logins === 1 ? '' : 's'}` : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </Pressable>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={s.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  listTitle: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: COLORS.text, marginTop: spacing.lg, marginBottom: spacing.sm },
  card: {
    borderWidth: 1,
    borderColor: COLORS.fieldBorder,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardMine: { borderColor: COLORS.primary, borderWidth: 1.5 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cardTitle: { flexShrink: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: COLORS.text },
  mineChip: { backgroundColor: COLORS.primary, borderRadius: borderRadius.full, paddingHorizontal: 8, paddingVertical: 1 },
  mineText: { fontFamily: fontFamily.semiBold, fontSize: 10, color: COLORS.textOnPrimary },
  cardMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.text, marginTop: 2 },
  cardBody: { marginTop: spacing.md, gap: spacing.xs },
  userLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  usersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.fieldBorder,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  usersBtnText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: COLORS.text },
  popBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  // A bottom sheet: half the screen at least, rising from the bottom edge.
  popCard: {
    minHeight: '50%',
    maxHeight: '85%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: spacing.lg,
  },
  popHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  popTitle: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: COLORS.text },
  popSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.text, marginTop: 2 },
  popSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: COLORS.fieldBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  popSearchInput: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text, paddingVertical: spacing.sm },
  popEmpty: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text, paddingVertical: spacing.md },
  popRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.fieldBorder },
  popAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  popAvatarText: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: COLORS.textOnPrimary },
  popName: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: COLORS.text },
  popMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.text, marginTop: 1 },
  usedBy: { fontFamily: fontFamily.bold, fontSize: fontSize.xs, color: COLORS.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  userWhen: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.text },
  cardUser: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.text },
  idChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: COLORS.fieldBorder,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  idText: { flexShrink: 1, fontFamily: fontFamily.medium, fontSize: 11, color: COLORS.text },
  expand: { alignItems: 'center', marginTop: spacing.xs },
  windows: { flexDirection: 'row', borderWidth: 1, borderColor: COLORS.fieldBorder, borderRadius: borderRadius.full, padding: 3 },
  window: { flex: 1, paddingVertical: spacing.sm, borderRadius: borderRadius.full, alignItems: 'center' },
  windowOn: { backgroundColor: COLORS.primary },
  windowText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: COLORS.text },
  windowTextOn: { color: COLORS.textOnPrimary },
  flex: { flex: 1 },
  gap: { height: spacing.sm },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 40,
  },
  searchInput: { flex: 1, fontFamily: fontFamily.regular, fontSize: fontSize.md, color: COLORS.text, padding: 0 },
  chip: {
    paddingHorizontal: spacing.md,
    height: 40,
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipOn: { backgroundColor: COLORS.text, borderColor: COLORS.text },
  chipText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: COLORS.textSecondary },
  chipTextOn: { color: COLORS.textOnPrimary },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  rowTitle: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: COLORS.text },
  rowMeta: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textMuted, marginTop: 2 },
  updateTo: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: COLORS.text, marginTop: 2 },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: borderRadius.full },
  badgeText: { fontFamily: fontFamily.semiBold, fontSize: 11 },
  details: { marginTop: spacing.md, paddingTop: spacing.md, gap: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.fieldBorder },
  detailRow: { flexDirection: 'row', gap: spacing.sm },
  detailLabel: { width: 96, fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.text },
  detailValue: { flex: 1, fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: COLORS.text },
  userName: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: COLORS.text },
  userVersion: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: COLORS.textSecondary },
  empty: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  errorText: { fontFamily: fontFamily.regular, fontSize: fontSize.sm, color: COLORS.danger, marginBottom: spacing.sm },
  more: { marginTop: spacing.sm },
});
