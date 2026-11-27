import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily } from '@/src/theme';
import { APP_NAME, APP_VERSION } from '@/src/updates/version';

/**
 * What the app shows while it starts: the native splash's icon, in the same
 * place and size (expo-splash-screen: imageWidth 240, centred on white), so the
 * hand-over from the native splash does not move it, with the app's name and
 * running version under it. The version is the running bundle's, so it changes
 * as soon as an OTA update is applied.
 */
export function BootScreen({ fontsLoaded, onLayout }: { fontsLoaded: boolean; onLayout?: () => void }) {
  return (
    <View style={s.root} onLayout={onLayout}>
      <Image source={require('@/assets/images/android-icon-foreground.png')} style={s.icon} resizeMode="contain" />
      <View style={s.below}>
        <Text style={[s.name, fontsLoaded && { fontFamily: fontFamily.semiBold }]}>{APP_NAME}</Text>
        <Text style={[s.version, fontsLoaded && { fontFamily: fontFamily.medium }]}>v{APP_VERSION}</Text>
      </View>
    </View>
  );
}

const ICON = 240;

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  icon: { width: ICON, height: ICON },
  // Below the icon without pushing it off centre.
  below: { position: 'absolute', top: '50%', marginTop: ICON / 2 - 24, alignItems: 'center' },
  name: { fontSize: 20, fontWeight: '600', color: colors.text },
  version: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
});
