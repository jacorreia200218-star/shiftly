import React from 'react';
import { View } from 'react-native';

import { formatMoney } from '@/domain/money';
import { effectiveHourlyRate } from '@/domain/salary';
import { moneyField, update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { NumberFieldRow, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/ui/components';
import { space } from '@/ui/theme';

export default function SalaryScreen() {
  const settings = useApp((s) => s.settings);
  const sal = settings.salary;
  const set = (patch: Partial<typeof sal>) => update((s) => ({ ...s, salary: { ...s.salary, ...patch } }));
  const rate = effectiveHourlyRate(settings);

  return (
    <Screen>
      <View style={{ marginTop: space.lg }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>MODELO DE CÁLCULO</Txt>
        <Segmented
          value={sal.paymentModel}
          onChange={(paymentModel) => set({ paymentModel })}
          options={[{ value: 'monthly', label: 'Salário mensal fixo' }, { value: 'hourly', label: 'Por horas' }]}
        />
        <Txt v="footnote" secondary style={{ marginTop: space.sm, marginHorizontal: space.lg }}>
          {sal.paymentModel === 'monthly'
            ? 'Modelo A — recebe um salário base mensal; a aplicação acrescenta os suplementos e subsídios que configurar.'
            : 'Modelo B — a remuneração é calculada a partir das horas pagas registadas × valor/hora.'}
        </Txt>
      </View>

      {sal.paymentModel === 'monthly' ? (
        <>
          <Section title="Salário base">
            <NumberFieldRow label="Salário base mensal bruto" suffix="€" value={sal.baseSalaryCents} {...moneyField} onCommit={(baseSalaryCents) => set({ baseSalaryCents })} />
          </Section>
          <Section
            title="Valor/hora (para suplementos)"
            footer={sal.hourlyRateMode === 'derived'
              ? `Calculado: ${rate.explanation} = ${formatMoney(rate.cents)}/h. Usa as horas semanais definidas em Contrato. Se a sua instituição usa outra fórmula, indique o valor manualmente.`
              : 'Valor usado para calcular suplementos em percentagem e horas extra.'}
          >
            <ToggleRow label="Definir manualmente" value={sal.hourlyRateMode === 'manual'} onChange={(v) => set({ hourlyRateMode: v ? 'manual' : 'derived' })} />
            {sal.hourlyRateMode === 'manual' ? (
              <NumberFieldRow label="Valor/hora" suffix="€" value={sal.hourlyRateCents} {...moneyField} onCommit={(hourlyRateCents) => set({ hourlyRateCents })} />
            ) : (
              <Row label="Valor/hora calculado" value={`${formatMoney(rate.cents)}`} />
            )}
          </Section>
        </>
      ) : (
        <Section title="Valor/hora" footer="As horas pagas incluem os turnos que contam como trabalho e os tipos marcados como remunerados (ex.: férias com horário definido).">
          <NumberFieldRow label="Valor por hora" suffix="€" value={sal.hourlyRateCents} {...moneyField} onCommit={(hourlyRateCents) => set({ hourlyRateCents })} />
        </Section>
      )}

      <Txt v="footnote" secondary style={{ marginTop: space.xl, marginHorizontal: space.lg }}>
        Todos os valores são estimativas configuradas por si. A aplicação não assume tabelas salariais nem regras de nenhuma instituição.
      </Txt>
    </Screen>
  );
}
