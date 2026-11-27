import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

/**
 * A Date field, the way ERPNext treats one: tap it and pick the day on a
 * calendar, never type it. Pure JS (no native module), so it reaches phones
 * over an OTA update. Value and onChange are YYYY-MM-DD, as Frappe stores dates.
 * Ported from the production app's DateField, without date-fns.
 */

export const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const toISODate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fromISO = (iso: string | null | undefined): Date => {
  const d = iso ? new Date(`${iso.slice(0, 10)}T00:00:00`) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
};

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Thu 28 Nov 2026" -- how the field shows its value. */
const display = (iso: string): string => {
  const d = fromISO(iso);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

/** Weeks of the month `m` is in, Sunday first, padded with the neighbouring months' days. */
export function monthGrid(m: Date): Date[][] {
  const first = new Date(m.getFullYear(), m.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const last = new Date(m.getFullYear(), m.getMonth() + 1, 0);
  const end = new Date(last);
  end.setDate(last.getDate() + (6 - last.getDay()));
  const weeks: Date[][] = [];
  for (const d = new Date(start); d <= end; ) {
    const week: Date[] = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(new Date(d));
      d.setDate(d.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function DateField({
  label,
  value,
  onChange,
  placeholder = 'Select date',
  maxDate,
  helperText,
}: {
  label: string;
  value: string | null;
  onChange: (iso: string) => void;
  placeholder?: string;
  /** Days after this cannot be picked (e.g. nothing arrives in the future). */
  maxDate?: string;
  helperText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => fromISO(value));
  const selected = value ? fromISO(value) : null;
  const max = maxDate ? fromISO(maxDate) : null;
  const weeks = useMemo(() => monthGrid(month), [month]);

  const openPicker = () => {
    setMonth(fromISO(value));
    setOpen(true);
  };
  const pick = (d: Date) => {
    onChange(toISODate(d));
    setOpen(false);
  };
  const shift = (n: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={s.label}>{label}</Text>
      <Pressable style={s.wrap} onPress={openPicker} accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? placeholder}`}>
        <Text style={[s.text, !value && s.placeholder]} numberOfLines={1}>
          {value ? display(value) : placeholder}
        </Text>
        <Ionicons name="calendar-outline" size={20} color={colors.text} />
      </Pressable>
      {helperText ? <Text style={s.helper}>{helperText}</Text> : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setOpen(false)}>
          <Pressable style={s.card} onPress={() => {}}>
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
                  const inMonth = d.getMonth() === month.getMonth();
                  const on = selected ? sameDay(d, selected) : false;
                  const blocked = !!max && d > max;
                  return (
                    <Pressable
                      key={di}
                      style={[s.day, on && s.dayOn]}
                      onPress={() => pick(d)}
                      disabled={blocked}
                    >
                      <Text
                        style={[s.dayText, !inMonth && s.dayOut, blocked && s.dayBlocked, on && s.dayTextOn]}
                      >
                        {d.getDate()}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <Pressable style={s.todayBtn} onPress={() => pick(new Date())}>
              <Text style={s.todayText}>Today</Text>
            </Pressable>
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
  helper: { marginTop: spacing.xs, fontFamily: fontFamily.regular, fontSize: fontSize.xs, color: colors.text },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: CELL * 7 + spacing.lg * 2, backgroundColor: colors.surface, borderRadius: borderRadius.lg, padding: spacing.lg },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  navBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { fontFamily: fontFamily.bold, fontSize: fontSize.md, color: colors.text },
  weekRow: { flexDirection: 'row' },
  weekday: {
    width: CELL, height: 28, textAlign: 'center', textAlignVertical: 'center',
    fontFamily: fontFamily.semiBold, fontSize: fontSize.xs, color: colors.text,
  },
  day: { width: CELL, height: CELL, alignItems: 'center', justifyContent: 'center', borderRadius: CELL / 2 },
  dayOn: { backgroundColor: colors.primary },
  dayText: { fontFamily: fontFamily.medium, fontSize: fontSize.sm, color: colors.text },
  dayOut: { color: colors.placeholder },
  dayBlocked: { color: colors.placeholder, textDecorationLine: 'line-through' },
  dayTextOn: { color: colors.textOnPrimary, fontFamily: fontFamily.bold },
  todayBtn: { alignSelf: 'center', marginTop: spacing.sm, paddingVertical: spacing.xs, paddingHorizontal: spacing.md },
  todayText: { fontFamily: fontFamily.bold, fontSize: fontSize.sm, color: colors.primary },
});
