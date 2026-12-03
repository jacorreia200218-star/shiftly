import { Check } from 'lucide-react-native';
import React, { memo, useMemo } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import { formatLongDate, monthGrid, parseISO, WEEKDAYS_SHORT_PT } from '@/domain/dates';
import { HolidayCalendar } from '@/domain/holidays';
import type { ISODate, ShiftEntry, ShiftType } from '@/domain/types';
import { Txt } from '@/ui/components';
import { shiftTextColor, space, tint, useTheme, type Theme } from '@/ui/theme';

interface Props {
  year: number;
  month: number;
  today: ISODate;
  byDate: Map<ISODate, ShiftEntry[]>;
  types: Map<string, ShiftType>;
  holidays: HolidayCalendar;
  selected: Set<ISODate>;
  alertDates: Set<ISODate>;
  onPressDay: (d: ISODate) => void;
  onLongPressDay: (d: ISODate) => void;
  /** Altura disponível: as células crescem para ocupar o ecrã. */
  availableHeight?: number;
}

const GAP = 5;

export function MonthGrid(p: Props) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const gridWidth = Math.min(width, 560) - space.md * 2 - 4;
  const cell = Math.floor((gridWidth - GAP * 6) / 7);
  const weeks = useMemo(() => monthGrid(p.year, p.month), [p.year, p.month]);
  const WEEKDAY_ROW = 28;
  const cellHeight = p.availableHeight
    ? Math.max(56, Math.floor((p.availableHeight - WEEKDAY_ROW - GAP * weeks.length) / weeks.length))
    : Math.max(56, Math.min(74, Math.round(cell * 1.18)));

  return (
    <View style={{ paddingHorizontal: space.md + 2, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', marginBottom: 12 }}>
        {WEEKDAYS_SHORT_PT.map((w, i) => (
          <Txt key={w} v="caption" center color={t.textTertiary} style={{ width: cell, marginRight: i < 6 ? GAP : 0, fontSize: 11, letterSpacing: 0.8, opacity: i >= 5 ? 0.7 : 1 }}>
            {w.toUpperCase()}
          </Txt>
        ))}
      </View>
      {weeks.map((week, wi) => (
        <View key={wi} style={{ flexDirection: 'row', marginBottom: GAP }}>
          {week.map((d, di) => (
            <View key={di} style={{ width: cell, height: cellHeight, marginRight: di < 6 ? GAP : 0 }}>
              {d ? (
                <DayCell
                  date={d}
                  entries={p.byDate.get(d)}
                  types={p.types}
                  isToday={d === p.today}
                  holidayName={p.holidays.name(d)}
                  selected={p.selected.has(d)}
                  hasAlert={p.alertDates.has(d)}
                  onPress={p.onPressDay}
                  onLongPress={p.onLongPressDay}
                  theme={t}
                  height={cellHeight}
                />
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

interface CellProps {
  date: ISODate;
  entries?: ShiftEntry[];
  types: Map<string, ShiftType>;
  isToday: boolean;
  holidayName?: string;
  selected: boolean;
  hasAlert: boolean;
  onPress: (d: ISODate) => void;
  onLongPress: (d: ISODate) => void;
  theme: Theme;
  height: number;
}

const DayCell = memo(function DayCell({ date, entries, types, isToday, holidayName, selected, hasAlert, onPress, onLongPress, theme: t, height }: CellProps) {
  const day = parseISO(date).d;
  const big = height >= 84;
  const list = entries ?? [];
  const first = list[0] ? types.get(list[0].shiftTypeId) : undefined;
  const bg = first ? tint(first.color, t.dark ? 0.24 : 0.15, t.dark) : t.surface;
  const fg = first ? shiftTextColor(first.color, t.dark) : t.textTertiary;
  const label = list.length === 0
    ? `${formatLongDate(date)}, sem informação`
    : `${formatLongDate(date)}, ${list.map((e) => types.get(e.shiftTypeId)?.name ?? 'Turno').join(' e ')}`;

  return (
    <Pressable
      onPress={() => onPress(date)}
      onLongPress={() => onLongPress(date)}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${label}${holidayName ? `, feriado: ${holidayName}` : ''}${isToday ? ', hoje' : ''}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [{
        flex: 1, borderRadius: 14, backgroundColor: selected && !first ? t.accentSoft : bg, paddingTop: big ? 8 : 5, alignItems: 'center',
        borderWidth: selected ? 1.5 : 0,
        borderColor: t.accent,
        opacity: pressed ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      }]}
    >
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? t.accent : 'transparent' }}>
        <Text style={{ fontSize: 13, fontWeight: isToday ? '700' : first ? '600' : '400', color: isToday ? '#FFFFFF' : holidayName ? t.danger : first ? fg : t.textSecondary, fontVariant: ['tabular-nums'] }}>
          {day}
        </Text>
      </View>
      {first ? (
        <>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ marginTop: big ? 4 : 1, fontSize: (first.abbreviation.length > 3 ? 12 : 15) + (big ? 2 : 0), fontWeight: '600', letterSpacing: -0.2, color: fg, paddingHorizontal: 2 }}>
            {first.abbreviation}
          </Text>
          {big && list[0].periods.length ? (
            <Text numberOfLines={2} style={{ marginTop: 3, fontSize: 10, fontWeight: '400', color: fg, opacity: 0.65, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
              {list[0].periods[0].start.replace(':00', 'h')}{'\n'}{list[0].periods[list[0].periods.length - 1].end.replace(':00', 'h')}
            </Text>
          ) : null}
        </>
      ) : null}
      {list.length > 1 ? (
        <View style={{ position: 'absolute', top: 4, right: 4, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: fg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
          <Text style={{ fontSize: 9, fontWeight: '700', color: bg }}>{list.length}</Text>
        </View>
      ) : null}
      {hasAlert ? <View style={{ position: 'absolute', top: 7, left: 7, width: 5, height: 5, borderRadius: 3, backgroundColor: t.warning }} /> : null}
      {selected ? (
        <View style={{ position: 'absolute', bottom: 3, right: 3, width: 16, height: 16, borderRadius: 8, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Check size={11} color="#fff" strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
});
