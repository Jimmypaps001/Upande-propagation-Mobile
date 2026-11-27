import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { useAuthStore } from '@/src/stores/authStore';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

/** First launch: which ERPNext server this phone works against. Sign-in comes after. */
export default function Server() {
  const router = useRouter();
  const saved = useAuthStore((s) => s.server);
  const setServer = useAuthStore((s) => s.setServer);
  const [url, setUrl] = useState(saved ? saved.replace(/^https?:\/\//, '') : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = async () => {
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await setServer(url);
      router.replace('/login');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reach the server.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen centered>
      <View style={s.head}>
        <Image source={require('@/assets/images/upande_logo.png')} style={s.logo} resizeMode="contain" />
        <Text style={s.title}>Propagation</Text>
      </View>

      <LabeledInput
        label="Server (ERPNext)"
        value={url}
        onChangeText={setUrl}
        placeholder="erp.upande.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={go}
      />

      {error ? <Text style={s.error}>{error}</Text> : null}

      <Button
        label={busy ? 'Connecting…' : 'Continue'}
        onPress={go}
        disabled={!url.trim() || busy}
        loading={busy}
        style={{ marginTop: spacing.lg }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { alignItems: 'center', marginBottom: spacing.xl, gap: spacing.xs },
  logo: { width: 140, height: 48, marginBottom: spacing.sm },
  title: { fontFamily: fontFamily.bold, fontSize: fontSize.xxl, color: colors.text },
  error: {
    marginTop: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.error,
    textAlign: 'center',
  },
});
