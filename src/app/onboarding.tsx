import { router } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMinutes, WEEKDAYS_SHORT_PT } from '@/domain/dates';
import { entryNetMinutes } from '@/domain/hours';
import { decimalField, moneyField, percentField, update } from '@/features/settings/helpers';
import { actions, useApp, useAppShallow } from '@/state';
import { Button, haptic, NumberFieldRow, Section, Segmented, ShiftBadge, ToggleRow, Txt } from '@/ui/components';
import { TimeField } from '@/ui/TimeField';
import { radius, space, useTheme } from '@/ui/theme';

const STEPS = 5;

export default function Onboarding() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);

  const finish = async () => {
    await update((s) => ({ ...s, onboardingDone: true }));
    router.replace('/');
  };
  const next = () => { haptic(); if (step < STEPS - 1) setStep(step + 1); else finish(); };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? t.accent : t.separator }} />
          ))}
        </View>
        <Pressable onPress={finish} accessibilityRole="button" accessibilityLabel="Saltar configuração" hitSlop={10} style={{ marginLeft: space.lg }}>
          <Txt color={t.accent}>Saltar</Txt>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <Animated.View key={step} entering={FadeInRight.duration(250)} exiting={FadeOutLeft.duration(150)}>
          {step === 0 && <Welcome />}
          {step === 1 && <SalaryStep />}
          {step === 2 && <ContractStep />}
          {step === 3 && <ShiftsStep />}
          {step === 4 && <SupplementsStep />}
        </Animated.View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, paddingBottom: insets.bottom + space.lg, backgroundColor: t.bg, flexDirection: 'row', gap: space.md }}>
        {step > 0 ? <Button title="Voltar" kind="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        <Button title={step === 0 ? 'Começar' : step === STEPS - 1 ? 'Abrir calendário' : 'Continuar'} onPress={next} style={{ flex: 2 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Header({ title, text }: { title: string; text: string }) {
  return (
    <View style={{ marginTop: space.xl, marginBottom: space.md }}>
      <Txt v="largeTitle">{title}</Txt>
      <Txt v="callout" secondary style={{ marginTop: space.sm }}>{text}</Txt>
    </View>
  );
}

function Welcome() {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', marginTop: 80 }}>
      <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
        <CalendarDays size={48} color="#fff" />
      </View>
      <Txt v="largeTitle" style={{ marginTop: space.xl, fontSize: 40 }}>Shiftly</Txt>
      <Txt v="body" secondary center style={{ marginTop: space.md, paddingHorizontal: space.lg }}>
        Organize os seus turnos, acompanhe as horas trabalhadas e saiba quanto vai receber no fim do mês.
      </Txt>
      <Txt v="footnote" tertiary center style={{ marginTop: space.xxl, paddingHorizontal: space.xl }}>
        Os próximos passos são opcionais — pode alterar tudo mais tarde nas Definições.
      </Txt>
    </View>
  );
}

function SalaryStep() {
  const sal = useApp((s) => s.settings.salary);
  const set = (patch: Partial<typeof sal>) => update((s) => ({ ...s, salary: { ...s.salary, ...patch } }));
  return (
    <View>
      <Header title="Remuneração" text="Indique como é paga. Se preferir, deixe em branco e registe só os turnos." />
      <Segmented value={sal.paymentModel} onChange={(paymentModel) => set({ paymentModel })}
        options={[{ value: 'monthly', label: 'Salário mensal' }, { value: 'hourly', label: 'Por horas' }]} />
      <Section>
        {sal.paymentModel === 'monthly'
          ? <NumberFieldRow label="Salário base bruto" suffix="€" placeholder="Opcional" value={sal.baseSalaryCents} {...moneyField} onCommit={(baseSalaryCents) => set({ baseSalaryCents })} />
          : <NumberFieldRow label="Valor por hora" suffix="€" placeholder="Opcional" value={sal.hourlyRateCents} {...moneyField} onCommit={(hourlyRateCents) => set({ hourlyRateCents })} />}
      </Section>
    </View>
  );
}

