import { useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { lightHaptic } from "@/src/services/feedback";
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  spacing,
} from "@/src/theme";

export interface TypeaheadOption {
  value: string;
  label: string;
  hint?: string | null;
}

/**
 * A link field: type a few letters, the matches drop down under it, tap one.
 * Works inside a sheet, where a second modal picker would stack awkwardly.
 */
export function TypeaheadField({
  label,
  value,
  options,
  onChange,
  placeholder = "Type to search",
  max = 8,
}: {
  label: string;
  value: string | null;
  options: TypeaheadOption[];
  onChange: (value: string | null) => void;
  placeholder?: string;
  max?: number;
}) {
  const chosen = options.find((o) => o.value === value) ?? null;
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  const shown = useMemo(() => {
    const q = text.trim().toLowerCase();
    const hits = q
      ? options.filter(
          (o) =>
            o.label.toLowerCase().includes(q) ||
            (o.hint ?? "").toLowerCase().includes(q),
        )
      : options;
    return hits.slice(0, max);
  }, [text, options, max]);

  const pick = (o: TypeaheadOption) => {
    lightHaptic();
    onChange(o.value);
    setText("");
    setOpen(false);
  };

  return (
    <View style={s.wrap}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.box, open ? s.boxOpen : null]}>
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <TextInput
          style={s.input}
          value={open ? text : (chosen?.label ?? "")}
          placeholder={chosen ? chosen.label : placeholder}
          placeholderTextColor={colors.textMuted}
          onFocus={() => {
            setText("");
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChangeText={(t) => {
            setText(t);
            setOpen(true);
          }}
          onSubmitEditing={() => shown[0] && pick(shown[0])}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="done"
        />
        {chosen && !open ? (
          <TouchableOpacity onPress={() => onChange(null)} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {!open && chosen?.hint ? (
        <Text style={s.chosenHint}>{chosen.hint}</Text>
      ) : null}
      {open ? (
        <View style={s.list}>
          {shown.length === 0 ? <Text style={s.none}>No match</Text> : null}
          {shown.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={s.item}
              onPress={() => pick(o)}
              activeOpacity={0.7}
            >
              <Text style={[s.itemText, o.value === value ? s.itemOn : null]}>
                {o.label}
              </Text>
              {o.hint ? <Text style={s.itemHint}>{o.hint}</Text> : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  boxOpen: { borderColor: colors.primary },
  input: {
    flex: 1,
    paddingVertical: 12,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: colors.text,
  },
  chosenHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    marginTop: 4,
  },
  list: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  item: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  itemText: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    color: colors.text,
  },
  itemOn: { color: colors.primary, fontFamily: fontFamily.semiBold },
  itemHint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
  },
  none: {
    padding: spacing.md,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
});
