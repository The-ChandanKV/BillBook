import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useApp } from './state';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const ui = StyleSheet.create({
  stack: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  apart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fill: { flex: 1 },
  card: { borderRadius: 19, borderWidth: 1, padding: 16, gap: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 13 },
});

type TextKind = 'title' | 'section' | 'label' | 'body' | 'muted' | 'small' | 'overline' | 'amount';
const typography = StyleSheet.create({
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -1.25 },
  section: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  label: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 22 },
  muted: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 12, lineHeight: 17 },
  overline: { fontSize: 11, fontWeight: '800', letterSpacing: 1.15 },
  amount: { fontSize: 22, fontWeight: '800', letterSpacing: -0.65, fontVariant: ['tabular-nums'] },
});
export function Txt({ kind = 'body', style, ...props }: ComponentProps<typeof Text> & { kind?: TextKind }) {
  const { colors } = useApp();
  const color = kind === 'muted' || kind === 'small' ? colors.muted : kind === 'overline' ? colors.accent : colors.ink;
  return <Text {...props} style={[{ color }, typography[kind], style]} />;
}

export function Page({ children, nested = false }: { children: ReactNode; nested?: boolean }) {
  const { colors } = useApp();
  return <SafeAreaView edges={nested ? ['left', 'right', 'bottom'] : ['top', 'left', 'right']}
    style={[ui.fill, { backgroundColor: colors.background }]}>
    <ScrollView removeClippedSubviews={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{
      width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 19, paddingBottom: 32,
      paddingTop: nested ? 14 : 19, gap: 19,
    }}>{children}</ScrollView>
  </SafeAreaView>;
}

export function Heading({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return <View style={ui.apart}>
    <View style={[ui.fill, { gap: 4 }]}>
      <Txt kind="title" accessibilityRole="header">{title}</Txt>
      <Txt kind="muted">{subtitle}</Txt>
    </View>
    {action}
  </View>;
}

export function Card({ children, style }: { children: ReactNode; style?: ComponentProps<typeof View>['style'] }) {
  const { colors } = useApp();
  return <View style={[ui.card, { backgroundColor: colors.surface, borderColor: colors.line }, style]}>{children}</View>;
}

type ButtonProps = {
  label: string; onPress: () => void; icon?: IconName; variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  disabled?: boolean; busy?: boolean; compact?: boolean;
};
export function Button({ label, onPress, icon, variant = 'primary', disabled, busy, compact }: ButtonProps) {
  const { colors } = useApp();
  const primary = variant === 'primary';
  const foreground = primary ? '#FFFFFF' : variant === 'danger' ? colors.danger : colors.accent;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
    onPress={onPress} disabled={disabled || busy} style={({ pressed }) => ({
      opacity: disabled || busy ? 0.58 : pressed ? 0.75 : 1,
      minHeight: compact ? 40 : 48, paddingHorizontal: compact ? 11 : 15, paddingVertical: 8,
      borderRadius: 12, gap: 7, borderWidth: variant === 'secondary' ? 1 : 0, borderColor: colors.line,
      backgroundColor: primary ? colors.primary : variant === 'secondary' ? colors.soft : 'transparent',
      alignItems: 'center', justifyContent: 'center', flexDirection: 'row',
    })}>
    {busy ? <ActivityIndicator color={foreground} size="small" />
      : icon && <Ionicons name={icon} size={compact ? 16 : 19} color={foreground} />}
    <Txt kind="label" style={{ color: foreground, flexShrink: 1, textAlign: 'center' }}>{label}</Txt>
  </Pressable>;
}

export function IconButton({ label, icon, onPress, danger, disabled }: {
  label: string; icon: IconName; onPress: () => void; danger?: boolean; disabled?: boolean;
}) {
  const { colors } = useApp();
  return <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => ({
      width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
      backgroundColor: danger ? colors.background : colors.soft, opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
    })}>
    <Ionicons name={icon} size={19} color={danger ? colors.danger : colors.accent} />
  </Pressable>;
}

export function Mark({ icon, size = 43 }: { icon: IconName; size?: number }) {
  const { colors } = useApp();
  return <View style={{ width: size, height: size, borderRadius: 13, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.soft }}>
    <Ionicons name={icon} size={size * 0.49} color={colors.accent} />
  </View>;
}

export function Field({ label, ...props }: ComponentProps<typeof TextInput> & { label: string }) {
  const { colors } = useApp();
  return <View style={{ gap: 6 }}>
    <Txt kind="label">{label}</Txt>
    <TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted}
      style={{ color: colors.ink, backgroundColor: colors.background, borderColor: colors.line, borderWidth: 1,
        minHeight: 48, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 }} />
  </View>;
}

export function Search({ value, onChange, placeholder }: {
  value: string; onChange: (value: string) => void; placeholder: string;
}) {
  const { colors } = useApp();
  return <View style={[ui.row, { minHeight: 49, paddingLeft: 13, paddingRight: 4, borderRadius: 13, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.surface }]}>
    <Ionicons name="search-outline" color={colors.accent} size={20} />
    <TextInput value={value} onChangeText={onChange} placeholder={placeholder} accessibilityLabel={placeholder}
      placeholderTextColor={colors.muted} style={[ui.fill, { color: colors.ink, fontSize: 15, minHeight: 47 }]} />
    {!!value && <IconButton label="Clear search" icon="close" onPress={() => onChange('')} />}
  </View>;
}

export function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: active }}
    style={{ backgroundColor: active ? colors.soft : colors.surface, minHeight: 40, justifyContent: 'center',
      paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: active ? colors.accent : colors.line }}>
    <Txt kind="label" style={{ color: active ? colors.accent : colors.ink }}>{label}</Txt>
  </Pressable>;
}

export function Empty({ icon, title, description, children }: {
  icon: IconName; title: string; description: string; children?: ReactNode;
}) {
  return <Card style={{ alignItems: 'center', paddingVertical: 27 }}>
    <Mark icon={icon} size={52} />
    <Txt kind="section" style={{ textAlign: 'center' }}>{title}</Txt>
    <Txt kind="muted" style={{ textAlign: 'center', maxWidth: 265 }}>{description}</Txt>
    {children}
  </Card>;
}

export function Loading() {
  const { colors } = useApp();
  return <ActivityIndicator accessibilityLabel="Loading" color={colors.accent} style={{ padding: 24 }} />;
}
