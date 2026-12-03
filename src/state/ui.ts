import { create } from 'zustand';

import { parseISO, todayISO } from '@/domain/dates';
import type { ISODate } from '@/domain/types';

type Mode = 'normal' | 'select' | 'paste';

interface UIState {
  month: { y: number; m: number };
  mode: Mode;
  selected: ISODate[];
  clipboard: ISODate | null;
  setMonth(y: number, m: number): void;
  startSelect(initial?: ISODate): void;
  toggleSelected(d: ISODate): void;
  startPaste(source: ISODate): void;
  exitMode(): void;
}

const now = parseISO(todayISO());

export const useUI = create<UIState>((set, get) => ({
  month: { y: now.y, m: now.m },
  mode: 'normal',
  selected: [],
  clipboard: null,
  setMonth: (y, m) => set({ month: { y, m } }),
  startSelect: (initial) => set({ mode: 'select', selected: initial ? [initial] : [], clipboard: null }),
  toggleSelected: (d) => {
    const s = get().selected;
    set({ selected: s.includes(d) ? s.filter((x) => x !== d) : [...s, d] });
  },
  startPaste: (source) => set({ mode: 'paste', clipboard: source, selected: [] }),
  exitMode: () => set({ mode: 'normal', selected: [], clipboard: null }),
}));
