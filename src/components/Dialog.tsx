import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { create } from 'zustand';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * The app's one confirmation pop-up, in place of the platform's alert: a card
 * with an icon, a title, a line and its buttons. Call showDialog() from
 * anywhere; <DialogHost /> in the root layout draws it.
 */

type IconName = React.ComponentProps<typeof Ionicons>['name'];
export type DialogButton = { text: string; style?: 'cancel' | 'destructive' | 'default'; onPress?: () => void };
type Tone = 'neutral' | 'danger' | 'success' | 'warn';
type DialogState = {
  open: boolean;
  title: string;
  message?: string;
  buttons: DialogButton[];
  icon?: IconName;
  tone: Tone;
};

const useDialog = create<DialogState>(() => ({ open: false, title: '', buttons: [], tone: 'neutral' }));

export function showDialog(
  title: string,
  message?: string,
  buttons: DialogButton[] = [{ text: 'OK' }],
  opts: { icon?: IconName; tone?: Tone } = {},
) {
  useDialog.setState({ open: true, title, message, buttons, icon: opts.icon, tone: opts.tone ?? 'neutral' });
}

const close = () => useDialog.setState({ open: false });

const TONE: Record<Tone, { fg: string; bg: string }> = {
  neutral: { fg: colors.text, bg: '#F3F4F6' },
  danger: { fg: '#DC2626', bg: '#FEE2E2' },
  success: { fg: '#16A34A', bg: '#DCFCE7' },
  warn: { fg: '#D97706', bg: '#FEF3C7' },
};

export function DialogHost() {
  const { open, title, message, buttons, icon, tone } = useDialog();
  if (!open) return null;
  const t = TONE[tone];
  const cancel = buttons.find((b) => b.style === 'cancel');

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={() => {
        close();
        cancel?.onPress?.();
      }}
    >
      <Animated.View entering={FadeIn.duration(150)} style={s.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (cancel) {
              close();
              cancel.onPress?.();
            }
          }}
        />
        <Animated.View entering={ZoomIn.duration(180)} style={s.card}>
          {icon ? (
            <View style={[s.icon, { backgroundColor: t.bg }]}>
              <Ionicons name={icon} size={26} color={t.fg} />
            </View>
          ) : null}
          <Text style={s.title}>{title}</Text>
          {message ? <Text style={s.message}>{message}</Text> : null}
          <View style={[s.buttons, buttons.length > 2 && { flexDirection: 'column' }]}>
            {buttons.map((b) => {
              const isCancel = b.style === 'cancel';
              const isDanger = b.style === 'destructive';
              return (
                <Pressable
                  key={b.text}
                  onPress={() => {
                    close();
                    b.onPress?.();
                  }}
                  style={({ pressed }) => [
                    s.btn,
                    buttons.length <= 2 && { flex: 1 },
                    isCancel ? s.btnCancel : isDanger ? s.btnDanger : s.btnPrimary,
                    pressed && { opacity: 0.85 },
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={[s.btnText, isCancel ? s.btnTextCancel : s.btnTextOn]}>{b.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: { fontFamily: fontFamily.bold, fontSize: fontSize.lg, color: colors.text, textAlign: 'center' },
  message: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl, alignSelf: 'stretch' },
  btn: {
    minHeight: 48,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnDanger: { backgroundColor: '#DC2626' },
  btnCancel: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.fieldBorder },
  btnText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.md },
  btnTextOn: { color: colors.textOnPrimary },
  btnTextCancel: { color: colors.text },
});
