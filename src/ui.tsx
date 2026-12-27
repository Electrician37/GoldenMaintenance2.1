import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  Alert, FlatList, I18nManager, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View,
  type TextProps, type TextStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ltr, westernDigits } from './logic';
import { useStore } from './store';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function T({ size = 15, bold, muted, color, style, ...props }: TextProps & { size?: number; bold?: boolean; muted?: boolean; color?: string }) {
  const { theme } = useStore();
  return (
    <Text
      {...props}
      style={[{
        fontSize: size * theme.fontScale, color: color ?? (muted ? theme.muted : theme.text),
        fontWeight: bold ? '700' : '400', textAlign: 'left', // swapped automatically in RTL
      } as TextStyle, style]}
    />
  );
}

export function Screen({ title, onBack, onMenu, children, footer, actions, scroll = true }: {
  title: string; onBack?: () => void; onMenu?: () => void; children: ReactNode; footer?: ReactNode; scroll?: boolean; actions?: ReactNode;
}) {
  const { theme } = useStore();
  const back: IconName = I18nManager.isRTL ? 'arrow-forward' : 'arrow-back';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 8, gap: 8 }}>
        <Pressable onPress={onBack ?? onMenu} style={{ padding: 10 }} accessibilityRole="button">
          <Ionicons name={onBack ? back : 'menu'} size={28} color={theme.text} />
        </Pressable>
        <T size={20} bold style={{ flex: 1 }}>{title}</T>
        {actions}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {scroll ? (
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>{children}</ScrollView>
        ) : children}
        {footer ? <View style={{ padding: 12, gap: 8 }}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, onPress, color }: { children: ReactNode; onPress?: () => void; color?: string }) {
  const { theme } = useStore();
  return (
    <Pressable
      disabled={!onPress} onPress={onPress}
      style={{ backgroundColor: theme.card, borderRadius: theme.radius, padding: 14, gap: 6, borderWidth: color ? 2 : 1, borderColor: color ?? theme.line }}
    >
      {children}
    </Pressable>
  );
}

export function Button({ label, onPress, icon, outline, danger, disabled }: {
  label: string; onPress: () => void; icon?: IconName; outline?: boolean; danger?: boolean; disabled?: boolean;
}) {
  const { theme } = useStore();
  const main = danger ? theme.danger : theme.accent;
  const fg = outline ? main : theme.onAccent;
  return (
    <Pressable
      onPress={onPress} disabled={disabled} accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 54, borderRadius: theme.radius, borderWidth: 1.5, borderColor: main, backgroundColor: outline ? 'transparent' : main,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12,
        opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
      })}
    >
      {icon ? <Ionicons name={icon} size={22} color={fg} /> : null}
      <T bold color={fg}>{label}</T>
    </Pressable>
  );
}

export function Field({ label, value, onChange, numeric, multiline }: {
  label: string; value: string; onChange: (v: string) => void; numeric?: boolean; multiline?: boolean;
}) {
  const { theme } = useStore();
  return (
    <View style={{ gap: 4 }}>
      <T muted size={13}>{label}</T>
      <TextInput
        value={value} multiline={multiline} keyboardType={numeric ? 'decimal-pad' : 'default'}
        onChangeText={(v) => onChange(numeric ? westernDigits(v) : v)}
        style={{
          minHeight: 52, borderWidth: 1, borderColor: theme.line, borderRadius: theme.radius, paddingHorizontal: 12,
          color: theme.text, backgroundColor: theme.card, fontSize: 16 * theme.fontScale,
          textAlign: I18nManager.isRTL ? 'right' : 'left',
        }}
      />
    </View>
  );
}

export type Option<V> = { value: V; label: string; color?: string };

/** Closed field that opens a list: keeps forms short. */
export function Dropdown<V extends string | number>({ label, value, options, onChange }: {
  label: string; value: V | undefined; options: Option<V>[]; onChange: (v: V) => void;
}) {
  const { theme, t } = useStore();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 4 }}>
      <T muted size={13}>{label}</T>
      <Pressable
        onPress={() => setOpen(true)} accessibilityRole="button"
        style={{
          minHeight: 52, borderWidth: 1, borderColor: theme.line, borderRadius: theme.radius, backgroundColor: theme.card,
          paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8,
        }}
      >
        {selected?.color ? <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: selected.color }} /> : null}
        <T style={{ flex: 1 }} muted={!selected}>{selected?.label ?? t('choose')}</T>
        <Ionicons name="chevron-down" size={20} color={theme.muted} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end' }} onPress={() => setOpen(false)}>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: theme.card, borderTopLeftRadius: theme.radius, borderTopRightRadius: theme.radius, maxHeight: '70%' }}>
            <T bold size={17} style={{ padding: 16 }}>{label}</T>
            <FlatList
              data={options} keyExtractor={(o) => String(o.value)}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => { onChange(item.value); setOpen(false); }}
                  style={{ minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderColor: theme.line }}
                >
                  {item.color ? <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: item.color }} /> : null}
                  <T style={{ flex: 1 }}>{item.label}</T>
                  {item.value === value ? <Ionicons name="checkmark" size={22} color={theme.accent} /> : null}
                </Pressable>
              )}
            />
          </SafeAreaView>
        </Pressable>
      </Modal>
    </View>
  );
}

export function useConfirm() {
  const { t } = useStore();
  return (message: string, onYes: () => void) =>
    Alert.alert('', message, [{ text: t('cancel'), style: 'cancel' }, { text: t('ok'), onPress: onYes }]);
}

export const num = (n: number) => ltr(n);
