import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { daysInMonth, formatHoursDecimal, formatMinutes, MONTHS_PT, MONTHS_SHORT_PT, shiftMonth } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import { computeMonthSummary, type MonthlySummary } from '@/domain/summary';
import type { DayCategory } from '@/domain/types';
import { useAppShallow, useHolidays, useTypeMap } from '@/state';
import { useUI } from '@/state/ui';
import { BarChart, HBar } from '@/ui/BarChart';
import { Card, EmptyState, IconButton, LargeTitle, Screen, Segmented, Stat, Txt } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

type Period = 'month' | 'quarter' | 'year';

const CATEGORY_LABEL: Record<DayCategory, string> = {
  work: 'Trabalho', off: 'Folgas', vacation: 'Férias', sick: 'Baixa', training: 'Formação', hourBank: 'Banco de horas', other: 'Outros',
};

export default function StatsScreen() {
  const t = useTheme();
  const [period, setPeriod] = useState<Period>('month');
  const { month: { y, m }, setMonth } = useUI();
  const data = useAppShallow((s) => ({ entries: s.entries, shiftTypes: s.shiftTypes, supplements: s.supplements, settings: s.settings }));
  const types = useTypeMap();
  const holidays = useHolidays();

  // Meses do período selecionado e meses do gráfico
  const { periodMonths, chartMonths, title } = useMemo(() => {
    if (period === 'month') {
      return {
        periodMonths: [{ y, m }],
        chartMonths: Array.from({ length: 6 }, (_, i) => shiftMonth(y, m, i - 5)),
        title: `${MONTHS_PT[m - 1]} ${y}`,
      };
    }
    if (period === 'quarter') {
      const q = Math.floor((m - 1) / 3);
      const months = [0, 1, 2].map((i) => ({ y, m: q * 3 + i + 1 }));
      return { periodMonths: months, chartMonths: months, title: `${q + 1}.º trimestre ${y}` };
    }
    const months = Array.from({ length: 12 }, (_, i) => ({ y, m: i + 1 }));
    return { periodMonths: months, chartMonths: months, title: String(y) };
  }, [period, y, m]);

  const cache = useMemo(() => {
    const map = new Map<string, MonthlySummary>();
    for (const mm of [...periodMonths, ...chartMonths]) {
      const k = `${mm.y}-${mm.m}`;
      if (!map.has(k)) map.set(k, computeMonthSummary(data, mm.y, mm.m, { types, holidays }));
    }
    return map;
  }, [data, periodMonths, chartMonths, types, holidays]);

  const sums = periodMonths.map((mm) => cache.get(`${mm.y}-${mm.m}`)!);
  const totalMin = sums.reduce((s, x) => s + x.hours.workedMinutes, 0);
  const totalDays = sums.reduce((s, x) => s + x.hours.workedDays, 0);
  const totalOff = sums.reduce((s, x) => s + x.hours.categoryDays.off, 0);
  const totalSupp = sums.reduce((s, x) => s + x.salary.supplementsTotalCents, 0);
  const totalGross = sums.reduce((s, x) => s + x.salary.grossCents, 0);
  const calendarDays = periodMonths.reduce((s, mm) => s + daysInMonth(mm.y, mm.m), 0);
  const weeklyAvg = totalMin / (calendarDays / 7);
  const nights = sums.reduce((s, x) => s + x.hours.nightShifts, 0);

  const byType = new Map<string, number>();
  const byCat: Record<DayCategory, number> = { work: 0, off: 0, vacation: 0, sick: 0, training: 0, hourBank: 0, other: 0 };
  for (const s of sums) {
    for (const [id, n] of Object.entries(s.hours.countsByType)) byType.set(id, (byType.get(id) ?? 0) + n);
    for (const k of Object.keys(byCat) as DayCategory[]) byCat[k] += s.hours.categoryDays[k];
  }
  const typeRows = [...byType.entries()].map(([id, n]) => ({ t: types.get(id), n })).filter((r) => r.t).sort((a, b) => b.n - a.n);
  const maxType = Math.max(1, ...typeRows.map((r) => r.n));

  const chartBars = (fn: (s: MonthlySummary) => number) => chartMonths.map((mm) => ({
    label: MONTHS_SHORT_PT[mm.m - 1].slice(0, period === 'year' ? 1 : 3),
    value: fn(cache.get(`${mm.y}-${mm.m}`)!),
    highlight: mm.y === y && mm.m === m,
  }));

  const step = period === 'month' ? 1 : period === 'quarter' ? 3 : 12;
  const move = (d: number) => { const n = shiftMonth(y, m, d * step); setMonth(n.y, n.m); };
  const empty = sums.every((s) => s.hours.entriesCount === 0);

  return (
    <Screen header={<LargeTitle title="Estatísticas" />}>
      <Segmented<Period>
        value={period}
        onChange={setPeriod}
        options={[{ value: 'month', label: 'Mensal' }, { value: 'quarter', label: 'Trimestral' }, { value: 'year', label: 'Anual' }]}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.lg }}>
        <IconButton label="Período anterior" onPress={() => move(-1)} size={36}><ChevronLeft size={20} strokeWidth={1.75} color={t.text} /></IconButton>
        <Txt v="headline">{title}</Txt>
        <IconButton label="Período seguinte" onPress={() => move(1)} size={36}><ChevronRight size={20} strokeWidth={1.75} color={t.text} /></IconButton>
      </View>

      {period === 'month' && sums[0].alerts.length > 0 ? (
        <Card style={{ marginTop: space.lg, backgroundColor: t.warningSoft }}>
          {sums[0].alerts.map((al) => (
            <View key={al.id} style={{ flexDirection: 'row', marginBottom: 6 }}>
              <TriangleAlert size={16} color={t.warning} style={{ marginTop: 2, marginRight: 8 }} />
              <View style={{ flex: 1 }}>
                <Txt v="subhead" style={{ fontWeight: '600' }}>{al.title}</Txt>
                <Txt v="footnote" secondary>{al.detail}</Txt>
              </View>
            </View>
          ))}
          <Txt v="caption" tertiary>Alertas informativos (marcados com um ponto laranja no calendário), com base nos limites definidos em Definições › Alertas.</Txt>
        </Card>
      ) : null}

      {empty ? (
        <Card style={{ marginTop: space.lg }}>
          <EmptyState title="Sem turnos registados" message="Registe turnos no calendário para ver as estatísticas deste período." />
        </Card>
      ) : null}

      <Card style={{ marginTop: space.lg }}>
        <View style={{ flexDirection: 'row' }}>
          <Stat label="Total de horas" value={formatMinutes(totalMin)} />
          <Stat label="Média semanal" value={`${formatHoursDecimal(weeklyAvg)}h`} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: space.xl }}>
          <Stat label="Dias trabalhados" value={String(totalDays)} />
          <Stat label="Folgas" value={String(totalOff)} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: space.xl }}>
          <Stat label="Noites" value={String(nights)} />
          <Stat label="Suplementos" value={formatMoney(totalSupp)} />
        </View>
        {period !== 'month' ? (
          <View style={{ marginTop: space.lg }}>
            <Stat label="Rendimento bruto estimado" value={formatMoney(totalGross)} />
          </View>
        ) : null}
      </Card>

      <Card style={{ marginTop: space.lg }}>
        <Txt v="headline" style={{ marginBottom: space.md }}>Horas por mês</Txt>
        <BarChart bars={chartBars((s) => s.hours.workedMinutes)} format={(v) => `${Math.round(v / 60)}h`} />
      </Card>

      <Card style={{ marginTop: space.lg }}>
        <Txt v="headline" style={{ marginBottom: space.md }}>Evolução dos rendimentos</Txt>
        <BarChart bars={chartBars((s) => s.salary.grossCents)} format={(v) => `${Math.round(v / 100)}€`} />
        <Txt v="caption" tertiary style={{ marginTop: space.sm }}>Valores brutos estimados, recalculados com as regras atuais.</Txt>
      </Card>

      {typeRows.length > 0 ? (
        <Card style={{ marginTop: space.lg }}>
          <Txt v="headline" style={{ marginBottom: space.md }}>Distribuição por tipo de turno</Txt>
          {typeRows.map(({ t: st, n }) => (
            <HBar key={st!.id} label={`${st!.abbreviation} · ${st!.name}`} value={n} max={maxType} color={st!.color} right={String(n)} />
          ))}
        </Card>
      ) : null}

      <Card style={{ marginTop: space.lg }}>
        <Txt v="headline" style={{ marginBottom: space.md }}>Estado dos dias</Txt>
        {(Object.keys(byCat) as DayCategory[]).filter((k) => byCat[k] > 0).map((k) => (
          <HBar key={k} label={CATEGORY_LABEL[k]} value={byCat[k]} max={calendarDays} color={k === 'work' ? t.accent : k === 'off' ? '#6CC58C' : '#B0B3B8'} right={`${byCat[k]} dias`} />
        ))}
        <HBar label="Sem informação" value={sums.reduce((s, x) => s + x.hours.unknownDays, 0)} max={calendarDays} color={t.separator} right={`${sums.reduce((s, x) => s + x.hours.unknownDays, 0)} dias`} />
      </Card>
    </Screen>
  );
}
