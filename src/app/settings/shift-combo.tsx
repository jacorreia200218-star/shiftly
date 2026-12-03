import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatMinutes } from '@/domain/dates';
import { COLOR_PALETTE, newId } from '@/domain/defaults';
import { entryNetMinutes } from '@/domain/hours';
import type { ShiftType } from '@/domain/types';
import { actions, useApp, useAppShallow } from '@/state';
import { Button, FieldRow, haptic, Screen, Section, ShiftBadge, ToggleRow, Txt } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

/** Sugere uma sigla com no máximo 4 caracteres (ex.: T+N, MTN). */
function comboAbbreviation(parts: ShiftType[]): string {
  const joined = parts.map((p) => p.abbreviation).join('+');
  if (joined.length <= 4) return joined;
  return parts.map((p) => p.abbreviation).join('').slice(0, 4);
}

/**
 * Cria um tipo de turno juntando os horários de turnos existentes, pela ordem
 * escolhida (ex.: Tarde 16:00–00:00 + Noite 00:00–08:00 = T+N, 16 horas).
 */
export default function ShiftComboScreen() {
  const t = useTheme();
  const types = useAppShallow((s) => s.shiftTypes.filter((x) => !x.archived && x.countsAsWork && x.defaultPeriods.length > 0));
  const count = useApp((s) => s.shiftTypes.length);
  const [picked, setPicked] = useState<ShiftType[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [abbr, setAbbr] = useState<string | null>(null);
  const [extra, setExtra] = useState(false);

  const periods = useMemo(() => picked.flatMap((p) => p.defaultPeriods), [picked]);
  const minutes = periods.length ? entryNetMinutes({ date: '2000-01-01', periods }) : 0;
  const autoName = picked.map((p) => p.name).join(' + ');
  const finalName = (name ?? autoName).trim();
  const finalAbbr = (abbr ?? comboAbbreviation(picked)).trim().toUpperCase();
  const valid = picked.length >= 2 && finalName !== '' && finalAbbr !== '';

  const save = async () => {
    if (!valid) return;
    const st: ShiftType = {
      id: newId('st'), name: finalName, abbreviation: finalAbbr,
      color: picked[picked.length - 1].color ?? COLOR_PALETTE[count % COLOR_PALETTE.length],
      category: 'work', defaultPeriods: periods, countsAsWork: true, isPaid: true,
      isNight: picked.some((p) => p.isNight), isOvertime: extra, order: count, archived: false, updatedAt: '',
    };
    await actions().saveShiftType(st);
    haptic('success');
    toast(`${finalName} criado`);
    router.back();
  };

  return (
    <Screen>
      <Txt v="callout" secondary style={{ marginTop: space.lg, marginHorizontal: space.xs }}>
        Toque nos turnos pela ordem em que acontecem. Ex.: Tarde e depois Noite para um T+N.
      </Txt>

      <Section title="Turnos">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 8 }}>
          {types.map((st) => (
            <Pressable key={st.id} onPress={() => { haptic(); setPicked([...picked, st]); }} accessibilityRole="button" accessibilityLabel={`Adicionar ${st.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', padding: 4, paddingRight: 12, borderRadius: radius.pill, backgroundColor: t.surfaceAlt }}>
              <ShiftBadge abbreviation={st.abbreviation} color={st.color} size="sm" />
              <Txt v="subhead" style={{ marginLeft: 6 }}>{st.name}</Txt>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Resultado">
        {picked.length === 0 ? (
          <View style={{ padding: space.lg }}><Txt v="subhead" tertiary>Ainda não escolheu nenhum turno.</Txt></View>
        ) : (
          <View style={{ padding: space.lg }}>
            {picked.map((p, i) => (
              <View key={`${p.id}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <ShiftBadge abbreviation={p.abbreviation} color={p.color} size="sm" />
                <Txt v="subhead" style={{ marginLeft: 8, flex: 1 }}>{p.defaultPeriods.map((x) => `${x.start}–${x.end}`).join(' + ')}</Txt>
                <Pressable onPress={() => setPicked(picked.filter((_, j) => j !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remover ${p.name}`}>
                  <X size={18} strokeWidth={1.75} color={t.textTertiary} />
                </Pressable>
              </View>
            ))}
            <Txt v="headline" style={{ marginTop: 4 }}>Total: {formatMinutes(minutes)}</Txt>
          </View>
        )}
      </Section>

      {picked.length >= 2 ? (
        <Section footer="Pode alterar o horário mais tarde, em Tipos de turno.">
          <FieldRow label="Sigla" value={finalAbbr} onChangeText={(v) => setAbbr(v.toUpperCase().slice(0, 4))} autoCapitalize="characters" maxLength={4} />
          <FieldRow label="Nome" value={name ?? autoName} onChangeText={setName} />
          <ToggleRow label="Horas extra" detail="Pagas à parte, ao preço das horas extra." value={extra} onChange={setExtra} />
        </Section>
      ) : null}

      <Button title="Criar turno" onPress={save} disabled={!valid} style={{ marginTop: space.xl }} />
    </Screen>
  );
}
