import React from 'react';
import { View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { Txt } from './components';
import { space, useTheme } from './theme';

export interface Bar { label: string; value: number; highlight?: boolean }

/** Gráfico de barras vertical, minimalista. */
export function BarChart({ bars, format, height = 140 }: { bars: Bar[]; format: (v: number) => string; height?: number }) {
  const t = useTheme();
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <View accessible accessibilityLabel={bars.map((b) => `${b.label}: ${format(b.value)}`).join('; ')}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 18 }}>
        {bars.map((b, i) => {
          const h = Math.max(b.value > 0 ? 4 : 2, (b.value / max) * height);
          return (
            <View key={`${b.label}-${i}`} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              {bars.length <= 6 || b.highlight ? (
                <Txt v="caption" secondary numberOfLines={1} style={{ fontSize: 10, marginBottom: 3 }}>{b.value > 0 ? format(b.value) : ''}</Txt>
              ) : null}
              <Animated.View
                entering={FadeInUp.delay(i * 25)}
                style={{ width: '62%', maxWidth: 34, height: h, borderRadius: 6, backgroundColor: b.highlight ? t.accent : t.dark ? '#3A3A55' : '#D9D8FA' }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', marginTop: space.xs }}>
        {bars.map((b, i) => (
          <Txt key={i} v="caption" center tertiary={!b.highlight} color={b.highlight ? t.accent : undefined} style={{ flex: 1, fontSize: 11 }}>{b.label}</Txt>
        ))}
      </View>
    </View>
  );
}

/** Barras horizontais para distribuições. */
export function HBar({ label, value, max, color, right }: { label: string; value: number; max: number; color: string; right: string }) {
  const t = useTheme();
  return (
    <View style={{ marginBottom: space.md }} accessible accessibilityLabel={`${label}: ${right}`}>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        <Txt v="subhead" style={{ flex: 1 }}>{label}</Txt>
        <Txt v="subhead" secondary style={{ fontVariant: ['tabular-nums'] }}>{right}</Txt>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.dark ? t.surfaceAlt : '#EFEFF4' }}>
        <View style={{ height: 8, borderRadius: 4, width: `${max > 0 ? (value / max) * 100 : 0}%`, backgroundColor: color }} />
      </View>
    </View>
  );
}
