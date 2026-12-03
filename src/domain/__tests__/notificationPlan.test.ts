import { defaultSettings, defaultShiftTypes, defaultSupplements } from '../defaults';
import type { AppData } from '../types';

import { planNotifications } from '../notificationPlan';

const base = (enabled: boolean): AppData => ({
  shiftTypes: defaultShiftTypes(),
  supplements: defaultSupplements(),
  settings: { ...defaultSettings(), notifications: { ...defaultSettings().notifications, enabled } },
  entries: [
    { id: 'a', date: '2026-12-04', shiftTypeId: 'st_m', periods: [{ start: '08:00', end: '16:00', breakMinutes: 0 }], notes: '', isDemo: false, createdAt: '', updatedAt: '' },
    { id: 'b', date: '2026-12-05', shiftTypeId: 'st_f', periods: [], notes: '', isDemo: false, createdAt: '', updatedAt: '' },
  ],
});

describe('planeamento de notificações locais', () => {
  const now = new Date(2026, 11, 3, 9, 0); // 03/12/2026 09:00

  test('desativadas → nenhuma notificação', () => {
    expect(planNotifications(base(false), now)).toEqual([]);
  });

  test('aviso na véspera apenas para turnos de trabalho, lembrete e resumo do mês', () => {
    const list = planNotifications(base(true), now);
    const shift = list.filter((n) => n.title === 'Turno amanhã');
    expect(shift).toHaveLength(1);
    expect(shift[0].body).toBe('Manhã (08:00–16:00)');
    expect(shift[0].date).toEqual(new Date(2026, 11, 3, 20, 0));
    expect(list.filter((n) => n.title === 'Preencher a escala').map((n) => n.date.getDate())).toEqual([25, 25, 25]);
    const summary = list.find((n) => n.title.startsWith('Resumo de dezembro'));
    expect(summary?.date).toEqual(new Date(2026, 11, 31, 21, 0));
    expect(summary?.body).toContain('8h em 1 dias');
  });
});
