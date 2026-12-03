import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { WEEKDAYS_SHORT_PT } from '@/domain/dates';
import { newId } from '@/domain/defaults';
import { amountForMinutes, amountForMinutesPct, formatMoney } from '@/domain/money';
import { effectiveHourlyRate } from '@/domain/salary';
import type { HolidayFilter, RoundingMode, SupplementKind, SupplementRule } from '@/domain/types';
import { moneyField, percentField } from '@/features/settings/helpers';
import { actions, useApp, useAppShallow } from '@/state';
import { Button, FieldRow, haptic, NumberFieldRow, Screen, Section, Segmented, ShiftBadge, ToggleRow, Txt } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { TimeField } from '@/ui/TimeField';
import { radius, space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

const KINDS: { value: SupplementKind; label: string }[] = [
  { value: 'night', label: 'Noturno' }, { value: 'saturday', label: 'Sábado' }, { value: 'sunday', label: 'Domingo' },
  { value: 'holiday', label: 'Feriado' }, { value: 'overtime', label: 'Horas extra' }, { value: 'other', label: 'Outro' },
];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => { haptic(); onPress(); }} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}
      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: on ? t.accent : t.surfaceAlt }}>
      <Txt v="subhead" color={on ? '#fff' : t.text}>{label}</Txt>
    </Pressable>
  );
}

