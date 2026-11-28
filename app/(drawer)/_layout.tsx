import { Drawer } from 'expo-router/drawer';
import { Sidebar } from '@/src/components/Sidebar';
import { colors } from '@/src/theme';

/**
 * The sidebar sits outside the tabs so it can reach every screen, including
 * the ones the tab bar has no room for. Headers are off throughout: each
 * screen draws its own through <Screen/>, which carries the hamburger.
 */
export default function DrawerLayout() {
  return (
    <Drawer
      drawerContent={(props) => <Sidebar {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        swipeEdgeWidth: 48,
        drawerStyle: { backgroundColor: colors.surface, width: 260 },
        overlayColor: colors.overlay,
      }}
    >
      <Drawer.Screen name="(tabs)" />
      {/* Expo Router 58 shows only the screens a layout declares: each page the
          sidebar opens has to be listed here, or tapping it does nothing. */}
      <Drawer.Screen name="unit" />
      <Drawer.Screen name="propagation" />
      <Drawer.Screen name="batches" />
      <Drawer.Screen name="scan" />
      <Drawer.Screen name="arrival" />
      <Drawer.Screen name="settings" />
      <Drawer.Screen name="reports" />
      <Drawer.Screen name="protocol" />
      <Drawer.Screen name="protocols" />
      <Drawer.Screen name="motherstock" />
      <Drawer.Screen name="deliveries" />
      <Drawer.Screen name="farm-plan" />
    </Drawer>
  );
}
