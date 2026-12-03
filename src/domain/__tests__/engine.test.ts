import { defaultSettings, defaultShiftTypes, defaultSupplements } from '../defaults';
import { HolidayCalendar, easterSunday } from '../holidays';
import { computeMonthHours, entryNetMinutes, netMinutesByCalendarDay, periodNetMinutes } from '../hours';
import { formatMoney, parseMoney } from '../money';
import { computeMonthSummary } from '../summary';
import type { AppData, Settings, ShiftEntry, ShiftPeriod, SupplementRule } from '../types';

let seq = 0;
function entry(date: string, shiftTypeId: string, periods: ShiftPeriod[]): ShiftEntry {
  seq++;
  return { id: `e${seq}`, date, shiftTypeId, periods, notes: '', isDemo: false, createdAt: '', updatedAt: '' };
}
const P = (start: string, end: string, breakMinutes = 0): ShiftPeriod => ({ start, end, breakMinutes });

function data(entries: ShiftEntry[], patch: (s: Settings, rules: SupplementRule[]) => void = () => {}): AppData {
  const settings = defaultSettings();
  const supplements = defaultSupplements();
  patch(settings, supplements);
  return { shiftTypes: defaultShiftTypes(), entries, supplements, settings };
}
const rule = (rules: SupplementRule[], id: string) => rules.find((r) => r.id === id)!;

// Dezembro de 2026: 1/12 (ter) e 8/12 (ter) e 25/12 (sex) são feriados; 6/12 é domingo; 5/12 é sábado.

describe('horas de um turno', () => {
  test('1. turno de manhã: 08:00–16:00 = 8h', () => {
    expect(entryNetMinutes(entry('2026-12-02', 'st_m', [P('08:00', '16:00')]))).toBe(480);
  });

  test('2. turno de tarde que termina às 00:00 = 8h', () => {
    expect(entryNetMinutes(entry('2026-12-02', 'st_t', [P('16:00', '00:00')]))).toBe(480);
  });

  test('3. turno duplo M+T com dois períodos não conta horas a dobrar', () => {
    const e = entry('2026-12-02', 'st_mt', [P('08:00', '16:00'), P('16:00', '00:00')]);
    expect(entryNetMinutes(e)).toBe(960);
    // períodos sobrepostos são cortados
    const overlap = entry('2026-12-02', 'st_mt', [P('08:00', '16:00'), P('15:00', '23:00')]);
    expect(entryNetMinutes(overlap)).toBe(15 * 60);
    const hours = computeMonthHours({
      entries: [e], types: new Map(defaultShiftTypes().map((t) => [t.id, t])), year: 2026, month: 12,
      contract: defaultSettings().contract, holidays: new HolidayCalendar(defaultSettings().holidays),
    });
    expect(hours.countsByType.st_mt).toBe(1);
    expect(hours.workedDays).toBe(1);
  });

  test('4. turno noturno que atravessa a meia-noite', () => {
    const e = entry('2026-12-05', 'st_n', [P('22:00', '08:00')]);
    expect(entryNetMinutes(e)).toBe(600);
    const byDay = netMinutesByCalendarDay(e);
    expect(byDay.get('2026-12-05')).toBe(120);
    expect(byDay.get('2026-12-06')).toBe(480);
  });

  test('4b. noite com dois períodos (22:00–02:00 e 03:00–07:00) – o segundo é no dia seguinte', () => {
    expect(entryNetMinutes(entry('2026-12-05', 'st_n', [P('22:00', '02:00'), P('03:00', '07:00')]))).toBe(480);
  });

  test('5. turno com pausa: a pausa não conta', () => {
    expect(periodNetMinutes(P('08:00', '16:30', 30))).toBe(480);
    expect(entryNetMinutes(entry('2026-12-02', 'st_m', [P('08:00', '16:30', 30)]))).toBe(480);
  });

  test('6. dia de folga: 0 horas, conta como folga e não como dia trabalhado', () => {
    const s = computeMonthSummary(data([entry('2026-12-02', 'st_f', [])]), 2026, 12);
    expect(s.hours.workedMinutes).toBe(0);
    expect(s.hours.workedDays).toBe(0);
    expect(s.hours.categoryDays.off).toBe(1);
  });

  test('dias sem informação NÃO são folgas', () => {
    const s = computeMonthSummary(data([entry('2026-12-02', 'st_m', [P('08:00', '16:00')])]), 2026, 12);
    expect(s.hours.categoryDays.off).toBe(0);
    expect(s.hours.unknownDays).toBe(30);
  });
});

