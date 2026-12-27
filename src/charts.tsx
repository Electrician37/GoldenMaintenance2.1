import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { ltr } from './logic';
import { useStore } from './store';
import { Card, T } from './ui';

export type Slice = { label: string; value: number; color?: string };

export function Donut({ title, slices, center, caption }: { title: string; slices: Slice[]; center: string; caption: string }) {
  const { theme } = useStore();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = 48, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Card>
      <T bold>{title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ alignItems: 'center' }}>
          <Svg width={130} height={130} viewBox="0 0 130 130">
            <Circle cx={65} cy={65} r={r} stroke={theme.line} strokeWidth={18} fill="none" />
            {total > 0 && slices.map((s) => {
              const len = (s.value / total) * c;
              const el = (
                <Circle key={s.label} cx={65} cy={65} r={r} stroke={s.color} strokeWidth={18} fill="none"
                  strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} rotation={-90} origin="65, 65" />
              );
              offset += len;
              return el;
            })}
          </Svg>
          <T bold size={18}>{ltr(center)}</T>
          <T muted size={12}>{caption}</T>
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          {slices.map((s) => (
            <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: s.color }} />
              <T size={13} style={{ flex: 1 }}>{s.label}</T>
              <T bold>{ltr(s.value)}</T>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

export function Bars({ title, items }: { title: string; items: Slice[] }) {
  const { theme } = useStore();
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return null;
  return (
    <Card>
      <T bold>{title}</T>
      {items.map((i) => (
        <View key={i.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T size={12} style={{ width: '38%' }} numberOfLines={2}>{i.label}</T>
          <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: theme.line, flexDirection: 'row', overflow: 'hidden' }}>
            <View style={{ width: `${(i.value / max) * 100}%`, backgroundColor: i.color ?? theme.accent }} />
          </View>
          <T bold size={13} style={{ minWidth: 26 }}>{ltr(i.value)}</T>
        </View>
      ))}
    </Card>
  );
}
