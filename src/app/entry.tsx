import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Minus, Moon, Plus, Trash2, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatLongDate, formatMinutes, hhmmToMinutes, isValidHHMM } from '@/domain/dates';
import { entryNetMinutes, periodGrossMinutes } from '@/domain/hours';
import type { ShiftPeriod } from '@/domain/types';
import { ShiftChip } from '@/features/shifts/QuickShiftBar';
import { actions, useApp } from '@/state';
import { Button, haptic, IconButton, TextArea, Txt } from '@/ui/components';
import { TimeField } from '@/ui/TimeField';
import { radius, space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

export default function EntryEditor() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const existing = useApp((s) => (params.id ? s.entries.find((e) => e.id === params.id) : undefined));
  const shiftTypes = useApp((s) => s.shiftTypes).filter((x) => !x.archived || x.id === existing?.shiftTypeId);
  const lastUsed = useApp((s) => s.lastUsedTypeId);
  const date = existing?.date ?? params.date ?? '';

  const initialType = existing?.shiftTypeId ?? lastUsed ?? shiftTypes[0]?.id ?? '';
  const [typeId, setTypeId] = useState(initialType);
  const [periods, setPeriods] = useState<ShiftPeriod[]>(
    () => existing?.periods.map((p) => ({ ...p })) ?? shiftTypes.find((x) => x.id === initialType)?.defaultPeriods.map((p) => ({ ...p })) ?? [],
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const type = shiftTypes.find((x) => x.id === typeId);
  const valid = periods.every((p) => isValidHHMM(p.start) && isValidHHMM(p.end) && p.breakMinutes >= 0 && p.breakMinutes < periodGrossMinutes(p));
  const net = useMemo(() => (valid ? entryNetMinutes({ date: date || '2000-01-01', periods }) : 0), [periods, valid, date]);

  if (!date) {
    return <View style={{ padding: space.xl }}><Txt>Turno não encontrado.</Txt></View>;
  }

  const chooseType = (id: string) => {
    setTypeId(id);
    if (!existing) {
      const st = shiftTypes.find((x) => x.id === id);
      setPeriods(st?.defaultPeriods.map((p) => ({ ...p })) ?? []);
    }
  };

  const updatePeriod = (i: number, patch: Partial<ShiftPeriod>) => setPeriods((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  const save = async () => {
    if (!type || !valid) return;
    await actions().saveEntry({ id: existing?.id, date, shiftTypeId: typeId, periods, notes: notes.trim() });
    haptic('success');
    toast(existing ? 'Turno atualizado' : 'Turno adicionado', { label: 'Desfazer', onPress: () => { actions().undo(); } });
    router.back();
  };

  const remove = async () => {
    if (!existing) return;
    await actions().deleteEntry(existing.id);
    toast('Turno eliminado', { label: 'Desfazer', onPress: () => { actions().undo(); } });
    router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.surface }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: existing ? 'Editar turno' : 'Novo turno',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Cancelar" hitSlop={8}>
              <Txt color={t.accent}>Cancelar</Txt>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: insets.bottom + 120 }} keyboardShouldPersistTaps="handled">
        <Txt v="headline">{formatLongDate(date)}</Txt>

        <Txt v="footnote" secondary style={{ marginTop: space.xl, marginBottom: space.sm }}>TIPO DE TURNO</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
          {shiftTypes.map((st) => (
            <View key={st.id} style={{ width: '25%', padding: 4 }}>
              <ShiftChip type={st} active={st.id === typeId} onPress={() => chooseType(st.id)} compact />
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.xl, marginBottom: space.sm }}>
          <Txt v="footnote" secondary style={{ flex: 1 }}>HORÁRIO</Txt>
          {periods.length > 0 ? <Txt v="headline" color={t.accent}>{valid ? formatMinutes(net) : '—'}</Txt> : null}
        </View>

        {periods.length === 0 ? (
          <Txt v="callout" secondary style={{ marginBottom: space.md }}>
            {type?.countsAsWork ? 'Sem horário definido.' : 'Este tipo não tem horário (não conta horas).'}
          </Txt>
        ) : null}

        {periods.map((p, i) => {
          const crosses = isValidHHMM(p.start) && isValidHHMM(p.end) && hhmmToMinutes(p.end) <= hhmmToMinutes(p.start);
          const badBreak = isValidHHMM(p.start) && isValidHHMM(p.end) && p.breakMinutes >= periodGrossMinutes(p);
          return (
            <Animated.View key={i} entering={FadeIn} layout={LinearTransition} style={{ backgroundColor: t.surfaceAlt, borderRadius: radius.lg, padding: space.md, marginBottom: space.md }}>
              {periods.length > 1 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm }}>
                  <Txt v="subhead" style={{ flex: 1, fontWeight: '600' }}>Período {i + 1}</Txt>
                  <IconButton label={`Remover período ${i + 1}`} size={30} onPress={() => setPeriods((ps) => ps.filter((_, j) => j !== i))} style={{ backgroundColor: 'transparent' }}>
                    <X size={18} color={t.textSecondary} />
                  </IconButton>
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <TimeField label="Início" value={p.start} onChange={(v) => updatePeriod(i, { start: v })} />
                <TimeField label="Fim" value={p.end} onChange={(v) => updatePeriod(i, { end: v })} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md }}>
                <Txt style={{ flex: 1 }}>Pausa</Txt>
                <IconButton label="Diminuir pausa" size={34} onPress={() => updatePeriod(i, { breakMinutes: Math.max(0, p.breakMinutes - 15) })}><Minus size={16} color={t.text} /></IconButton>
                <Txt v="headline" style={{ width: 70, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{p.breakMinutes} min</Txt>
                <IconButton label="Aumentar pausa" size={34} onPress={() => updatePeriod(i, { breakMinutes: p.breakMinutes + 15 })}><Plus size={16} color={t.text} /></IconButton>
              </View>
              {crosses ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
                  <Moon size={14} color={t.textSecondary} />
                  <Txt v="footnote" secondary style={{ marginLeft: 6 }}>Termina no dia seguinte</Txt>
                </View>
              ) : null}
              {badBreak ? <Txt v="footnote" color={t.danger} style={{ marginTop: space.sm }}>A pausa é maior do que o período.</Txt> : null}
            </Animated.View>
          );
        })}

        <Button
          title={periods.length ? 'Adicionar período' : 'Adicionar horário'}
          kind="plain"
          compact
          icon={<Plus size={18} color={t.accent} />}
          onPress={() => {
            const last = periods[periods.length - 1];
            setPeriods([...periods, last ? { start: last.end, end: last.end, breakMinutes: 0 } : { start: '08:00', end: '16:00', breakMinutes: 0 }]);
          }}
          style={{ alignSelf: 'flex-start' }}
        />

        <Txt v="footnote" secondary style={{ marginTop: space.xl, marginBottom: space.sm }}>OBSERVAÇÕES</Txt>
        <View style={{ backgroundColor: t.surfaceAlt, borderRadius: radius.lg }}>
          <TextArea value={notes} onChangeText={setNotes} placeholder="Ex.: troca com colega, formação…" accessibilityLabel="Observações" />
        </View>

        {existing ? (
          <Button title="Eliminar turno" kind="danger" icon={<Trash2 size={18} color={t.danger} />} onPress={remove} style={{ marginTop: space.xl }} />
        ) : null}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, paddingBottom: insets.bottom + space.md, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.separator }}>
        <Button title="Guardar" onPress={save} disabled={!type || !valid} />
      </View>
    </KeyboardAvoidingView>
  );
}
