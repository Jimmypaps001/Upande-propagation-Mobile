import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { borderRadius, colors, fontFamily, fontSize, spacing } from '@/src/theme';

interface LabeledInputProps extends Omit<TextInputProps, 'style'> {
  label: string;
  iconLeft?: React.ComponentProps<typeof Ionicons>['name'];
  trailingIcon?: React.ComponentProps<typeof Ionicons>['name'];
  onPressTrailing?: () => void;
  invalid?: boolean;
  helperText?: string;
}

export const LabeledInput = React.forwardRef<TextInputInstance, LabeledInputProps>(function LabeledInput(
  { label, iconLeft, trailingIcon, onPressTrailing, invalid, helperText, ...rest },
  ref,
) {
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={s.label}>{label}</Text>
      <View style={[s.wrap, invalid && s.wrapInvalid]}>
        {iconLeft ? (
          <Ionicons
            name={iconLeft}
            size={18}
            color={colors.textMuted}
            style={{ marginLeft: spacing.md }}
          />
        ) : null}
        <TextInput
          ref={ref}
          {...rest}
          style={s.input}
          placeholderTextColor={colors.placeholder}
        />
        {trailingIcon ? (
          <TouchableOpacity onPress={onPressTrailing} hitSlop={8} style={{ paddingRight: spacing.md }}>
            <Ionicons name={trailingIcon} size={20} color={colors.text} />
          </TouchableOpacity>
        ) : null}
      </View>
      {helperText ? (
        <Text style={[s.helper, invalid && { color: colors.error }]}>{helperText}</Text>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  label: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.sm,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    // Plainly a box to type into: white, a solid black edge, a thumb-sized height.
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    minHeight: 52,
  },
  wrapInvalid: {
    borderColor: colors.error,
    borderWidth: 2,
  },
  input: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: fontSize.md,
    color: colors.text,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  helper: {
    marginTop: spacing.xs,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: colors.textMuted,
  },
});
