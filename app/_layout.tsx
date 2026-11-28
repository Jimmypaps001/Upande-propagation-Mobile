import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { reportInstall } from '@/src/devices/install-register';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import * as SplashScreen from 'expo-splash-screen';
import { BootScreen } from '@/src/components/BootScreen';
import { DialogHost } from '@/src/components/Dialog';
import { ToastProvider } from '@/src/components/Toast';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { preloadSounds, unloadSounds } from '@/src/services/feedback';
import { useAuthStore } from '@/src/stores/authStore';
import { useNetworkStore } from '@/src/stores/networkStore';
import { useUnitStore } from '@/src/stores/unitStore';
import { useSettingsStore } from '@/src/stores/settingsStore';
import { UpdateProvider } from '@/src/updates/UpdateProvider';

// Hold the native splash until the boot screen (same icon, plus name and
// version) is drawn, then hand over to it.
SplashScreen.preventAutoHideAsync().catch(() => {});

/** The boot screen stays at least this long, so its name and version can be read. */
const BOOT_MIN_MS = 1500;

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  // A font that fails to load must not hold the app on the boot screen: carry on
  // with the system font.
  const fontsLoaded = fontsReady || !!fontError;

  const hydrated = useAuthStore((s) => s.hydrated);
  const hasSession = useAuthStore((s) => s.hasSession);
  const server = useAuthStore((s) => s.server);
  const hydrate = useAuthStore((s) => s.hydrate);
  const initNetwork = useNetworkStore((s) => s.init);
  const hydrateUnit = useUnitStore((s) => s.hydrate);
  const unitHydrated = useUnitStore((s) => s.hydrated);

  const [bootShown, setBootShown] = useState(false);
  const email = useAuthStore((s) => s.email);

  // Device register, as packhouse does it: on launch and on coming back to the
  // foreground, throttled inside reportInstall; only once signed in.
  const loadSettings = useSettingsStore((s) => s.load);
  // What Propagation Settings switches on, read once signed in.
  useEffect(() => {
    if (hydrated && hasSession) loadSettings();
  }, [hydrated, hasSession, server, loadSettings]);

  useEffect(() => {
    if (!hydrated || !hasSession) return;
    reportInstall({ reason: 'launch', user: email });
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') reportInstall({ reason: 'foreground', user: email });
    });
    return () => sub.remove();
  }, [hydrated, hasSession, email]);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    hydrate();
    initNetwork();
    // The unit is needed before sign-in, so the setup screen can offer it.
    hydrateUnit();
    // Players are built once. Building one per scan adds a delay you can hear.
    preloadSounds();
    return unloadSounds;
  }, [hydrate, initNetwork, hydrateUnit]);

  useEffect(() => {
    const t = setTimeout(() => setBootShown(true), BOOT_MIN_MS);
    return () => clearTimeout(t);
  }, []);

  // Auth gate — login, then the unit, then the work. The signed-in screens sit
  // under the (drawer) group, so that, and not `undefined`, is what segment 0
  // reads as once the app is in.
  useEffect(() => {
    // The navigator is only mounted once the boot screen is gone.
    if (!hydrated || !unitHydrated || !fontsLoaded || !bootShown) return;
    const first = segments[0] as string | undefined;

    // First the ERPNext server, then sign-in.
    if (!hasSession) {
      if (!server) {
        if (first !== 'server') router.replace('/server');
      } else if (first !== 'login' && first !== 'server') {
        router.replace('/login');
      }
      return;
    }
    if (first === 'login' || first === 'server') router.replace('/');
  }, [hydrated, unitHydrated, fontsLoaded, bootShown, hasSession, server, segments, router]);

  if (!fontsLoaded || !hydrated || !bootShown) {
    return <BootScreen fontsLoaded={fontsLoaded} onLayout={() => SplashScreen.hideAsync().catch(() => {})} />;
  }

  return (
    // The drawer's swipe gestures need this root; without it the sidebar opens
    // from the menu button but never from the edge.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <UpdateProvider>
          <ToastProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                gestureEnabled: true,
              }}
            >
              <Stack.Screen name="(drawer)" />
              <Stack.Screen name="record/[event]" />
              <Stack.Screen name="batch/[name]" />
              <Stack.Screen name="arrival/new" />
              <Stack.Screen name="arrival/[name]" />
              <Stack.Screen name="plan/[name]" />
              <Stack.Screen name="configure-station" />
              <Stack.Screen name="devices" />
              <Stack.Screen name="server" options={{ gestureEnabled: false }} />
              <Stack.Screen name="login" />
            </Stack>
            <OfflineBanner />
            <DialogHost />
          </ToastProvider>
        </UpdateProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
