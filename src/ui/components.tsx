import * as Haptics from 'expo-haptics';
import { ChevronRight } from 'lucide-react-native';
import React, { useState, type ReactNode } from 'react';
import {
  Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, type, useTheme } from './theme';

export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'light') Haptics.selectionAsync().catch(() => {});
  else Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

// ---------------------------------------------------------------- Texto

type TxtVariant = keyof typeof type;
export function Txt({
  v = 'body', color, style, children, numberOfLines, center, secondary, tertiary, ...rest
}: {
  v?: TxtVariant; color?: string; style?: StyleProp<TextStyle>; children?: ReactNode; numberOfLines?: number;
  center?: boolean; secondary?: boolean; tertiary?: boolean; accessibilityLabel?: string; selectable?: boolean;
}) {
  const t = useTheme();
  const c = color ?? (secondary ? t.textSecondary : tertiary ? t.textTertiary : t.text);
  return (
    <Text
      {...rest}
      numberOfLines={numberOfLines}
      style={[type[v], { color: c }, center && { textAlign: 'center' }, style]}
    >
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------- Ecrã

export function Screen({ children, scroll = true, padded = true, contentStyle, header }: {
  children: ReactNode; scroll?: boolean; padded?: boolean; contentStyle?: StyleProp<ViewStyle>; header?: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner = [{ paddingHorizontal: padded ? space.lg : 0, paddingBottom: space.xxl + insets.bottom }, contentStyle];
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {header}
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}>{children}</View>
      )}
    </View>
  );
}

export function LargeTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + space.lg, paddingHorizontal: space.lg, paddingBottom: space.lg, flexDirection: 'row', alignItems: 'flex-end' }}>
      <View style={{ flex: 1 }}>
        {subtitle ? <Txt v="caption" tertiary style={{ textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>{subtitle}</Txt> : null}
        <Txt v="largeTitle" accessibilityLabel={title}>{title}</Txt>
      </View>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------- Cartões e listas

export function Card({ children, style, onPress, accessibilityLabel }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const base = [styles.card, { backgroundColor: t.surface }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Section({ title, footer, children, style }: { title?: string; footer?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      {title ? <Txt v="caption" tertiary style={styles.sectionTitle}>{title.toUpperCase()}</Txt> : null}
      <View style={{ backgroundColor: t.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
        {items.map((child, i) => (
          <View key={i}>
            {i > 0 ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.separator, marginLeft: space.lg }} /> : null}
            {child}
          </View>
        ))}
      </View>
      {footer ? <Txt v="footnote" tertiary style={{ marginTop: space.sm, marginHorizontal: space.lg, lineHeight: 18 }}>{footer}</Txt> : null}
    </View>
  );
}

export function Row({ label, value, onPress, left, right, detail, destructive, chevron, accessibilityLabel }: {
  label: string; value?: string; onPress?: () => void; left?: ReactNode; right?: ReactNode; detail?: string;
  destructive?: boolean; chevron?: boolean; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const main = (
    <>
      {left ? <View style={{ marginRight: space.md }}>{left}</View> : null}
      <View style={{ flex: 1 }}>
        <Txt color={destructive ? t.danger : t.text}>{label}</Txt>
        {detail ? <Txt v="footnote" secondary style={{ marginTop: 2 }}>{detail}</Txt> : null}
      </View>
      {value !== undefined ? <Txt secondary numberOfLines={1} style={{ marginLeft: space.sm, maxWidth: '55%', textAlign: 'right' }}>{value}</Txt> : null}
      {(chevron ?? !!onPress) && !destructive && !right ? <ChevronRight size={17} strokeWidth={1.75} color={t.textTertiary} style={{ marginLeft: 6 }} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.row}>{main}{right}</View>;
  // `right` fica fora da área tocável (pode conter outros botões).
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label}
        style={({ pressed }) => [styles.row, { flex: 1, paddingRight: right ? space.sm : space.lg }, pressed && { backgroundColor: t.surfaceAlt }]}>
        {main}
      </Pressable>
      {right ? <View style={{ paddingRight: space.lg, flexDirection: 'row', alignItems: 'center' }}>{right}</View> : null}
    </View>
  );
}

export function ToggleRow({ label, value, onChange, detail }: { label: string; value: boolean; onChange: (v: boolean) => void; detail?: string }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1, paddingRight: space.md }}>
        <Txt>{label}</Txt>
        {detail ? <Txt v="footnote" secondary style={{ marginTop: 2 }}>{detail}</Txt> : null}
      </View>
      <Switch value={value} onValueChange={(v) => { haptic(); onChange(v); }} trackColor={{ true: t.accent }} accessibilityLabel={label} />
    </View>
  );
}

// ---------------------------------------------------------------- Campos

export function FieldRow({ label, suffix, detail, error, ...input }: TextInputProps & { label: string; suffix?: string; detail?: string; error?: string | null }) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt>{label}</Txt>
        {detail ? <Txt v="footnote" secondary style={{ marginTop: 2 }}>{detail}</Txt> : null}
        {error ? <Txt v="footnote" color={t.danger} style={{ marginTop: 2 }}>{error}</Txt> : null}
      </View>
      <TextInput
        placeholderTextColor={t.textTertiary}
        accessibilityLabel={label}
        {...input}
        style={[type.body, { color: t.text, textAlign: 'right', flex: input.keyboardType && input.keyboardType !== 'default' ? 0.8 : 2.2, width: 0, minWidth: 0, paddingVertical: 4, marginLeft: space.sm }, input.style]}
      />
      {suffix ? <Txt secondary style={{ marginLeft: 4 }}>{suffix}</Txt> : null}
    </View>
  );
}

