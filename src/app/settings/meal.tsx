import React from 'react';

import { formatMinutes } from '@/domain/dates';
import { intField, moneyField, update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { NumberFieldRow, Screen, Section, ToggleRow } from '@/ui/components';

export default function MealScreen() {
  const meal = useApp((s) => s.settings.meal);
  const set = (patch: Partial<typeof meal>) => update((s) => ({ ...s, meal: { ...s.meal, ...patch } }));
  return (
    <Screen>
      <Section footer="Pago por dia trabalhado (um dia com dois turnos conta uma vez). Dias de folga, baixa e dias sem informação não contam.">
        <ToggleRow label="Subsídio de alimentação" value={meal.enabled} onChange={(enabled) => set({ enabled })} />
        {meal.enabled ? <NumberFieldRow label="Valor diário" suffix="€" value={meal.dailyCents} {...moneyField} onCommit={(dailyCents) => set({ dailyCents })} /> : null}
      </Section>
      {meal.enabled ? (
        <>
          <Section title="Dias elegíveis">
            <ToggleRow label="Pago em dias de férias" value={meal.payOnVacation} onChange={(payOnVacation) => set({ payOnVacation })} />
            <ToggleRow label="Pago em dias de formação" value={meal.payOnTraining} onChange={(payOnTraining) => set({ payOnTraining })} />
            <ToggleRow label="Pago em dias de trabalho parcial" value={meal.payOnPartial} onChange={(payOnPartial) => set({ payOnPartial })} />
          </Section>
          {!meal.payOnPartial ? (
            <Section footer={`Dias com menos de ${formatMinutes(meal.partialThresholdMinutes)} de trabalho são considerados parciais.`}>
              <NumberFieldRow label="Mínimo para dia completo" suffix="min" keyboardType="number-pad" value={meal.partialThresholdMinutes} {...intField} onCommit={(partialThresholdMinutes) => set({ partialThresholdMinutes })} />
            </Section>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
