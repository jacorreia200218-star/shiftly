import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { COLOR_PALETTE, newId } from '@/domain/defaults';
import type { DayCategory, ShiftType } from '@/domain/types';
import { PeriodsEditor } from '@/features/settings/PeriodsEditor';
import { actions, useApp, useAppShallow } from '@/state';
import { Button, FieldRow, haptic, Screen, Section, ShiftBadge, ToggleRow, Txt } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';
import { confirm } from '@/ui/confirm';
import { toast } from '@/ui/toast';

const CATEGORIES: { value: DayCategory; label: string }[] = [
  { value: 'work', label: 'Trabalho' }, { value: 'off', label: 'Folga' }, { value: 'vacation', label: 'Férias' },
  { value: 'sick', label: 'Baixa' }, { value: 'training', label: 'Formação' }, { value: 'hourBank', label: 'Banco de horas' },
  { value: 'other', label: 'Outro' },
];

export default function ShiftTypeEditor() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = useApp((s) => s.shiftTypes.find((x) => x.id === id));
  const count = useApp((s) => s.shiftTypes.length);
  const supplements = useAppShallow((s) => s.supplements.filter((r) => r.kind !== 'overtime'));
  const workTypeIds = useAppShallow((s) => s.shiftTypes.filter((x) => x.countsAsWork).map((x) => x.id));
  const [draft, setDraft] = useState<ShiftType>(() => existing ?? {
    id: newId('st'), name: '', abbreviation: '', color: COLOR_PALETTE[count % COLOR_PALETTE.length], category: 'work',
    defaultPeriods: [{ start: '08:00', end: '16:00', breakMinutes: 0 }], countsAsWork: true, isPaid: true, isNight: false,
    order: count, archived: false, updatedAt: '',
  });
  const [ruleTypes, setRuleTypes] = useState<Record<string, string[]>>(() => Object.fromEntries(supplements.map((r) => [r.id, r.shiftTypeIds])));
  const set = (patch: Partial<ShiftType>) => setDraft((d) => ({ ...d, ...patch }));
  const valid = draft.name.trim() !== '' && draft.abbreviation.trim() !== '';

  const appliesTo = (ruleId: string) => {
    const ids = ruleTypes[ruleId] ?? [];
    return ids.length === 0 || ids.includes(draft.id);
  };
  const toggleRule = (ruleId: string, on: boolean) => {
    const ids = ruleTypes[ruleId] ?? [];
    let next: string[];
    if (on) next = ids.length === 0 ? [] : [...new Set([...ids, draft.id])];
    else next = (ids.length === 0 ? [...new Set([...workTypeIds, draft.id])] : ids).filter((x) => x !== draft.id);
    setRuleTypes({ ...ruleTypes, [ruleId]: next });
  };

  const save = async () => {
    if (!valid) return;
    await actions().saveShiftType({ ...draft, name: draft.name.trim(), abbreviation: draft.abbreviation.trim().toUpperCase() });
    for (const r of supplements) {
      const next = ruleTypes[r.id] ?? [];
      if (JSON.stringify(next) !== JSON.stringify(r.shiftTypeIds)) await actions().saveSupplement({ ...r, shiftTypeIds: next });
    }
    haptic('success');
    toast('Tipo de turno guardado');
    router.back();
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: space.lg }}>
        <ShiftBadge abbreviation={draft.abbreviation || '?'} color={draft.color} size="lg" />
        <Txt v="headline" style={{ marginTop: space.sm }}>{draft.name || 'Novo tipo de turno'}</Txt>
      </View>

      <Section>
        <FieldRow label="Sigla" value={draft.abbreviation} onChangeText={(v) => set({ abbreviation: v.toUpperCase().slice(0, 4) })} placeholder="Ex.: M" autoCapitalize="characters" maxLength={4} />
        <FieldRow label="Nome" value={draft.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Manhã" />
      </Section>

      <Section title="Cor">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 10 }}>
          {COLOR_PALETTE.map((c) => (
            <Pressable key={c} onPress={() => { haptic(); set({ color: c }); }} accessibilityRole="radio" accessibilityState={{ checked: draft.color === c }} accessibilityLabel={`Cor ${c}`}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c, alignItems: 'center', justifyContent: 'center' }}>
              {draft.color === c ? <Check size={18} color="#fff" strokeWidth={3} /> : null}
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Tipo de dia" footer="Permite distinguir folgas confirmadas de férias, baixas, formação ou dias sem informação.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 8 }}>
          {CATEGORIES.map((c) => {
            const on = draft.category === c.value;
            return (
              <Pressable key={c.value} onPress={() => {
                haptic();
                const work = c.value === 'work';
                set({ category: c.value, countsAsWork: work ? true : c.value === 'training' ? draft.countsAsWork : false });
              }}
                accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? t.accent : t.surfaceAlt }}>
                <Txt v="subhead" color={on ? '#fff' : t.text}>{c.label}</Txt>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title="Regras">
        <ToggleRow label="Conta como horas trabalhadas" value={draft.countsAsWork} onChange={(countsAsWork) => set({ countsAsWork })} />
        <ToggleRow label="Remunerado" detail="No modelo por horas, as horas deste tipo são pagas mesmo que não contem como trabalho (ex.: férias)." value={draft.isPaid} onChange={(isPaid) => set({ isPaid })} />
        <ToggleRow label="Turno noturno" detail="Conta nos resumos como turno noturno." value={draft.isNight} onChange={(isNight) => set({ isNight })} />
        {draft.countsAsWork ? (
          <ToggleRow label="Horas extra" detail="As horas deste turno são pagas à parte, ao preço das horas extra (Definições › Suplementos)." value={!!draft.isOvertime} onChange={(isOvertime) => set({ isOvertime })} />
        ) : null}
      </Section>

      <Txt v="footnote" secondary style={{ marginTop: space.xl, marginLeft: space.lg, marginBottom: space.sm }}>HORÁRIO PREDEFINIDO</Txt>
      <PeriodsEditor periods={draft.defaultPeriods} onChange={(defaultPeriods) => set({ defaultPeriods })} />
      <Txt v="footnote" secondary style={{ marginTop: space.sm, marginHorizontal: space.lg }}>
        Para turnos compostos (ex.: M+T com intervalo), adicione dois períodos — as horas não são contadas duas vezes.
      </Txt>

      {draft.countsAsWork && supplements.length ? (
        <Section title="Suplementos aplicáveis" footer="Desative para que um suplemento não se aplique a este tipo de turno.">
          {supplements.map((r) => (
            <ToggleRow key={r.id} label={r.name} detail={r.enabled ? undefined : 'Suplemento desativado'} value={appliesTo(r.id)} onChange={(v) => toggleRule(r.id, v)} />
          ))}
        </Section>
      ) : null}

      <Button title="Guardar" onPress={save} disabled={!valid} style={{ marginTop: space.xl }} />
      {existing ? (
        existing.archived ? (
          <Button title="Reativar" kind="secondary" onPress={async () => { await actions().saveShiftType({ ...draft, archived: false }); router.back(); }} style={{ marginTop: space.md }} />
        ) : (
          <Button title="Eliminar tipo de turno" kind="danger" style={{ marginTop: space.md }} onPress={() => confirm(
            'Eliminar tipo de turno?',
            'Se existirem turnos registados com este tipo, será arquivado para não perder o histórico.',
            async () => { await actions().deleteShiftType(existing.id); router.back(); },
          )} />
        )
      ) : null}
    </Screen>
  );
}
