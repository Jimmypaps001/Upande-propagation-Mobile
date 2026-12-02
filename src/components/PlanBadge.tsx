import { StyleSheet, Text } from 'react-native';
import { Pill } from '@/src/components/Pill';
import type { Verdict } from '@/src/services/model-api';
import { colors, fontFamily, fontSize } from '@/src/theme';

const num = (n: number | null | undefined) => Math.round(n || 0).toLocaleString();

/** A verdict in words: "on plan", "short by 1,200 (8%)". */
export function sayVerdict(v: Verdict): string {
  if (v.status === 'waiting') return 'nothing due yet';
  if (v.status === 'on plan') return 'on plan';
  return `${v.status} by ${num(Math.abs(v.by))}${v.pct != null ? ` (${Math.abs(v.pct)}%)` : ''}`;
}

/** On plan, short or ahead, as a pill -- or as coloured text in a row. */
export function PlanBadge({ v, small }: { v: Verdict; small?: boolean }) {
  const tone = v.status === 'on plan' ? 'success' : v.status === 'short' ? 'danger' : v.status === 'ahead' ? 'warn' : 'neutral';
  const label =
    v.status === 'on plan' ? 'On plan' : v.status === 'waiting' ? 'Nothing due' : `${v.status === 'short' ? 'Short' : 'Ahead'} ${num(Math.abs(v.by))}`;
  if (!small) return <Pill value={label} tone={tone} />;
  const color = tone === 'danger' ? colors.error : tone === 'success' ? colors.success : colors.textSecondary;
  return <Text style={[s.small, { color }]}>{label}</Text>;
}

const s = StyleSheet.create({
  small: { fontFamily: fontFamily.semiBold, fontSize: fontSize.xs },
});
