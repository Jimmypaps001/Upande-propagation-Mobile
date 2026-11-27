import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { borderRadius, spacing } from '@/src/theme';

/** One pulsing placeholder block. */
export function SkeletonBox({
  width = '100%',
  height = 14,
  radius = borderRadius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewStyle;
}) {
  const pulse = useSharedValue(0.45);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [pulse]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View style={[s.box, { width, height, borderRadius: radius }, style, animated]} />;
}

/** A page still loading: a heading line and a few cards, in place of a spinner. */
export function SkeletonPage() {
  return (
    <View>
      <SkeletonBox width="55%" height={20} />
      <SkeletonBox width="35%" height={12} style={{ marginTop: spacing.sm, marginBottom: spacing.lg }} />
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={s.card}>
          <SkeletonBox width="60%" height={14} />
          <SkeletonBox width="90%" height={10} style={{ marginTop: spacing.sm }} />
          <SkeletonBox width="40%" height={10} style={{ marginTop: spacing.xs }} />
        </View>
      ))}
    </View>
  );
}

/** The home dashboard while it loads: hero, two tiles, a wide tile and the stage card. */
export function SkeletonDashboard() {
  return (
    <View>
      <SkeletonBox height={160} radius={24} style={{ marginBottom: spacing.sm }} />
      <View style={s.row}>
        <SkeletonBox height={110} radius={20} style={{ flex: 1 }} width={undefined} />
        <SkeletonBox height={110} radius={20} style={{ flex: 1 }} width={undefined} />
      </View>
      <SkeletonBox height={96} radius={20} style={{ marginBottom: spacing.sm }} />
      <SkeletonBox height={150} radius={20} />
    </View>
  );
}

const s = StyleSheet.create({
  box: { backgroundColor: 'rgba(0,0,0,0.08)' },
  card: {
    borderRadius: borderRadius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  row: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
});
