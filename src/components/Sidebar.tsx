import type { ComponentProps } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View, type ImageSourcePropType } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { lightHaptic } from '@/src/services/feedback';
import { useAuthStore } from '@/src/stores/authStore';
import { APP_NAME, APP_VERSION } from '@/src/updates/version';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
type FeatherName = ComponentProps<typeof Feather>['name'];

/**
 * The sidebar. Sections, not colours: the theme forbids per-feature accents,
 * so what a row is gets carried by its icon and the group it sits in.
 */
type NavLink = { href: Href; label: string; icon: IconName; image?: ImageSourcePropType; feather?: FeatherName };

/**
 * The unit's work and nothing else: take a delivery in, scan a batch, find a
 * batch. Everything done to a batch -- counts, losses, refills, observations,
 * moves, dispatch -- is done from the batch itself.
 */
const WORK: NavLink[] = [
  // Frappe desk's home: the thin-stroke house (Lucide, which Feather is the source of).
  { href: '/', label: 'Home', icon: 'home-outline', feather: 'home' },
  { href: '/arrival', label: 'Receive', icon: 'cube-outline' },
  { href: '/scan', label: 'Scan a batch', icon: 'qr-code-outline' },
  { href: '/batches', label: 'Batches', icon: 'layers-outline' },
  // Tissue culture kept as motherstock: trays, pots, and this week's cutting.
  { href: '/motherstock', label: 'Motherstock', icon: 'git-branch-outline' },
  { href: '/protocols', label: 'Protocols', icon: 'document-text-outline' },
  { href: '/on-plan', label: 'Plans', icon: 'trending-up-outline' },
  { href: '/dashboard', label: 'Dashboard', icon: 'stats-chart-outline' },
];

export function Sidebar(props: DrawerContentComponentProps) {
  const insets = useSafeAreaInsets();
  const server = useAuthStore((s) => s.baseUrl ?? s.server);
  const router = useRouter();
  const path = usePathname();
  const fullName = useAuthStore((s) => s.fullName);
  const email = useAuthStore((s) => s.email);
  const logout = useAuthStore((s) => s.logout);

  // Close the drawer first and navigate once it has finished closing, the way
  // packhouse does: a push sent while the drawer is still animating shut can be
  // dropped, which left the menu items doing nothing.
  const go = (href: Href) => {
    lightHaptic();
    props.navigation.closeDrawer();
    setTimeout(() => router.push(href), 220);
  };

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      {/* Pinned: who is signed in, and where. Only the menu below scrolls. */}
      <View style={s.identity}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{initials(fullName ?? email)}</Text>
        </View>
        <View style={s.identityText}>
          <Text style={s.name} numberOfLines={1}>
            {fullName ?? 'Signed in'}
          </Text>
          {email ? (
            <Text style={s.email} numberOfLines={1}>
              {email}
            </Text>
          ) : null}
          {server ? (
            <Text style={s.server} numberOfLines={1}>
              {server.replace(/^https?:\/\//, '')}
            </Text>
          ) : null}
        </View>
      </View>

      <DrawerContentScrollView
        {...props}
        contentContainerStyle={[s.content, { paddingTop: 0, paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.group}>
          {WORK.map((l) => (
            <Row
              key={String(l.href)}
              icon={l.icon}
              image={l.image}
              feather={l.feather}
              label={l.label}
              active={isActive(path, String(l.href))}
              onPress={() => go(l.href)}
            />
          ))}
        </View>

        <View style={s.spacer} />

        <View style={s.footer}>
          <Row
            icon="hardware-chip-outline"
            label="Configure station"
            active={isActive(path, '/configure-station')}
            onPress={() => go('/configure-station')}
          />
          <Row
            icon="settings-outline"
            label="Settings"
            active={isActive(path, '/settings')}
            onPress={() => go('/settings')}
          />
          <Row
            icon="log-out-outline"
            label="Sign out"
            danger
            onPress={() => {
              props.navigation.closeDrawer();
              setTimeout(async () => {
                await logout();
                router.replace('/login');
              }, 220);
            }}
          />
          <Text style={s.version}>
            {APP_NAME} v{APP_VERSION}
          </Text>
        </View>
      </DrawerContentScrollView>
    </View>
  );
}

/** "/" only matches "/" exactly; anything else matches its own subtree. */
function isActive(path: string, href: string): boolean {
  if (href === '/') return path === '/';
  return path === href || path.startsWith(href + '/');
}

function initials(who: string | null): string {
  if (!who) return '?';
  const parts = who
    .trim()
    .split(/[\s@._]+/)
    .filter(Boolean);
  return (parts[0]?.[0] ?? '?').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

function Row({
  icon,
  image,
  feather,
  label,
  sub,
  active,
  danger,
  onPress,
}: {
  icon: IconName;
  image?: ImageSourcePropType;
  feather?: FeatherName;
  label: string;
  sub?: string;
  active?: boolean;
  danger?: boolean;
  onPress: () => void;
}) {
  const tint = danger ? colors.danger : active ? colors.textOnPrimary : colors.primary;
  return (
    <TouchableOpacity
      style={[s.row, active ? s.rowActive : null]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
    >
      {feather ? (
        <Feather name={feather} size={19} color={tint} />
      ) : image ? (
        <Image source={image} style={s.rowImage} resizeMode="contain" />
      ) : (
        <Ionicons name={icon} size={20} color={tint} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={[s.rowText, { color: tint }, active ? s.rowTextActive : null]} numberOfLines={1}>
          {label}
        </Text>
        {sub ? (
          <Text style={[s.rowSub, { color: tint }]} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { flexGrow: 1 },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    marginBottom: spacing.md,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: { flex: 1, minWidth: 0 },
  avatarText: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.textOnPrimary },
  name: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md, color: colors.text },
  email: { fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  server: { fontFamily: fontFamily.bold, fontSize: 11, color: colors.text, marginTop: 2 },
  groupLabel: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  group: { paddingHorizontal: spacing.sm, gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  rowActive: { backgroundColor: colors.primary },
  rowSub: { fontFamily: fontFamily.regular, fontSize: fontSize.xs },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.primary,
    paddingTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    gap: 2,
  },
  version: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  rowImage: { width: 20, height: 20, borderRadius: 4 },
  rowText: { fontFamily: fontFamily.regular, fontSize: fontSize.sm },
  rowTextActive: { fontFamily: fontFamily.semiBold },
  spacer: { flex: 1, minHeight: spacing.xl },
});
