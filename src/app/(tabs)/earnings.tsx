import { router } from 'expo-router';
import { Info, TrendingDown, TrendingUp } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { formatMinutes, MONTHS_PT, shiftMonth } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import type { Line } from '@/domain/salary';
import { MonthSwitcher } from '@/features/MonthSwitcher';
import { useMonthSummary, useApp } from '@/state';
import { useUI } from '@/state/ui';
import { Button, Card, LargeTitle, ProgressBar, Screen, ShiftBadge, Stat, Txt } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';

export default function EarningsScreen() {
  const t = useTheme();
  const { y, m } = useUI((s) => s.month);
  const prev = shiftMonth(y, m, -1);
  const s = useMonthSummary(y, m);
  const p = useMonthSummary(prev.y, prev.m);
  const shiftTypes = useApp((st) => st.shiftTypes);
  const h = s.hours;
  const sal = s.salary;

  const diff = sal.grossCents - p.salary.grossCents;
  const pct = p.salary.grossCents > 0 ? (diff / p.salary.grossCents) * 100 : null;
  const hoursDiff = h.workedMinutes - p.hours.workedMinutes;
  const typeCounts = useMemo(
    () => shiftTypes.filter((x) => h.countsByType[x.id]).map((x) => ({ type: x, n: h.countsByType[x.id] })),
    [shiftTypes, h.countsByType],
  );

  return (
    <Screen header={<LargeTitle title="Pagamentos" />}>
      <MonthSwitcher />

      {/* Cartão principal */}
      <Animated.View entering={FadeIn}>
        <Card style={{ marginTop: space.lg, paddingVertical: space.xxl - 4 }}>
          <Txt v="caption" tertiary style={{ letterSpacing: 1 }}>RENDIMENTO ESTIMADO</Txt>
          <Txt v="money" style={{ marginTop: space.sm, marginBottom: space.xs }} accessibilityLabel={`Rendimento bruto estimado: ${formatMoney(sal.grossCents)}`}>
            {formatMoney(sal.grossCents)}
          </Txt>
          <Txt v="footnote" tertiary>Valor bruto estimado com base nas suas definições</Txt>
          {sal.netCents !== null ? (
            <View style={{ marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: t.separator }}>
              <Txt v="footnote" secondary>Líquido estimado (com os descontos que configurou)</Txt>
              <Txt v="title">{formatMoney(sal.netCents)}</Txt>
            </View>
          ) : null}
        </Card>
      </Animated.View>

      {sal.warnings.length > 0 ? (
        <Card style={{ marginTop: space.lg, backgroundColor: t.warningSoft }}>
          {sal.warnings.map((w) => (
            <View key={w} style={{ flexDirection: 'row', marginBottom: 4 }}>
              <Info size={16} color={t.warning} style={{ marginTop: 2, marginRight: 8 }} />
              <Txt v="subhead" style={{ flex: 1 }}>{w}</Txt>
            </View>
          ))}
          <Button title="Configurar remuneração" kind="plain" compact onPress={() => router.push('/settings/salary')} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        </Card>
      ) : null}

      {/* Indicadores */}
      <Card style={{ marginTop: space.lg }}>
        <View style={{ flexDirection: 'row' }}>
          <Stat label="Horas trabalhadas" value={formatMinutes(h.workedMinutes)} />
          <Stat label="Dias trabalhados" value={String(h.workedDays)} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: space.xl }}>
          <Stat label="Dias de folga" value={String(h.categoryDays.off)} />
          <Stat label="Turnos noturnos" value={String(h.nightShifts)} />
        </View>
        <View style={{ flexDirection: 'row', marginTop: space.xl }}>
          <Stat label="Suplementos" value={formatMoney(sal.supplementsTotalCents)} />
          <Stat label="Horas extra" value={formatMinutes(h.extraMinutes + h.overtimeMinutes)} hint={sal.overtime?.amountCents ? formatMoney(sal.overtime.amountCents) : undefined} />
        </View>
        {h.referenceMinutes > 0 ? (
          <View style={{ marginTop: space.lg }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Txt v="footnote" secondary>Horas face à referência mensal</Txt>
              <Txt v="footnote" style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>{formatMinutes(h.workedMinutes)} / {formatMinutes(h.referenceMinutes)}</Txt>
            </View>
            <ProgressBar value={h.workedMinutes} max={h.referenceMinutes} color={h.workedMinutes > h.referenceMinutes ? t.warning : t.accent} />
            {h.overtimeMinutes > 0 ? <Txt v="caption" secondary style={{ marginTop: 6 }}>{formatMinutes(h.overtimeMinutes)} acima da referência</Txt> : null}
          </View>
        ) : null}
      </Card>

      {/* Distribuição por tipo */}
      {typeCounts.length > 0 ? (
        <Card style={{ marginTop: space.lg }}>
          <Txt v="headline" style={{ marginBottom: space.md }}>Turnos do mês</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {typeCounts.map(({ type, n }) => (
              <View key={type.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: t.surfaceAlt, borderRadius: radius.pill, paddingRight: 14, padding: 4 }}>
                <ShiftBadge abbreviation={type.abbreviation} color={type.color} size="sm" />
                <Txt v="subhead" style={{ marginLeft: 6 }}>{type.name} · {n}</Txt>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', marginTop: space.lg }}>
            <Stat label="Fins de semana" value={formatMinutes(h.weekendMinutes)} />
            <Stat label="Feriados" value={formatMinutes(h.holidayMinutes)} />
          </View>
        </Card>
      ) : null}

      {/* Comparação */}
      <Card style={{ marginTop: space.lg }}>
        <Txt v="headline">Comparação com {MONTHS_PT[prev.m - 1].toLowerCase()}</Txt>
        {p.hours.entriesCount === 0 ? (
          <Txt v="callout" secondary style={{ marginTop: space.sm }}>Sem turnos registados em {MONTHS_PT[prev.m - 1].toLowerCase()} — não há base de comparação.</Txt>
        ) : (<>
        <View style={{ flexDirection: 'row', marginTop: space.md }}>
          <Stat label="Mês anterior" value={formatMoney(p.salary.grossCents)} />
          <View style={{ flex: 1 }}>
            <Txt v="footnote" secondary>Diferença</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
              {diff !== 0 ? (diff > 0 ? <TrendingUp size={18} color={t.success} /> : <TrendingDown size={18} color={t.danger} />) : null}
              <Txt v="title" color={diff > 0 ? t.success : diff < 0 ? t.danger : t.text} style={{ marginLeft: diff ? 4 : 0, fontVariant: ['tabular-nums'] }}>
                {diff > 0 ? '+' : ''}{formatMoney(diff)}
              </Txt>
            </View>
            <Txt v="caption" tertiary>{pct === null ? 'sem base de comparação' : `${pct > 0 ? '+' : ''}${pct.toFixed(1).replace('.', ',')} %`}</Txt>
          </View>
        </View>
        <Txt v="footnote" secondary style={{ marginTop: space.md }}>
          Horas: {formatMinutes(h.workedMinutes)} vs {formatMinutes(p.hours.workedMinutes)} ({hoursDiff >= 0 ? '+' : ''}{formatMinutes(hoursDiff)})
        </Txt>
        </>)}
      </Card>

      {/* Detalhe do cálculo */}
      <Txt v="caption" tertiary style={{ marginTop: space.xxl, marginLeft: space.lg, marginBottom: space.sm + 2, letterSpacing: 1 }}>COMO FOI CALCULADO</Txt>
      <Card style={{ paddingVertical: space.sm }}>
        <Txt v="caption" tertiary style={{ marginVertical: space.sm }}>
          Valor/hora: {formatMoney(sal.hourlyRateCents)} — {sal.hourlyRateExplanation}
        </Txt>
        <BreakdownLine line={sal.base} />
        {sal.supplements.map((l) => <BreakdownLine key={l.id} line={l} />)}
        {sal.overtime ? <BreakdownLine line={sal.overtime} /> : null}
        <BreakdownLine line={sal.meal} />
        {sal.allowances.map((l) => <BreakdownLine key={l.id} line={l} />)}
        <View style={{ flexDirection: 'row', paddingVertical: space.md, borderTopWidth: 1, borderTopColor: t.separator, marginTop: space.xs }}>
          <Txt v="headline" style={{ flex: 1 }}>Total bruto estimado</Txt>
          <Txt v="headline" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(sal.grossCents)}</Txt>
        </View>
        {sal.deductions.map((l) => <BreakdownLine key={l.id} line={l} negative />)}
        {sal.netCents !== null ? (
          <View style={{ flexDirection: 'row', paddingVertical: space.md, borderTopWidth: 1, borderTopColor: t.separator }}>
            <Txt v="headline" style={{ flex: 1 }}>Líquido estimado</Txt>
            <Txt v="headline" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(sal.netCents)}</Txt>
          </View>
        ) : (
          <Txt v="caption" tertiary style={{ paddingBottom: space.sm }}>
            O valor líquido só é apresentado se configurar descontos (Definições › Abonos e descontos). A aplicação não assume taxas de IRS nem de Segurança Social.
          </Txt>
        )}
      </Card>
    </Screen>
  );
}

function BreakdownLine({ line, negative }: { line: Line; negative?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ paddingVertical: space.md - 2 }} accessible accessibilityLabel={`${line.label}: ${formatMoney(line.amountCents)}. ${line.explanation}`}>
      <View style={{ flexDirection: 'row' }}>
        <Txt v="callout" style={{ flex: 1 }}>{line.label}</Txt>
        <Txt v="callout" color={negative ? t.danger : t.text} style={{ fontVariant: ['tabular-nums'] }}>
          {negative ? '−' : ''}{formatMoney(line.amountCents)}
        </Txt>
      </View>
      <Txt v="caption" tertiary style={{ marginTop: 2 }}>{line.explanation}</Txt>
    </View>
  );
}
