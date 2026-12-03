import React from 'react';

import { intField, update } from '@/features/settings/helpers';
import { notificationsSupported, requestNotificationPermission } from '@/services/notifications';
import { useApp } from '@/state';
import { NumberFieldRow, Row, Screen, Section, ToggleRow } from '@/ui/components';
import { TimeField } from '@/ui/TimeField';
import { space } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { View } from 'react-native';

export default function NotificationsScreen() {
  const n = useApp((s) => s.settings.notifications);
  const set = (patch: Partial<typeof n>) => update((s) => ({ ...s, notifications: { ...s.notifications, ...patch } }));

  const toggle = async (enabled: boolean) => {
    if (enabled) {
      if (!notificationsSupported()) { toast('Notificações disponíveis apenas no iPhone'); return; }
      const ok = await requestNotificationPermission();
      if (!ok) { toast('Permissão recusada. Ative nas Definições do iPhone.'); return; }
    }
    set({ enabled });
  };

  return (
    <Screen>
      <Section footer="Notificações locais, geradas no próprio iPhone. Não é necessária internet.">
        <ToggleRow label="Ativar notificações" value={n.enabled} onChange={toggle} />
      </Section>
      {n.enabled ? (
        <>
          <Section title="Aviso de turno no dia seguinte">
            <ToggleRow label="Avisar na véspera" value={n.nextShift} onChange={(nextShift) => set({ nextShift })} />
            {n.nextShift ? (
              <View style={{ padding: space.lg }}>
                <TimeField label="Hora do aviso" value={n.nextShiftTime} onChange={(nextShiftTime) => set({ nextShiftTime })} />
              </View>
            ) : null}
          </Section>
          <Section title="Lembrete para preencher a escala">
            <ToggleRow label="Lembrete mensal" value={n.fillReminder} onChange={(fillReminder) => set({ fillReminder })} />
            {n.fillReminder ? (
              <NumberFieldRow label="Dia do mês" keyboardType="number-pad" value={n.fillReminderDay} {...intField}
                parse={(s) => { const v = intField.parse(s); return v !== null && v >= 1 && v <= 31 ? v : null; }}
                onCommit={(fillReminderDay) => set({ fillReminderDay })} />
            ) : null}
          </Section>
          <Section title="Resumo do mês" footer="No último dia do mês, às 21:00, com horas, dias e estimativa bruta.">
            <ToggleRow label="Resumo mensal" value={n.monthSummary} onChange={(monthSummary) => set({ monthSummary })} />
          </Section>
        </>
      ) : null}
      {!notificationsSupported() ? <Section><Row label="Não disponível nesta pré-visualização" /></Section> : null}
    </Screen>
  );
}
