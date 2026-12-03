import { Eraser, Repeat } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMinutes } from '@/domain/dates';
import { entryNetMinutes } from '@/domain/hours';
import type { ShiftType } from '@/domain/types';
import { useApp } from '@/state';
import { haptic, Txt } from '@/ui/components';
import { radius, shiftTextColor, space, tint, useTheme } from '@/ui/theme';

/** Botão grande de turno (sigla + nome + duração). */
export function ShiftChip({ type: st, onPress, active, width, compact }: { type: ShiftType; onPress: () => void; active?: boolean; width?: number | `${number}%`; compact?: boolean }) {
  const t = useTheme();
  const mins = st.defaultPeriods.length ? entryNetMinutes({ date: '2000-01-01', periods: st.defaultPeriods }) : 0;
  const fg = shiftTextColor(st.color, t.dark);
  return (
    <Pressable
      onPress={() => { haptic(); onPress(); }}
      accessibilityRole="button"
      accessibilityLabel={`${st.name}${mins ? `, ${formatMinutes(mins)}` : ''}`}
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => ({
        width, padding: compact ? 8 : 10, borderRadius: radius.md + 2,
        backgroundColor: tint(st.color, t.dark ? 0.35 : 0.22, t.dark),
        borderWidth: 2, borderColor: active ? fg : 'transparent',
        transform: [{ scale: pressed ? 0.95 : 1 }],
        minHeight: compact ? 52 : 64, justifyContent: 'center',
      })}
    >
      <Txt v="headline" color={fg} style={{ fontSize: compact ? 16 : 19, fontWeight: '800' }} numberOfLines={1}>{st.abbreviation}</Txt>
      <Txt v="caption" color={fg} numberOfLines={1} style={{ opacity: 0.85 }}>
        {st.name}{mins ? ` · ${formatMinutes(mins)}` : ''}
      </Txt>
    </Pressable>
  );
}

/** Barra inferior para o modo de seleção múltipla. */
export function QuickShiftBar({ onPick, onClear, disabled }: { onPick: (typeId: string) => void; onClear: () => void; disabled?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const types = useApp((s) => s.shiftTypes).filter((x) => !x.archived);
  const lastUsed = useApp((s) => s.lastUsedTypeId);
  const last = types.find((x) => x.id === lastUsed);
  return (
    <Animated.View
      entering={SlideInDown.duration(250)}
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.surface, paddingTop: space.md,
        paddingBottom: insets.bottom + space.sm, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
        shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: -4 }, elevation: 8,
        opacity: disabled ? 0.5 : 1,
      }}
      pointerEvents={disabled ? 'none' : 'auto'}
    >
      <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>Aplicar aos dias selecionados</Txt>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm }}>
        {last ? (
          <Pressable onPress={() => onPick(last.id)} accessibilityLabel={`Repetir ${last.name}`}
            style={{ width: 64, borderRadius: radius.md + 2, backgroundColor: t.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Repeat size={18} color={t.accent} />
            <Txt v="caption" color={t.accent}>{last.abbreviation}</Txt>
          </Pressable>
        ) : null}
        {types.map((st) => (
          <ShiftChip key={st.id} type={st} onPress={() => onPick(st.id)} width={96} compact />
        ))}
        <Pressable onPress={onClear} accessibilityLabel="Limpar dias selecionados"
          style={{ width: 64, borderRadius: radius.md + 2, backgroundColor: t.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <Eraser size={18} color={t.danger} />
          <Txt v="caption" color={t.danger}>Limpar</Txt>
        </Pressable>
      </ScrollView>
      <View />
    </Animated.View>
  );
}
