import { router } from 'expo-router';
import {
  CalendarClock, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, CopyPlus, Ellipsis, ListChecks,
  Undo2, X,
} from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatDate, MONTHS_PT, parseISO, shiftMonth, todayISO } from '@/domain/dates';
import type { ISODate } from '@/domain/types';
import { MonthGrid } from '@/features/calendar/MonthGrid';
import { MonthPicker } from '@/features/calendar/MonthPicker';
import { QuickShiftBar } from '@/features/shifts/QuickShiftBar';
import { actions, useApp, useEntriesByDate, useHolidays, useMonthSummary, useTypeMap } from '@/state';
import { useUI } from '@/state/ui';
import { Button, haptic, IconButton, Txt } from '@/ui/components';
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
  const [gridHeight, setGridHeight] = useState(0);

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

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {/* Cabeçalho */}
      <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, paddingBottom: space.lg }}>
        {mode === 'normal' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button" accessibilityLabel={`${MONTHS_PT[m - 1]} ${y}. Escolher mês`} style={{ flex: 1 }} hitSlop={8}>
              <Txt v="caption" tertiary style={{ letterSpacing: 1, marginBottom: 2 }}>{y}</Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Txt v="largeTitle">{MONTHS_PT[m - 1]}</Txt>
                <ChevronDown size={20} strokeWidth={1.75} color={t.textTertiary} style={{ marginLeft: 6, marginTop: 4 }} />
              </View>
            </Pressable>
            {undoCount > 0 ? (
              <IconButton label="Desfazer" onPress={undo} style={{ marginRight: 6 }}><Undo2 size={20} strokeWidth={1.75} color={t.accent} /></IconButton>
            ) : null}
            {!isCurrentMonth ? (
              <Pressable onPress={() => { haptic(); setMonth(parseISO(today).y, parseISO(today).m); }} accessibilityRole="button" accessibilityLabel="Ir para o mês atual"
                style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: t.separator, justifyContent: 'center', marginRight: 6 }}>
                <Txt v="footnote" color={t.text} style={{ fontWeight: '500' }}>Hoje</Txt>
              </Pressable>
            ) : null}
            <IconButton label="Mês anterior" onPress={() => go(-1)} style={{ marginRight: 2 }}><ChevronLeft size={22} strokeWidth={1.75} color={t.text} /></IconButton>
            <IconButton label="Mês seguinte" onPress={() => go(1)} style={{ marginRight: 2 }}><ChevronRight size={22} strokeWidth={1.75} color={t.text} /></IconButton>
            <IconButton label="Mais opções" onPress={() => setMenuOpen(true)}><Ellipsis size={22} strokeWidth={1.75} color={t.text} /></IconButton>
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

      {mode === 'normal' && hasDemo ? (
        <Pressable onPress={() => router.push('/settings/data')} style={{ marginHorizontal: space.lg, marginBottom: space.md, paddingVertical: 8, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: t.accentSoft }}>
          <Txt v="caption" color={t.accent}>Dados de exemplo — toque para remover</Txt>
        </Pressable>
      ) : null}

      {/* O calendário ocupa todo o espaço disponível */}
      <View style={{ flex: 1 }} onLayout={(e) => setGridHeight(e.nativeEvent.layout.height)} {...pan.panHandlers}>
        {gridHeight > 0 ? (
          <MonthGrid
            year={y} month={m} today={today} byDate={byDate} types={types} holidays={holidays}
            selected={selectedSet} alertDates={alertDates} onPressDay={onPressDay} onLongPressDay={onLongPressDay}
            availableHeight={gridHeight - (mode === 'select' ? 170 : 0) - space.sm}
          />
        ) : null}
      </View>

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