describe('suplementos', () => {
  const hourlySetup = (s: Settings) => {
    s.salary.paymentModel = 'monthly';
    s.salary.hourlyRateMode = 'manual';
    s.salary.hourlyRateCents = 1000; // 10 €/h
    s.salary.baseSalaryCents = 150000;
  };

  test('7. turno ao domingo: suplemento de domingo só nas horas de domingo', () => {
    const d = data([entry('2026-12-06', 'st_m', [P('08:00', '16:00')])], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_sun'), { enabled: true, value: 5000 }); // 50 %
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.sundayMinutes).toBe(480);
    expect(s.salary.supplements).toHaveLength(1);
    expect(s.salary.supplements[0].amountCents).toBe(4000); // 8h × 50% × 10€
  });

  test('8. turno num feriado (25/12)', () => {
    const d = data([entry('2026-12-25', 'st_m', [P('08:00', '16:00')])], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_hol'), { enabled: true, value: 10000 }); // 100 %
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.holidayMinutes).toBe(480);
    expect(s.salary.supplements[0].amountCents).toBe(8000);
  });

  test('9. suplemento noturno 22:00–07:00 sobre turno 16:00–00:00 e noite 00:00–08:00', () => {
    const d = data([
      entry('2026-12-02', 'st_t', [P('16:00', '00:00')]),
      entry('2026-12-03', 'st_n', [P('00:00', '08:00')]),
    ], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_night'), { enabled: true, value: 2500 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    const night = s.salary.supplements.find((l) => l.id === 'sup_night')!;
    expect(night.minutes).toBe(120 + 420); // 2h + 7h
    expect(night.amountCents).toBe(2250); // 9h × 25% × 10€
  });

  test('pausa distribuída proporcionalmente nas janelas horárias', () => {
    const d = data([entry('2026-12-02', 'st_n', [P('22:00', '06:00', 60)])], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_night'), { enabled: true, value: 2500 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.workedMinutes).toBe(420);
    expect(s.salary.supplements[0].minutes).toBe(420);
  });

  test('suplementos não acumuláveis: aplica-se só o maior em cada minuto', () => {
    const d = data([entry('2026-12-06', 'st_m', [P('08:00', '16:00')])], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_sun'), { enabled: true, value: 5000, cumulative: false });
      // domingo 6/12 não é feriado; usar um feriado personalizado nesse dia
      s.holidays.custom = [{ date: '2026-12-06', name: 'Teste', recurring: false }];
      Object.assign(rule(r, 'sup_hol'), { enabled: true, value: 10000, cumulative: false });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.supplements.map((l) => l.id)).toEqual(['sup_hol']);
    expect(s.salary.supplementsTotalCents).toBe(8000);
  });

  test('suplemento por turno conta uma vez por turno (sem duplicar)', () => {
    const d = data([
      entry('2026-12-05', 'st_mt', [P('08:00', '16:00'), P('16:00', '00:00')]),
      entry('2026-12-12', 'st_m', [P('08:00', '16:00')]),
    ], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_sat'), { enabled: true, application: 'perShift', calculationType: 'fixed', value: 1500 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.supplements[0].shifts).toBe(2);
    expect(s.salary.supplements[0].amountCents).toBe(3000);
  });

  test('arredondamento por turno', () => {
    const d = data([entry('2026-12-02', 'st_t', [P('16:00', '22:20')])], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_night'), { enabled: true, value: 2500, startTime: '20:00', endTime: '07:00', roundingMode: 'down', roundingMinutes: 30 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.supplements[0].minutes).toBe(120); // 2h20 → 2h00
  });

  test('suplemento restrito a tipo de turno', () => {
    const d = data([
      entry('2026-12-06', 'st_m', [P('08:00', '16:00')]),
      entry('2026-12-13', 'st_t', [P('16:00', '00:00')]),
    ], (s, r) => {
      hourlySetup(s);
      Object.assign(rule(r, 'sup_sun'), { enabled: true, calculationType: 'fixed', value: 200, shiftTypeIds: ['st_t'] });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.supplements[0].minutes).toBe(480);
    expect(s.salary.supplements[0].amountCents).toBe(1600);
  });
});

describe('salário e mês completo', () => {
  test('10. mês com vários tipos de turno — horas, contagens, bruto', () => {
    const entries = [
      entry('2026-12-02', 'st_m', [P('08:00', '16:00')]),
      entry('2026-12-03', 'st_m', [P('08:00', '16:00')]),
      entry('2026-12-04', 'st_t', [P('16:00', '00:00')]),
      entry('2026-12-05', 'st_mt', [P('08:00', '00:00', 60)]),
      entry('2026-12-06', 'st_f', []),
      entry('2026-12-07', 'st_n', [P('00:00', '08:00')]),
      entry('2026-12-09', 'st_fer', []),
      entry('2026-12-31', 'st_n', [P('22:00', '08:00')]),
    ];
    const d = data(entries, (s, r) => {
      s.salary.baseSalaryCents = 160000;
      s.salary.hourlyRateMode = 'manual';
      s.salary.hourlyRateCents = 1000;
      s.meal = { ...s.meal, enabled: true, dailyCents: 600, payOnVacation: false };
      Object.assign(rule(r, 'sup_sat'), { enabled: true, value: 5000 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.workedMinutes).toBe(480 + 480 + 480 + 900 + 480 + 600);
    expect(s.hours.workedDays).toBe(6);
    expect(s.hours.countsByType).toEqual({ st_m: 2, st_t: 1, st_mt: 1, st_f: 1, st_n: 2, st_fer: 1 });
    expect(s.hours.categoryDays.off).toBe(1);
    expect(s.hours.categoryDays.vacation).toBe(1);
    expect(s.hours.nightShifts).toBe(2);
    // Sábado 5/12: 15h líquidas (16h − 1h pausa)
    expect(s.hours.saturdayMinutes).toBe(900);
    const sat = s.salary.supplements[0];
    expect(sat.amountCents).toBe(7500); // 15h × 50% × 10€
    expect(s.salary.meal.days).toBe(6);
    expect(s.salary.meal.amountCents).toBe(3600);
    expect(s.salary.grossCents).toBe(160000 + 7500 + 3600);
    expect(s.salary.netCents).toBeNull(); // sem descontos configurados
  });

  test('turno de 31/12 22:00 conta no mês de dezembro e não em janeiro', () => {
    const d = data([entry('2026-12-31', 'st_n', [P('22:00', '08:00')])]);
    expect(computeMonthSummary(d, 2026, 12).hours.workedMinutes).toBe(600);
    expect(computeMonthSummary(d, 2027, 1).hours.workedMinutes).toBe(0);
  });

  test('modelo por horas: remuneração = horas pagas × valor/hora', () => {
    const d = data([
      entry('2026-12-02', 'st_m', [P('08:00', '16:00')]),
      entry('2026-12-03', 'st_m', [P('08:00', '15:45')]),
    ], (s) => {
      s.salary.paymentModel = 'hourly';
      s.salary.hourlyRateCents = 1234;
    });
    const s = computeMonthSummary(d, 2026, 12);
    // 15h45 × 12,34 = 194,355 → 194,36
    expect(s.salary.base.amountCents).toBe(19436);
  });

  test('valor/hora derivado = (base × 12) / (52 × horas semanais)', () => {
    const d = data([], (s) => { s.salary.baseSalaryCents = 182000; s.contract.weeklyHours = 35; });
    expect(computeMonthSummary(d, 2026, 12).salary.hourlyRateCents).toBe(1200);
  });

  test('horas extraordinárias acima da referência mensal', () => {
    const entries = Array.from({ length: 23 }, (_, i) => entry(`2026-12-${String(i + 1).padStart(2, '0')}`, 'st_m', [P('08:00', '16:00')]));
    const d = data(entries, (s, r) => {
      s.contract = { ...s.contract, referenceMode: 'fixed', fixedMonthlyHours: 160, overtimeEnabled: true };
      s.salary.hourlyRateMode = 'manual';
      s.salary.hourlyRateCents = 1000;
      Object.assign(rule(r, 'sup_ot'), { enabled: true, value: 12500 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.overtimeMinutes).toBe(23 * 480 - 160 * 60);
    expect(s.salary.overtime?.amountCents).toBe(30000); // 24h × 125% × 10€
  });

  test('líquido apenas quando há descontos configurados', () => {
    const d = data([], (s) => {
      s.salary.baseSalaryCents = 100000;
      s.adjustments = [{ id: 'd1', name: 'Desconto X', type: 'deduction', calculation: 'percentOfGross', value: 1100, excludeMeal: false, enabled: true }];
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.netCents).toBe(89000);
  });

  test('referência por dias úteis exclui feriados e férias', () => {
    const d = data([entry('2026-12-09', 'st_fer', [])]);
    const s = computeMonthSummary(d, 2026, 12);
    // Dez 2026: 23 dias úteis − 3 feriados em dia útil (1, 8, 25) − 1 dia de férias = 19 × 7h
    expect(s.hours.referenceMinutes).toBe(19 * 7 * 60);
  });
});

describe('alterações e eliminações', () => {
  test('11. alterar um turno recalcula sem duplicar', () => {
    const e = entry('2026-12-02', 'st_m', [P('08:00', '16:00')]);
    const d = data([e]);
    expect(computeMonthSummary(d, 2026, 12).hours.workedMinutes).toBe(480);
    const edited = { ...e, shiftTypeId: 'st_mt', periods: [P('08:00', '00:00')] };
    d.entries = d.entries.map((x) => (x.id === e.id ? edited : x));
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.workedMinutes).toBe(960);
    expect(s.hours.countsByType).toEqual({ st_mt: 1 });
  });

  test('12. eliminar um turno remove horas e suplementos', () => {
    const e = entry('2026-12-06', 'st_m', [P('08:00', '16:00')]);
    const d = data([e], (s, r) => {
      s.salary.hourlyRateMode = 'manual';
      s.salary.hourlyRateCents = 1000;
      Object.assign(rule(r, 'sup_sun'), { enabled: true, value: 5000 });
    });
    expect(computeMonthSummary(d, 2026, 12).salary.supplementsTotalCents).toBe(4000);
    d.entries = [];
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.workedMinutes).toBe(0);
    expect(s.salary.supplements).toHaveLength(0);
    expect(s.hours.unknownDays).toBe(31);
  });
});

describe('utilitários', () => {
  test('Páscoa', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });
  test('formatação de moeda pt-PT', () => {
    expect(formatMoney(123456)).toBe('1 234,56 €');
    expect(parseMoney('1 234,56')).toBe(123456);
    expect(parseMoney('9.5')).toBe(950);
    expect(parseMoney('abc')).toBeNull();
  });
  test('alertas: dias consecutivos e descanso reduzido', () => {
    const entries = [
      ...Array.from({ length: 7 }, (_, i) => entry(`2026-12-0${i + 1}`, 'st_m', [P('08:00', '16:00')])),
      entry('2026-12-10', 'st_t', [P('16:00', '00:00')]),
      entry('2026-12-11', 'st_m', [P('08:00', '16:00')]),
    ];
    const s = computeMonthSummary(data(entries), 2026, 12);
    expect(s.alerts.some((a) => a.kind === 'consecutive')).toBe(true);
    expect(s.alerts.some((a) => a.kind === 'rest')).toBe(true);
  });
});

describe('turnos combinados, preço/hora e horas extra', () => {
  test('T+N (16:00–00:00 + 00:00–08:00) conta 16h e passa para o dia seguinte', () => {
    const e = entry('2026-12-05', 'st_tn', [P('16:00', '00:00'), P('00:00', '08:00')]);
    expect(entryNetMinutes(e)).toBe(960);
    const byDay = netMinutesByCalendarDay(e);
    expect(byDay.get('2026-12-05')).toBe(480); // sábado
    expect(byDay.get('2026-12-06')).toBe(480); // domingo
  });

  test('preço/hora próprio ao domingo paga a diferença para o valor/hora normal', () => {
    const d = data([entry('2026-12-06', 'st_m', [P('08:00', '16:00')])], (s, rules) => {
      s.salary = { ...s.salary, paymentModel: 'hourly', hourlyRateMode: 'manual', hourlyRateCents: 1000 };
      Object.assign(rule(rules, 'sup_sun'), { enabled: true, calculationType: 'rate', value: 1500 });
    });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.base.amountCents).toBe(8000);
    expect(s.salary.supplements.find((l) => l.id === 'sup_sun')?.amountCents).toBe(4000);
    expect(s.salary.grossCents).toBe(12000); // 8h × 15 €
  });

  test('turno de horas extra é pago à parte no modelo mensal', () => {
    const d = data([entry('2026-12-02', 'st_x', [P('08:00', '16:00')])], (s, rules) => {
      s.salary = { ...s.salary, paymentModel: 'monthly', baseSalaryCents: 100000 };
      Object.assign(rule(rules, 'sup_ot'), { enabled: true, calculationType: 'rate', value: 1200 });
    });
    d.shiftTypes.push({ ...d.shiftTypes[0], id: 'st_x', name: 'Manhã extra', abbreviation: 'MX', isOvertime: true });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.hours.extraMinutes).toBe(480);
    expect(s.salary.overtime?.amountCents).toBe(9600); // 8h × 12 €
    expect(s.salary.grossCents).toBe(100000 + 9600);
  });

  test('horas extra sem valor configurado geram aviso e não inventam valores', () => {
    const d = data([entry('2026-12-02', 'st_x', [P('08:00', '12:00')])]);
    d.shiftTypes.push({ ...d.shiftTypes[0], id: 'st_x', isOvertime: true });
    const s = computeMonthSummary(d, 2026, 12);
    expect(s.salary.overtime?.amountCents).toBe(0);
    expect(s.salary.warnings.some((w) => w.includes('horas extra'))).toBe(true);
  });
});
