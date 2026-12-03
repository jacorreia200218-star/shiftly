import { router } from 'expo-router';
import {
  CalendarClock, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, CopyPlus, Ellipsis, ListChecks,
  TriangleAlert, Undo2, X,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { PanResponder, Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDate, formatMinutes, MONTHS_PT, parseISO, shiftMonth, todayISO } from '@/domain/dates';
import { formatMoney } from '@/domain/money';
import type { ISODate } from '@/domain/types';
import { MonthGrid } from '@/features/calendar/MonthGrid';
import { MonthPicker } from '@/features/calendar/MonthPicker';
import { QuickShiftBar } from '@/features/shifts/QuickShiftBar';
import { actions, useApp, useEntriesByDate, useHolidays, useMonthSummary, useTypeMap } from '@/state';
import { useUI } from '@/state/ui';
import { Button, Card, haptic, IconButton, ProgressBar, Txt } from '@/ui/components';
import { Sheet, SheetAction } from '@/ui/Sheet';
import { radius, space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

export default function CalendarScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { month: { y, m }, setMonth, mode, selected, clipboard, startSelect, exitMode } = useUI();
  const byDate = useEntriesByDate();
  const types = useTypeMap();
  const holidays = useHolidays();
  const summary = useMonthSummary(y, m);
  const undoCount = useApp((s) => s.undoStack.length);
  const hasDemo = useApp((s) => s.entries.some((e) => e.isDemo));
  const today = todayISO();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const go = useCallback((delta: number) => {
    const n = shiftMonth(useUI.getState().month.y, useUI.getState().month.m, delta);
    haptic();
    setMonth(n.y, n.m);
  }, [setMonth]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_, g) => {
      if (g.dx < -50) go(1);
      else if (g.dx > 50) go(-1);
    },
  }), [go]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const alertDates = useMemo(() => new Set(summary.alerts.flatMap((a) => a.dates)), [summary.alerts]);

  const onPressDay = useCallback((d: ISODate) => {
    const ui = useUI.getState();
    if (ui.mode === 'select') { haptic(); ui.toggleSelected(d); return; }
    if (ui.mode === 'paste' && ui.clipboard) {
      haptic('success');
      actions().copyDayTo(ui.clipboard, [d]).then(() => toast(`Colado em ${formatDate(d)}`, { label: 'Desfazer', onPress: () => actions().undo() }));
      return;
    }
    router.push({ pathname: '/day/[date]', params: { date: d } });
  }, []);

  const onLongPressDay = useCallback((d: ISODate) => {
    haptic('success');
    const ui = useUI.getState();
    if (ui.mode === 'normal') ui.startSelect(d);
    else if (ui.mode === 'select') ui.toggleSelected(d);
  }, []);

  const undo = async () => {
    const label = await actions().undo();
    if (label) toast(`Desfeito: ${label}`);
  };

  const copyPreviousMonth = async (replace: boolean) => {
    setMenuOpen(false);
    const prev = shiftMonth(y, m, -1);
    const n = await actions().copyMonth(prev, { y, m }, replace ? 'replace' : 'fillEmpty');
    if (n === 0) toast(`Nada para copiar de ${MONTHS_PT[prev.m - 1].toLowerCase()}`);
    else toast(`${n} turno${n > 1 ? 's' : ''} copiado${n > 1 ? 's' : ''}`, { label: 'Desfazer', onPress: () => actions().undo() });
  };

  const isCurrentMonth = parseISO(today).y === y && parseISO(today).m === m;
  const h = summary.hours;
  const ref = h.referenceMinutes;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Cabeçalho */}
      <View style={{ paddingTop: insets.top + space.sm, paddingHorizontal: space.lg, paddingBottom: space.md }}>
        {mode === 'normal' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button" accessibilityLabel={`${MONTHS_PT[m - 1]} ${y}. Escolher mês`} style={{ flex: 1 }} hitSlop={8}>
              <Txt v="footnote" secondary style={{ letterSpacing: 0.5 }}>{y}</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Txt v="largeTitle">{MONTHS_PT[m - 1]}</Txt>
                <ChevronDown size={22} color={t.textTertiary} style={{ marginLeft: 4, marginTop: 4 }} />
              </View>
            </Pressable>
            {undoCount > 0 ? (
              <IconButton label="Desfazer" onPress={undo} style={{ marginRight: 6 }}><Undo2 size={19} color={t.accent} /></IconButton>
            ) : null}
            {!isCurrentMonth ? (
              <Pressable onPress={() => { haptic(); setMonth(parseISO(today).y, parseISO(today).m); }} accessibilityRole="button" accessibilityLabel="Ir para o mês atual"
                style={{ height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: t.accentSoft, justifyContent: 'center', marginRight: 6 }}>
                <Txt v="subhead" color={t.accent} style={{ fontWeight: '600' }}>Hoje</Txt>
              </Pressable>
            ) : null}
            <IconButton label="Mês anterior" onPress={() => go(-1)} style={{ marginRight: 6 }}><ChevronLeft size={21} color={t.text} /></IconButton>
            <IconButton label="Mês seguinte" onPress={() => go(1)} style={{ marginRight: 6 }}><ChevronRight size={21} color={t.text} /></IconButton>
            <IconButton label="Mais opções" onPress={() => setMenuOpen(true)}><Ellipsis size={20} color={t.text} /></IconButton>
          </View>
        ) : (
          <Animated.View entering={FadeIn} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 58 }}>
            <View style={{ flex: 1 }}>
              <Txt v="footnote" secondary>{mode === 'select' ? 'Seleção de dias' : 'Colar turno'}</Txt>
              <Txt v="title">
                {mode === 'select'
                  ? `${selected.length} dia${selected.length === 1 ? '' : 's'} selecionado${selected.length === 1 ? '' : 's'}`
                  : `Toque nos dias de destino`}
              </Txt>
              {mode === 'paste' && clipboard ? <Txt v="footnote" secondary>Origem: {formatDate(clipboard)}</Txt> : null}
            </View>
            <Button title="Concluir" kind="secondary" compact onPress={exitMode} />
          </Animated.View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: mode === 'select' ? 200 : space.xxl }} {...pan.panHandlers}>
        <MonthGrid
          year={y} month={m} today={today} byDate={byDate} types={types} holidays={holidays}
          selected={selectedSet} alertDates={alertDates} onPressDay={onPressDay} onLongPressDay={onLongPressDay}
        />

        {mode === 'normal' ? (
          <Animated.View entering={FadeInDown.duration(250)} style={{ paddingHorizontal: space.lg }}>
            {hasDemo ? (
              <Pressable onPress={() => router.push('/settings/data')} style={{ marginTop: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: t.accentSoft }}>
                <Txt v="footnote" color={t.accent}>Está a ver dados de exemplo. Toque para os remover nas definições.</Txt>
              </Pressable>
            ) : null}

            {/* Resumo rápido */}
            <Card style={{ marginTop: space.lg }} onPress={() => router.navigate('/earnings')} accessibilityLabel="Ver rendimentos do mês">
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Txt v="footnote" secondary>Horas trabalhadas</Txt>
                  <Txt v="title" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatMinutes(h.workedMinutes)}
                    {ref > 0 ? <Txt v="callout" secondary> / {formatMinutes(ref)}</Txt> : null}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Txt v="footnote" secondary>Estimativa bruta</Txt>
                  <Txt v="title" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(summary.salary.grossCents)}</Txt>
                </View>
              </View>
              {ref > 0 ? <View style={{ marginTop: space.md }}><ProgressBar value={h.workedMinutes} max={ref} /></View> : null}
              <View style={{ flexDirection: 'row', marginTop: space.md }}>
                <MiniStat label="Dias trab." value={String(h.workedDays)} />
                <MiniStat label="Folgas" value={String(h.categoryDays.off)} />
                <MiniStat label="Noites" value={String(h.nightShifts)} />
                <MiniStat label="Sem registo" value={String(h.unknownDays)} />
              </View>
            </Card>

            {summary.alerts.length > 0 ? (
              <Card style={{ marginTop: space.md, backgroundColor: t.warningSoft }}>
                {summary.alerts.slice(0, 4).map((a) => (
                  <View key={a.id} style={{ flexDirection: 'row', marginBottom: 6 }}>
                    <TriangleAlert size={16} color={t.warning} style={{ marginTop: 2, marginRight: 8 }} />
                    <View style={{ flex: 1 }}>
                      <Txt v="subhead" style={{ fontWeight: '600' }}>{a.title}</Txt>
                      <Txt v="footnote" secondary>{a.detail}</Txt>
                    </View>
                  </View>
                ))}
                <Txt v="caption" tertiary>Alertas informativos, com base nos limites definidos em Definições › Alertas.</Txt>
              </Card>
            ) : null}

            <Legend />
            <Txt v="caption" tertiary center style={{ marginTop: space.md }}>
              Toque num dia para registar · mantenha premido para selecionar vários
            </Txt>
          </Animated.View>
        ) : null}
      </ScrollView>

      {mode === 'select' ? (
        <QuickShiftBar
          disabled={selected.length === 0}
          onPick={async (typeId) => {
            const n = selected.length;
            await actions().setShiftForDates(selected, typeId);
            haptic('success');
            exitMode();
            toast(`Turno aplicado a ${n} dia${n > 1 ? 's' : ''}`, { label: 'Desfazer', onPress: () => actions().undo() });
          }}
          onClear={async () => {
            await actions().clearDays(selected);
            exitMode();
            toast('Dias limpos', { label: 'Desfazer', onPress: () => actions().undo() });
          }}
        />
      ) : null}

      <MonthPicker visible={pickerOpen} onClose={() => setPickerOpen(false)} year={y} month={m} onPick={setMonth} />

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={`${MONTHS_PT[m - 1]} ${y}`}>
        <SheetAction icon={<ListChecks size={20} color={t.accent} />} label="Selecionar vários dias" detail="Aplique o mesmo turno a vários dias de uma vez" onPress={() => { setMenuOpen(false); startSelect(); }} />
        <SheetAction icon={<CopyPlus size={20} color={t.accent} />} label="Copiar escala do mês anterior" detail="Apenas para os dias ainda sem registo" onPress={() => copyPreviousMonth(false)} />
        <SheetAction icon={<CalendarRange size={20} color={t.accent} />} label="Copiar e substituir o mês" detail="Substitui os dias que têm registo no mês anterior" onPress={() => copyPreviousMonth(true)} />
        <SheetAction icon={<CalendarClock size={20} color={t.accent} />} label="Ir para hoje" onPress={() => { setMenuOpen(false); setMonth(parseISO(today).y, parseISO(today).m); }} />
        <SheetAction icon={<X size={20} color={t.textSecondary} />} label="Cancelar" onPress={() => setMenuOpen(false)} />
      </Sheet>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }} accessible accessibilityLabel={`${label}: ${value}`}>
      <Txt v="headline" style={{ fontVariant: ['tabular-nums'] }}>{value}</Txt>
      <Txt v="caption" secondary>{label}</Txt>
    </View>
  );
}

function Legend() {
  const t = useTheme();
  const types = useApp((s) => s.shiftTypes);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.lg, justifyContent: 'center' }}>
      {types.filter((x) => !x.archived).map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', marginRight: space.md, marginBottom: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: x.color, marginRight: 4 }} />
          <Txt v="caption" secondary>{x.abbreviation} {x.name}</Txt>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <View style={{ width: 10, height: 10, borderRadius: 3, borderWidth: 1, borderStyle: 'dashed', borderColor: t.textTertiary, marginRight: 4 }} />
        <Txt v="caption" secondary>Sem informação</Txt>
      </View>
    </View>
  );
}
