import React from 'react';

import { intField, update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { NumberFieldRow, Screen, Section, ToggleRow } from '@/ui/components';

export default function AlertsScreen() {
  const a = useApp((s) => s.settings.alerts);
  const set = (patch: Partial<typeof a>) => update((s) => ({ ...s, alerts: { ...s.alerts, ...patch } }));
  return (
    <Screen>
      <Section footer="Os alertas são apenas informativos e usam os limites que definir aqui. Não indicam qualquer violação legal — isso depende do seu enquadramento contratual.">
        <ToggleRow label="Mostrar alertas no calendário" value={a.enabled} onChange={(enabled) => set({ enabled })} />
      </Section>
      {a.enabled ? (
        <Section title="Limites" footer="Use 0 para desativar um alerta.">
          <NumberFieldRow label="Máx. dias seguidos de trabalho" suffix="dias" keyboardType="number-pad" value={a.maxConsecutiveDays} {...intField} onCommit={(maxConsecutiveDays) => set({ maxConsecutiveDays })} />
          <NumberFieldRow label="Descanso mínimo entre turnos" suffix="h" keyboardType="number-pad" value={a.minRestHours} {...intField} onCommit={(minRestHours) => set({ minRestHours })} />
          <NumberFieldRow label="Margem sobre a referência mensal" suffix="%" keyboardType="number-pad" value={a.monthlyHoursMarginPct} {...intField} onCommit={(monthlyHoursMarginPct) => set({ monthlyHoursMarginPct })} detail="Alerta quando as horas do mês ultrapassam a referência mais esta margem." />
        </Section>
      ) : null}
    </Screen>
  );
}
