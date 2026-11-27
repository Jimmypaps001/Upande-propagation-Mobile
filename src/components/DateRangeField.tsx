import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fromISO, monthGrid, MONTHS, sameDay, toISODate, WEEKDAYS } from '@/src/components/DateField';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * A "Between" date filter, the way Frappe has it: one field holding a from and a
 * to date, picked on a calendar -- tap the start day, then the end day (either
 * order), and the days between are shaded. Quick ranges for the usual windows.
 * Values are YYYY-MM-DD, as Frappe's between filter takes them.
 */

const fmt = (d: Date, withYear: boolean) =>
  d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });

export function rangeLabel(from: string | null, to: string | null): string {
  if (!from) return '';
  const a = fromISO(from);
  const b = fromISO(to || from);
  if (sameDay(a, b)) return fmt(a, true);
  return a.getFullYear() === b.getFullYear() ? `${fmt(a, false)} – ${fmt(b, true)}` : `${fmt(a, true)} – ${fmt(b, true)}`;
}

const today = () => new Date();
const daysBack = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

const PRESETS: { label: string; range: () => [Date, Date] }[] = [
  { label: '7 days', range: () => [daysBack(6), today()] },
  { label: '30 days', range: () => [daysBack(29), today()] },
  { label: '90 days', range: () => [daysBack(89), today()] },
  { label: 'This month', range: () => [new Date(today().getFullYear(), today().getMonth(), 1), today()] },
  { label: 'This year', range: () => [new Date(today().getFullYear(), 0, 1), today()] },
];

export function DateRangeField({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from: string | null;
  to: string | null;
  onChange: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => fromISO(to || from));
  const [draftFrom, setDraftFrom] = useState<string | null>(from);
  const [draftTo, setDraftTo] = useState<string | null>(to);
  const weeks = useMemo(() => monthGrid(month), [month]);

  const openPicker = () => {
    setDraftFrom(from);
    setDraftTo(to);
    setMonth(fromISO(to || from));
    setOpen(true);
  };

  // First tap starts a range; the second closes it, whichever way round.
  const pick = (d: Date) => {
    const iso = toISODate(d);
    if (!draftFrom || draftTo) {
      setDraftFrom(iso);
      setDraftTo(null);
    } else if (iso < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(iso);
    } else {
      setDraftTo(iso);
    }
  };

  const done = () => {
    if (draftFrom) onChange(draftFrom, draftTo || draftFrom);
    setOpen(false);
  };

  const preset = (p: (typeof PRESETS)[number]) => {
    const [a, b] = p.range();
    onChange(toISODate(a), toISODate(b));
    setOpen(false);
  };

  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const lo = draftFrom;
  const hi = draftTo || draftFrom;

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={s.label}>{label}</Text>
      <Pressable style={s.wrap} onPress={openPicker} accessibilityRole="button" accessibilityLabel={`${label}: ${rangeLabel(from, to)}`}>
        <Text style={[s.text, !from && s.placeholder]} numberOfLines={1}>
          {from ? rangeLabel(from, to) : 'Select dates'}
        </Text>
        <Ionicons name="calendar-outline" size={20} color={colors.text} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setOpen(false)}>
          <Pressable style={s.card} onPress={() => {}}>
            <View style={s.presets}>
              {PRESETS.map((p) => (
                <Pressable key={p.label} style={s.preset} onPress={() => preset(p)}>
                  <Text style={s.presetText}>{p.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.monthRow}>
              <Pressable style={s.navBtn} onPress={() => shift(-1)} hitSlop={8} accessibilityLabel="Previous month">
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </Pressable>
              <Text style={s.monthLabel}>
                {MONTHS[month.getMonth()]} {month.getFullYear()}
              </Text>
              <Pressable style={s.navBtn} onPress={() => shift(1)} hitSlop={8} accessibilityLabel="Next month">
                <Ionicons name="chevron-forward" size={20} color={colors.text} />
              </Pressable>
            </View>

            <View style={s.weekRow}>
              {WEEKDAYS.map((w, i) => (
                <Text key={i} style={s.weekday}>
                  {w}
                </Text>
              ))}
            </View>
            {weeks.map((week, wi) => (
              <View key={wi} style={s.weekRow}>
                {week.map((d, di) => {
                  const iso = toISODate(d);
                  const inMonth = d.getMonth() === month.getMonth();
                  const isEnd = !!lo && (iso === lo || iso === hi);
                  const between = !!lo && !!hi && iso > lo && iso < hi;
                  return (
                    <Pressable key={di} style={[s.day, between && s.dayBetween, isEnd && s.dayEnd]} onPress={() => pick(d)}>
                      <Text style={[s.dayText, !inMonth && s.dayOut, isEnd && s.dayTextEnd]}>{d.getDate()}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Text style={s.picked}>{draftFrom ? rangeLabel(draftFrom, draftTo) : 'Tap the first day'}</Text>
            <View style={s.actions}>
              <Pressable style={s.action} onPress={() => setOpen(false)}>
                <Text style={s.actionText}>Cancel</Text>
              </Pressable>
              <Pressable style={[s.action, s.actionPrimary, !draftFrom && { opacity: 0.4 }]} onPress={done} disabled={!draftFrom}>
                <Text style={[s.actionText, s.actionPrimaryText]}>Done</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const CELL = 40;

const s = StyleSheet.create({
  label: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: colors.text, marginBottom: spacing.sm },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  text: { flex: 1, fontFamily: fontFamily.medium, fontSize: fontSize.md, color: colors.text },
  placeholder: { fontFamily: fontFamily.regular, color: colors.placeholder },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: CELL * 7 + spacing.lg * 2, backgroundColor: colors.surface, borderRadius: borderRadius.lg, padding: spacing.lg },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  preset: { paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: borderRadius.full, borderWidth: 1, borderColor: colors.fieldBorder },
  presetText: { fontFamily: fontFamily.medium, fontSize: fontSize.xs, color: colors.text },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  navBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.text },
  weekRow: { flexDirection: 'row' },
  weekday: { width: CELL, height: 28, textAlign: 'center', textAlignVertical: 'center', fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: colors.text },
  day: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center' },
  dayBetween: { backgroundColor: '#E5E7EB' },
  dayEnd: { backgroundColor: colors.primary, borderRadius: CELL / 2 },
  dayText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  dayOut: { color: colors.placeholder },
  dayTextEnd: { color: colors.textOnPrimary, fontFamily: fontFamily.bold },
  picked: { textAlign: 'center', fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text, marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  action: { flex: 1, height: 44, borderRadius: borderRadius.sm, borderWidth: 1, borderColor: colors.fieldBorder, alignItems: 'center', justifyContent: 'center' },
  actionPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  actionText: { fontFamily: fontFamily.semiBold, fontSize: fontSize.sm, color: colors.text },
  actionPrimaryText: { color: colors.textOnPrimary },
});