export default function SupplementEditor() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = useApp((s) => s.supplements.find((r) => r.id === id));
  const count = useApp((s) => s.supplements.length);
  const settings = useApp((s) => s.settings);
  const shiftTypes = useAppShallow((s) => s.shiftTypes.filter((x) => x.countsAsWork && !x.archived));
  const [r, setR] = useState<SupplementRule>(() => existing ?? {
    id: newId('sup'), name: '', kind: 'other', enabled: true, calculationType: 'percentage', value: 0, application: 'perHour',
    applicableDays: [], holidayFilter: 'any', startTime: null, endTime: null, cumulative: true, roundingMode: 'none',
    roundingMinutes: 0, shiftTypeIds: [], order: count, updatedAt: '',
  });
  const set = (patch: Partial<SupplementRule>) => setR((x) => ({ ...x, ...patch }));
  const isOT = r.kind === 'overtime';
  const hourly = effectiveHourlyRate(settings).cents;

  const isRate = r.calculationType === 'rate';
  // Ao indicar um valor pela primeira vez, o suplemento fica ativo.
  const commitValue = (value: number) => set({ value, enabled: value > 0 && r.value === 0 ? true : r.enabled });
  const example = isRate
    ? (isOT && settings.salary.paymentModel === 'monthly'
      ? `Cada hora extra é paga a ${formatMoney(r.value)}.`
      : `Estas horas passam a valer ${formatMoney(r.value)}/h. Como a hora normal (${formatMoney(hourly)}) já está paga, soma ${formatMoney(Math.max(0, r.value - hourly))} por hora.`)
    : r.calculationType === 'percentage'
    ? (r.application === 'perShift' && !isOT ? `Num turno de 8h: ${formatMoney(amountForMinutesPct(480, hourly, r.value))}` : `1 hora: ${formatMoney(amountForMinutesPct(60, hourly, r.value))} (valor/hora atual ${formatMoney(hourly)})`)
    : (r.application === 'perShift' && !isOT ? `Por turno: ${formatMoney(r.value)}` : `1 hora: ${formatMoney(amountForMinutes(60, r.value))}`);

  const save = async () => {
    if (!r.name.trim()) return;
    await actions().saveSupplement({ ...r, name: r.name.trim() });
    haptic('success');
    toast('Suplemento guardado');
    router.back();
  };

  return (
    <Screen>
      <Section>
        <FieldRow label="Nome" value={r.name} onChangeText={(name) => set({ name })} placeholder="Ex.: Trabalho noturno" />
        <ToggleRow label="Ativo" value={r.enabled} onChange={(enabled) => set({ enabled })} />
      </Section>

      <Section title="Tipo">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 8 }}>
          {KINDS.map((k) => <Chip key={k.value} label={k.label} on={r.kind === k.value} onPress={() => set({ kind: k.value })} />)}
        </View>
      </Section>

      <View style={{ marginTop: space.xl }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>CÁLCULO</Txt>
        <Segmented value={r.calculationType} onChange={(calculationType) => set({ calculationType, value: 0, ...(calculationType === 'rate' ? { application: 'perHour' as const } : null) })}
          options={[{ value: 'rate', label: 'Preço/hora' }, { value: 'percentage', label: 'Percentagem' }, { value: 'fixed', label: 'Valor extra' }]} />
        {!isOT && !isRate ? (
          <Segmented style={{ marginTop: space.sm }} value={r.application} onChange={(application) => set({ application })}
            options={[{ value: 'perHour', label: 'Por hora' }, { value: 'perShift', label: 'Por turno' }]} />
        ) : null}
      </View>
      <Section footer={
        isRate
          ? (isOT
            ? 'Preço de cada hora extra. Conta as horas dos turnos marcados como "Horas extra" e, se ativo no contrato, as horas acima da referência mensal.'
            : 'Preço por hora para as horas que cumprem as condições abaixo (ex.: noite, sábado, domingo ou feriado).')
          : isOT
          ? 'Valor pago por cada hora extra. No modelo mensal as horas extra não estão incluídas no salário base (ex.: 125 % = hora + acréscimo); no modelo por horas já estão pagas pelo valor/hora (indique só o acréscimo).'
          : r.application === 'perHour'
            ? 'Aplica-se às horas trabalhadas que cumprem as condições abaixo.'
            : 'Aplica-se uma única vez por turno que cumpra as condições (evita pagar o mesmo suplemento por cada hora).'
      }>
        {isRate ? (
          <NumberFieldRow label={isOT ? 'Preço por hora extra' : 'Preço por hora'} suffix="€" value={r.value} {...moneyField} onCommit={commitValue} />
        ) : r.calculationType === 'percentage' ? (
          <NumberFieldRow label={r.application === 'perShift' && !isOT ? '% do valor do turno' : '% do valor/hora'} suffix="%" value={r.value} {...percentField} onCommit={commitValue} />
        ) : (
          <NumberFieldRow label={r.application === 'perShift' && !isOT ? 'Valor por turno' : 'Valor por hora'} suffix="€" value={r.value} {...moneyField} onCommit={commitValue} />
        )}
        <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md }}>
          <Txt v="footnote" secondary>{example}</Txt>
        </View>
      </Section>

      {!isOT ? (
        <>
          <Section title="Dias da semana" footer="Sem nenhum dia selecionado, aplica-se a todos os dias.">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 6 }}>
              {WEEKDAYS_SHORT_PT.map((w, i) => (
                <Chip key={w} label={w} on={r.applicableDays.includes(i + 1)}
                  onPress={() => set({ applicableDays: r.applicableDays.includes(i + 1) ? r.applicableDays.filter((d) => d !== i + 1) : [...r.applicableDays, i + 1].sort() })} />
              ))}
            </View>
          </Section>

          <View style={{ marginTop: space.xl }}>
            <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>FERIADOS</Txt>
            <Segmented<HolidayFilter> value={r.holidayFilter} onChange={(holidayFilter) => set({ holidayFilter })}
              options={[{ value: 'any', label: 'Indiferente' }, { value: 'only', label: 'Só feriados' }, { value: 'exclude', label: 'Excluir' }]} />
          </View>

          <Section title="Horário" footer="As horas entre o início e o fim (ex.: 22:00–07:00 atravessa a meia-noite). A pausa é distribuída proporcionalmente pelo turno.">
            <ToggleRow label="Apenas num intervalo horário" value={!!r.startTime} onChange={(v) => set(v ? { startTime: '22:00', endTime: '07:00' } : { startTime: null, endTime: null })} />
            {r.startTime && r.endTime ? (
              <View style={{ flexDirection: 'row', gap: space.md, padding: space.lg }}>
                <TimeField label="Início" value={r.startTime} onChange={(startTime) => set({ startTime })} />
                <TimeField label="Fim" value={r.endTime} onChange={(endTime) => set({ endTime })} />
              </View>
            ) : null}
          </Section>

          <Section title="Acumulação" footer="Se desativar, nas horas em que vários suplementos não acumuláveis coincidem aplica-se apenas o de maior valor.">
            <ToggleRow label="Acumula com outros suplementos" value={r.cumulative} onChange={(cumulative) => set({ cumulative })} />
          </Section>

          <Section title="Tipos de turno" footer="Sem nenhum selecionado, aplica-se a todos os turnos que contam como trabalho.">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: space.md, gap: 8 }}>
              {shiftTypes.map((st) => {
                const on = r.shiftTypeIds.includes(st.id);
                return (
                  <Pressable key={st.id} onPress={() => { haptic(); set({ shiftTypeIds: on ? r.shiftTypeIds.filter((x) => x !== st.id) : [...r.shiftTypeIds, st.id] }); }}
                    accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={st.name}
                    style={{ flexDirection: 'row', alignItems: 'center', padding: 4, paddingRight: 12, borderRadius: radius.pill, backgroundColor: on ? t.accentSoft : t.surfaceAlt, borderWidth: 1.5, borderColor: on ? t.accent : 'transparent' }}>
                    <ShiftBadge abbreviation={st.abbreviation} color={st.color} size="sm" />
                    <Txt v="subhead" style={{ marginLeft: 6 }}>{st.name}</Txt>
                  </Pressable>
                );
              })}
            </View>
          </Section>
        </>
      ) : null}

      <View style={{ marginTop: space.xl }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>ARREDONDAMENTO {isOT ? 'DAS HORAS EXTRA' : 'POR TURNO'}</Txt>
        <Segmented<RoundingMode> value={r.roundingMode} onChange={(roundingMode) => set({ roundingMode, roundingMinutes: roundingMode === 'none' ? 0 : r.roundingMinutes || 30 })}
          options={[{ value: 'none', label: 'Nenhum' }, { value: 'down', label: 'Abaixo' }, { value: 'nearest', label: 'Próximo' }, { value: 'up', label: 'Acima' }]} />
        {r.roundingMode !== 'none' ? (
          <Segmented style={{ marginTop: space.sm }} value={String(r.roundingMinutes)} onChange={(v) => set({ roundingMinutes: Number(v) })}
            options={[{ value: '15', label: '15 min' }, { value: '30', label: '30 min' }, { value: '60', label: '1 hora' }]} />
        ) : null}
      </View>

      <Button title="Guardar" onPress={save} disabled={!r.name.trim()} style={{ marginTop: space.xl }} />
      {existing ? (
        <Button title="Eliminar suplemento" kind="danger" style={{ marginTop: space.md }}
          onPress={() => confirm('Eliminar suplemento?', 'Os cálculos serão atualizados imediatamente.', async () => { await actions().deleteSupplement(existing.id); router.back(); })} />
      ) : null}
    </Screen>
  );
}
