import React from 'react';
import { Pressable, View } from 'react-native';

import { formatMinutes, parseISO, todayISO, WEEKDAYS_SHORT_PT } from '@/domain/dates';
import { referenceMinutes } from '@/domain/hours';
import { decimalField, update } from '@/features/settings/helpers';
import { useApp, useHolidays } from '@/state';
import { haptic, NumberFieldRow, Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';

export default function ContractScreen() {
  const t = useTheme();
  const c = useApp((s) => s.settings.contract);
  const holidays = useHolidays();
  const set = (patch: Partial<typeof c>) => update((s) => ({ ...s, contract: { ...s.contract, ...patch } }));
  const { y, m } = parseISO(todayISO());
  const ref = referenceMinutes(c, y, m, holidays);

  return (
    <Screen>
      <Section title="Horário contratual">
        <NumberFieldRow label="Horas semanais" suffix="h" value={c.weeklyHours} {...decimalField} onCommit={(weeklyHours) => set({ weeklyHours })} />
      </Section>

      <View style={{ marginTop: space.xl }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>DIAS DE TRABALHO HABITUAIS</Txt>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEKDAYS_SHORT_PT.map((w, i) => {
            const d = i + 1;
            const on = c.usualWorkDays.includes(d);
            return (
              <Pressable
                key={w}
                onPress={() => { haptic(); set({ usualWorkDays: on ? c.usualWorkDays.filter((x) => x !== d) : [...c.usualWorkDays, d].sort() }); }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={w}
                style={{ flex: 1, paddingVertical: 12, borderRadius: radius.md, alignItems: 'center', backgroundColor: on ? t.accent : t.surface }}
              >
                <Txt v="subhead" color={on ? '#fff' : t.text} style={{ fontWeight: '600' }}>{w}</Txt>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ marginTop: space.xl }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>HORAS MENSAIS DE REFERÊNCIA</Txt>
        <Segmented
          value={c.referenceMode}
          onChange={(referenceMode) => set({ referenceMode })}
          options={[{ value: 'businessDays', label: 'Dias úteis' }, { value: 'weekly52', label: 'Média' }, { value: 'fixed', label: 'Fixas' }]}
        />
        <Txt v="footnote" secondary style={{ marginTop: space.sm, marginHorizontal: space.lg }}>
          {c.referenceMode === 'businessDays' && 'Horas diárias (semanais ÷ dias habituais) × dias habituais do mês, excluindo feriados e dias de férias, baixa ou formação registados.'}
          {c.referenceMode === 'weekly52' && 'Horas semanais × 52 ÷ 12 (igual todos os meses).'}
          {c.referenceMode === 'fixed' && 'Um valor fixo definido por si.'}
        </Txt>
      </View>
      <Section>
        {c.referenceMode === 'fixed' ? (
          <NumberFieldRow label="Horas mensais" suffix="h" value={c.fixedMonthlyHours} {...decimalField} onCommit={(fixedMonthlyHours) => set({ fixedMonthlyHours })} />
        ) : null}
        <Row label="Referência neste mês" value={formatMinutes(ref)} />
      </Section>

      <Section title="Horas extraordinárias" footer="Quando ativo, as horas trabalhadas acima da referência mensal são consideradas extraordinárias. O valor pago é definido no suplemento «Horas extraordinárias».">
        <ToggleRow label="Calcular horas extra" value={c.overtimeEnabled} onChange={(overtimeEnabled) => set({ overtimeEnabled })} />
      </Section>
    </Screen>
  );
}
