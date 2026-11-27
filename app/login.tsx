import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Screen } from '@/src/components/Screen';
import { Button } from '@/src/components/Button';
import { LabeledInput } from '@/src/components/LabeledInput';
import { useAuthStore } from '@/src/stores/authStore';
import { storage, StorageKeys } from '@/src/services/storage';
import { colors, fontFamily, fontSize, spacing } from '@/src/theme';

export default function Login() {
  const router = useRouter();
  const server = useAuthStore((s) => s.server);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const login = useAuthStore((s) => s.login);
  const busy = useAuthStore((s) => s.busy);
  const error = useAuthStore((s) => s.error);

  // The email almost never changes between shifts, so it comes back filled in
  // and only the password is asked for. The server was chosen on the screen before.
  useEffect(() => {
    storage.get(StorageKeys.emailBackup).then((v) => v && setEmail(v));
  }, []);

  const canSubmit = !!server && !!email.trim() && !!password && !busy;
  const submit = () => canSubmit && server && login(server, email.trim(), password);

  return (
    <Screen centered>
      <View style={s.head}>
        <Image source={require('@/assets/images/upande_logo.png')} style={s.logo} resizeMode="contain" />
        <Text style={s.title}>Propagation</Text>
        {server ? (
          <View style={s.serverRow}>
            <Text style={s.server} numberOfLines={1}>
              {server.replace(/^https?:\/\//, '')}
            </Text>
            <TouchableOpacity
              onPress={() => router.replace('/server')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Change server"
            >
              <Ionicons name="create-outline" size={fontSize.sm} color={colors.primary} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      <LabeledInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@upande.com"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
      />
      <LabeledInput
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        trailingIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
        onPressTrailing={() => setShowPassword((v) => !v)}
        onSubmitEditing={submit}
        returnKeyType="go"
      />

      {error ? <Text style={s.error}>{error}</Text> : null}

      <Button
        label={busy ? 'Signing in…' : 'Sign in'}
        onPress={submit}
        disabled={!canSubmit}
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
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '100%' },
  server: {
    flexShrink: 1,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm + 4,
    color: colors.text,
  },
  error: {
    marginTop: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.error,
    textAlign: 'center',
  },
});
