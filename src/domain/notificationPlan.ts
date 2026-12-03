import { addDays, daysInMonth, formatMinutes, hhmmToMinutes, MONTHS_PT, parseISO, shiftMonth, todayISO } from './dates';
import { formatMoney } from './money';
import { computeMonthSummary, typeMap } from './summary';
import type { AppData } from './types';

/** Planeamento (puro) das notificações locais a agendar — testável sem módulos nativos. */
function at(dateISO: string, hhmm: string): Date {
  const { y, m, d } = parseISO(dateISO);
  const min = hhmmToMinutes(hhmm);
  return new Date(y, m - 1, d, Math.floor(min / 60), min % 60, 0);
}

export interface PlannedNotification {
  date: Date;
  title: string;
  body: string;
}

/** Lista (pura) das notificações a agendar — testável sem o módulo nativo. */
export function planNotifications(data: AppData, now = new Date()): PlannedNotification[] {
  const cfg = data.settings.notifications;
  if (!cfg.enabled) return [];
  const out: PlannedNotification[] = [];
  const today = todayISO(now);
  const types = typeMap(data.shiftTypes);

  if (cfg.nextShift) {
    for (let i = 1; i <= 14; i++) {
      const day = addDays(today, i);
      const list = data.entries.filter((e) => e.date === day && types.get(e.shiftTypeId)?.countsAsWork);
      if (!list.length) continue;
      const when = at(addDays(day, -1), cfg.nextShiftTime);
      if (when <= now) continue;
      const desc = list.map((e) => {
        const t = types.get(e.shiftTypeId)!;
        const p = e.periods[0];
        return p ? `${t.name} (${p.start}–${e.periods[e.periods.length - 1].end})` : t.name;
      }).join(' + ');
      out.push({ date: when, title: 'Turno amanhã', body: desc });
    }
  }

  const { y, m } = parseISO(today);
  if (cfg.fillReminder) {
    for (let k = 0; k < 3; k++) {
      const mm = shiftMonth(y, m, k);
      const day = Math.min(cfg.fillReminderDay, daysInMonth(mm.y, mm.m));
      const when = new Date(mm.y, mm.m - 1, day, 10, 0, 0);
      if (when <= now) continue;
      const next = shiftMonth(mm.y, mm.m, 1);
      out.push({ date: when, title: 'Preencher a escala', body: `Já tem a escala de ${MONTHS_PT[next.m - 1].toLowerCase()}? Registe os turnos no Shiftly.` });
    }
  }

  if (cfg.monthSummary) {
    const last = daysInMonth(y, m);
    const when = new Date(y, m - 1, last, 21, 0, 0);
    if (when > now) {
      const s = computeMonthSummary(data, y, m, { types });
      const money = s.salary.grossCents > 0 ? ` · ${formatMoney(s.salary.grossCents)} brutos estimados` : '';
      out.push({
        date: when,
        title: `Resumo de ${MONTHS_PT[m - 1].toLowerCase()}`,
        body: `${formatMinutes(s.hours.workedMinutes)} em ${s.hours.workedDays} dias${money}.`,
      });
    }
  }
  return out;
}

