import { useMemo } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import { createRepository } from '@/data';
import { HolidayCalendar } from '@/domain/holidays';
import { groupByDate } from '@/domain/hours';
import { computeMonthSummary, typeMap } from '@/domain/summary';

import { createAppStore, type AppState } from './store';

export const appStore = createAppStore(createRepository());

export function useApp<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, selector);
}

export function useAppShallow<T>(selector: (s: AppState) => T): T {
  return useStore(appStore, useShallow(selector));
}

export const actions = () => appStore.getState();

export function useTypeMap() {
  const types = useApp((s) => s.shiftTypes);
  return useMemo(() => typeMap(types), [types]);
}

export function useHolidays() {
  const cfg = useApp((s) => s.settings.holidays);
  return useMemo(() => new HolidayCalendar(cfg), [cfg]);
}

export function useEntriesByDate() {
  const entries = useApp((s) => s.entries);
  return useMemo(() => groupByDate(entries), [entries]);
}

/** Resumo do mês sempre recalculado a partir dos dados atuais. */
export function useMonthSummary(year: number, month: number) {
  const { entries, shiftTypes, supplements, settings } = useAppShallow((s) => ({
    entries: s.entries, shiftTypes: s.shiftTypes, supplements: s.supplements, settings: s.settings,
  }));
  const types = useTypeMap();
  const holidays = useHolidays();
  return useMemo(
    () => computeMonthSummary({ entries, shiftTypes, supplements, settings }, year, month, { types, holidays }),
    [entries, shiftTypes, supplements, settings, year, month, types, holidays],
  );
}
