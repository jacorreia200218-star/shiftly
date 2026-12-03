import { Minus, Plus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { hhmmToMinutes, isValidHHMM, minutesToHHMM } from '@/domain/dates';

import { haptic, Txt } from './components';
import { radius, space, type, useTheme } from './theme';

/** Normaliza o que foi escrito: "8" → "08:00", "830" → "08:30", "2215" → "22:15". */
export function normalizeTime(raw: string): string | null {
  const s = raw.replace(/[^\d:]/g, '');
  let h: number, m: number;
  if (s.includes(':')) {
    const [a, b = '0'] = s.split(':');
    h = Number(a); m = Number(b.padEnd(2, '0').slice(0, 2));
  } else if (s.length <= 2) {
    h = Number(s); m = 0;
  } else {
    h = Number(s.slice(0, s.length - 2)); m = Number(s.slice(-2));
  }
  if (s === '' || Number.isNaN(h) || Number.isNaN(m) || h > 24 || m > 59) return null;
  if (h === 24) h = 0;
  const out = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return isValidHHMM(out) ? out : null;
}

/** Campo de hora 24h com ajuste rápido de ±15 min. */
export function TimeField({ label, value, onChange, step = 15 }: { label: string; value: string; onChange: (v: string) => void; step?: number }) {
  const t = useTheme();
  const [text, setText] = useState(value);
  const [invalid, setInvalid] = useState(false);
  const [prev, setPrev] = useState(value);
  if (prev !== value) { setPrev(value); setText(value); setInvalid(false); }
  const bump = (d: number) => {
    haptic();
    const cur = hhmmToMinutes(isValidHHMM(value) ? value : '00:00');
    const next = Math.round((cur + d) / step) * step;
    onChange(minutesToHHMM(next));
  };
  const commit = () => {
    const n = normalizeTime(text);
    if (n) { onChange(n); setText(n); setInvalid(false); } else setInvalid(true);
  };
  return (
    <View style={{ flex: 1 }}>
      <Txt v="footnote" secondary style={{ marginBottom: 6 }}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surfaceAlt, borderRadius: radius.md, borderWidth: 1, borderColor: invalid ? t.danger : 'transparent' }}>
        <Pressable onPress={() => bump(-step)} accessibilityLabel={`${label}: menos ${step} minutos`} hitSlop={4} style={{ paddingVertical: space.sm, paddingHorizontal: 6 }}>
          <Minus size={18} color={t.textSecondary} />
        </Pressable>
        <TextInput
          value={text}
          onChangeText={setText}
          onEndEditing={commit}
          onBlur={commit}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          selectTextOnFocus
          accessibilityLabel={label}
          style={[type.title, { flex: 1, minWidth: 0, width: 0, textAlign: 'center', color: t.text, paddingVertical: 8, paddingHorizontal: 0, fontVariant: ['tabular-nums'] }]}
        />
        <Pressable onPress={() => bump(step)} accessibilityLabel={`${label}: mais ${step} minutos`} hitSlop={4} style={{ paddingVertical: space.sm, paddingHorizontal: 6 }}>
          <Plus size={18} color={t.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}