function ContractStep() {
  const t = useTheme();
  const c = useApp((s) => s.settings.contract);
  const set = (patch: Partial<typeof c>) => update((s) => ({ ...s, contract: { ...s.contract, ...patch } }));
  return (
    <View>
      <Header title="Horário contratual" text="Usado para calcular as horas de referência do mês e o valor/hora." />
      <Section>
        <NumberFieldRow label="Horas por semana" suffix="h" value={c.weeklyHours} {...decimalField} onCommit={(weeklyHours) => set({ weeklyHours })} />
      </Section>
      <Txt v="footnote" secondary style={{ marginTop: space.xl, marginLeft: space.lg, marginBottom: space.sm }}>DIAS HABITUAIS</Txt>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {WEEKDAYS_SHORT_PT.map((w, i) => {
          const on = c.usualWorkDays.includes(i + 1);
          return (
            <Pressable key={w} onPress={() => { haptic(); set({ usualWorkDays: on ? c.usualWorkDays.filter((d) => d !== i + 1) : [...c.usualWorkDays, i + 1].sort() }); }}
              accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={w}
              style={{ flex: 1, paddingVertical: 12, borderRadius: radius.md, alignItems: 'center', backgroundColor: on ? t.accent : t.surface }}>
              <Txt v="subhead" color={on ? '#fff' : t.text} style={{ fontWeight: '600' }}>{w}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ShiftsStep() {
  const t = useTheme();
  const types = useAppShallow((s) => s.shiftTypes.filter((x) => !x.archived && x.defaultPeriods.length === 1));
  return (
    <View>
      <Header title="Turnos habituais" text="Os horários abaixo são apenas exemplos. Ajuste-os ao seu serviço." />
      {types.map((st) => {
        const p = st.defaultPeriods[0];
        const setP = (patch: Partial<typeof p>) => actions().saveShiftType({ ...st, defaultPeriods: [{ ...p, ...patch }] });
        return (
          <View key={st.id} style={{ backgroundColor: t.surface, borderRadius: radius.lg, padding: space.md, marginBottom: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm }}>
              <ShiftBadge abbreviation={st.abbreviation} color={st.color} />
              <Txt v="headline" style={{ marginLeft: space.sm, flex: 1 }}>{st.name}</Txt>
              <Txt secondary>{formatMinutes(entryNetMinutes({ date: '2000-01-01', periods: st.defaultPeriods }))}</Txt>
            </View>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <TimeField label="Entrada" value={p.start} onChange={(start) => setP({ start })} />
              <TimeField label="Saída" value={p.end} onChange={(end) => setP({ end })} />
            </View>
          </View>
        );
      })}
      <Txt v="footnote" secondary style={{ marginTop: space.sm }}>Pausas, cores, novos tipos e turnos com vários períodos: Definições › Tipos de turno.</Txt>
    </View>
  );
}

function SupplementsStep() {
  const rules = useAppShallow((s) => s.supplements.filter((r) => r.kind !== 'overtime' && r.kind !== 'other'));
  return (
    <View>
      <Header title="Suplementos" text="Ative apenas os que recebe e indique a percentagem sobre o valor/hora. Regras mais detalhadas (valores fixos, por turno, horários) nas Definições." />
      {rules.map((r) => (
        <Section key={r.id}>
          <ToggleRow label={r.name} detail={r.startTime ? `${r.startTime}–${r.endTime}` : undefined} value={r.enabled} onChange={(enabled) => actions().saveSupplement({ ...r, enabled })} />
          {r.enabled ? (
            <NumberFieldRow label="Percentagem do valor/hora" suffix="%" value={r.calculationType === 'percentage' ? r.value : 0} {...percentField}
              onCommit={(value) => actions().saveSupplement({ ...r, calculationType: 'percentage', value })} />
          ) : null}
        </Section>
      ))}
    </View>
  );
}