/** Campo de texto livre multi-linha. */
export function TextArea(props: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput
      multiline
      placeholderTextColor={t.textTertiary}
      {...props}
      style={[type.body, { color: t.text, minHeight: 80, padding: space.lg, textAlignVertical: 'top' }, props.style]}
    />
  );
}

/**
 * Campo numérico com validação diferida: o utilizador escreve livremente e o
 * valor só é confirmado ao sair do campo (ou a cada alteração válida).
 */
export function NumberFieldRow({ label, value, format, parse, onCommit, suffix, detail, placeholder, keyboardType = 'decimal-pad' }: {
  label: string; value: number; format: (v: number) => string; parse: (s: string) => number | null;
  onCommit: (v: number) => void; suffix?: string; detail?: string; placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
}) {
  const [text, setText] = useState(format(value));
  const [error, setError] = useState<string | null>(null);
  const [prev, setPrev] = useState(value);
  if (prev !== value) { setPrev(value); setText(format(value)); }
  return (
    <FieldRow
      label={label} suffix={suffix} detail={detail} error={error} placeholder={placeholder ?? '0'}
      value={text} keyboardType={keyboardType}
      onChangeText={(s) => {
        setText(s);
        const v = parse(s);
        setError(v === null ? 'Valor inválido' : null);
      }}
      onEndEditing={() => {
        const v = parse(text);
        if (v !== null) { onCommit(v); setText(format(v)); }
      }}
      onBlur={() => {
        const v = parse(text);
        if (v !== null && v !== value) onCommit(v);
      }}
    />
  );
}

// ---------------------------------------------------------------- Botões

export function Button({ title, onPress, kind = 'primary', icon, disabled, style, compact, accessibilityLabel }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'plain' | 'danger'; icon?: ReactNode;
  disabled?: boolean; style?: StyleProp<ViewStyle>; compact?: boolean; accessibilityLabel?: string;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : kind === 'secondary' ? t.accentSoft : kind === 'danger' ? (t.dark ? '#3A1D1F' : '#FDECEC') : 'transparent';
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? t.danger : t.accent;
  return (
    <Pressable
      onPress={() => { haptic(); onPress(); }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button, compact && { height: 38, paddingHorizontal: space.md },
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 }, style,
      ]}
    >
      {icon}
      <Txt v="headline" color={fg} style={[compact && { fontSize: 15 }, icon ? { marginLeft: 6 } : null]}>{title}</Txt>
    </Pressable>
  );
}

export function IconButton({ onPress, children, label, style, size = 40 }: {
  onPress: () => void; children: ReactNode; label: string; style?: StyleProp<ViewStyle>; size?: number;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => { haptic(); onPress(); }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.surfaceAlt : 'transparent' }, style]}
    >
      {children}
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange, style }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <View style={[{ flexDirection: 'row', backgroundColor: t.dark ? t.surfaceAlt : '#EEEEF2', borderRadius: radius.md, padding: 3 }, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => { haptic(); onChange(o.value); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[{ flex: 1, paddingVertical: 8, borderRadius: radius.md - 3, alignItems: 'center' }, active && { backgroundColor: t.dark ? '#636366' : '#FFFFFF', ...styles.shadowSm }]}
          >
            <Txt v="subhead" color={active ? t.text : t.textSecondary} style={{ fontWeight: active ? '600' : '500' }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Visualização

export function ProgressBar({ value, max, color, height = 6 }: { value: number; max: number; color?: string; height?: number }) {
  const t = useTheme();
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  const anim = useAnimatedStyle(() => ({ width: withTiming(`${pct * 100}%`, { duration: 450 }) }), [pct]);
  return (
    <View style={{ height, borderRadius: height, backgroundColor: t.dark ? t.surfaceAlt : '#F0F0F3', overflow: 'hidden' }}
      accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? t.accent }, anim]} />
    </View>
  );
}

export function Stat({ label, value, hint, style }: { label: string; value: string; hint?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1 }, style]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt v="footnote" tertiary>{label}</Txt>
      <Txt v="title" style={{ marginTop: 4, fontWeight: '500', fontVariant: ['tabular-nums'] }}>{value}</Txt>
      {hint ? <Txt v="caption" tertiary style={{ marginTop: 2 }}>{hint}</Txt> : null}
    </View>
  );
}

export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <Animated.View entering={FadeIn} style={{ alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl }}>
      {icon}
      <Txt v="headline" center style={{ marginTop: space.md }}>{title}</Txt>
      {message ? <Txt v="callout" secondary center style={{ marginTop: space.xs }}>{message}</Txt> : null}
      {action ? <View style={{ marginTop: space.lg }}>{action}</View> : null}
    </Animated.View>
  );
}

export function ShiftBadge({ abbreviation, color, size = 'md' }: { abbreviation: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? { h: 22, f: 11, px: 6 } : size === 'lg' ? { h: 40, f: 16, px: 12 } : { h: 28, f: 13, px: 8 };
  return (
    <View style={{ height: dims.h, minWidth: dims.h, paddingHorizontal: dims.px, borderRadius: dims.h / 2.6, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: dims.f, fontWeight: '700', color: onColorSafe(color) }}>{abbreviation}</Text>
    </View>
  );
}

function onColorSafe(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.62 ? '#1C1C1E' : '#FFFFFF';
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.separator, marginVertical: space.md }} />;
}

export const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    padding: space.lg,
    paddingVertical: space.lg + 2,
  },
  sectionTitle: { marginLeft: space.lg, marginBottom: space.sm + 2, letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: 15, minHeight: 54 },
  button: { height: 52, borderRadius: radius.lg, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  shadowSm: {
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
});
