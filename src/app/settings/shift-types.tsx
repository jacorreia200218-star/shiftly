import { router } from 'expo-router';
import { ArrowDown, ArrowUp, Combine, Plus } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { formatMinutes } from '@/domain/dates';
import { entryNetMinutes } from '@/domain/hours';
import { actions, useApp } from '@/state';
import { Button, IconButton, Row, Screen, Section, ShiftBadge } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

export default function ShiftTypesScreen() {
  const t = useTheme();
  const all = useApp((s) => s.shiftTypes);
  const active = all.filter((x) => !x.archived);
  const archived = all.filter((x) => x.archived);

  const move = (id: string, d: number) => {
    const ids = active.map((x) => x.id);
    const i = ids.indexOf(id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    actions().reorderShiftTypes([...ids, ...archived.map((x) => x.id)]);
  };

  const describe = (periods: { start: string; end: string; breakMinutes: number }[]) => {
    if (!periods.length) return 'Sem horário';
    const mins = entryNetMinutes({ date: '2000-01-01', periods });
    return `${periods.map((p) => `${p.start}–${p.end}`).join(' + ')} · ${formatMinutes(mins)}`;
  };

  return (
    <Screen>
      <Section title="Tipos de turno" footer="Os horários são predefinições: pode sempre ajustar o horário de um dia específico no calendário.">
        {active.map((st, i) => (
          <Row
            key={st.id}
            label={st.name}
            detail={`${describe(st.defaultPeriods)}${st.isOvertime ? ' · horas extra' : ''}`}
            left={<ShiftBadge abbreviation={st.abbreviation} color={st.color} />}
            onPress={() => router.push({ pathname: '/settings/shift-type/[id]', params: { id: st.id } })}
            right={
              <View style={{ flexDirection: 'row' }}>
                <IconButton label={`Subir ${st.name}`} size={30} onPress={() => move(st.id, -1)} style={{ backgroundColor: 'transparent', opacity: i === 0 ? 0.3 : 1 }}><ArrowUp size={16} color={t.textSecondary} /></IconButton>
                <IconButton label={`Descer ${st.name}`} size={30} onPress={() => move(st.id, 1)} style={{ backgroundColor: 'transparent', opacity: i === active.length - 1 ? 0.3 : 1 }}><ArrowDown size={16} color={t.textSecondary} /></IconButton>
              </View>
            }
          />
        ))}
      </Section>
      <Button title="Novo tipo de turno" kind="secondary" icon={<Plus size={18} color={t.accent} />} onPress={() => router.push({ pathname: '/settings/shift-type/[id]', params: { id: 'new' } })} style={{ marginTop: space.lg }} />
      <Button title="Combinar turnos (ex.: Tarde + Noite)" kind="plain" icon={<Combine size={18} color={t.accent} />} onPress={() => router.push('/settings/shift-combo')} style={{ marginTop: space.sm }} />
      {archived.length ? (
        <Section title="Arquivados" footer="Tipos removidos que ainda têm turnos registados. Pode reativá-los.">
          {archived.map((st) => (
            <Row key={st.id} label={st.name} left={<ShiftBadge abbreviation={st.abbreviation} color={st.color} />} onPress={() => router.push({ pathname: '/settings/shift-type/[id]', params: { id: st.id } })} />
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
