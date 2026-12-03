import { Plus, Trash2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { formatDate, parseISO, todayISO } from '@/domain/dates';
import { carnival, nationalHolidays } from '@/domain/holidays';
import { update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { Button, FieldRow, IconButton, Row, Screen, Section, ToggleRow, Txt } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

function parseDateInput(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]);
  if (d < 1 || d > 31 || mo < 1 || mo > 12) return null;
  const y = m[3] ? Number(m[3]) : null;
  const md = `${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return y ? `${y}-${md}` : md;
}

export default function HolidaysScreen() {
  const t = useTheme();
  const h = useApp((s) => s.settings.holidays);
  const set = (patch: Partial<typeof h>) => update((s) => ({ ...s, holidays: { ...s.holidays, ...patch } }));
  const year = parseISO(todayISO()).y;
  const national = useMemo(() => [...nationalHolidays(year).entries()], [year]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');

  const add = () => {
    const parsed = parseDateInput(date);
    if (!parsed || !name.trim()) { toast('Indique o nome e a data (DD/MM ou DD/MM/AAAA)'); return; }
    const recurring = parsed.length === 5;
    set({ custom: [...h.custom, { name: name.trim(), date: parsed, recurring }] });
    setName(''); setDate('');
  };

  return (
    <Screen>
      <Section footer="Usados para identificar horas em feriados e para as horas de referência mensais.">
        <ToggleRow label="Feriados nacionais" value={h.nationalEnabled} onChange={(nationalEnabled) => set({ nationalEnabled })} />
        <ToggleRow label="Carnaval" detail={`Em ${year}: ${formatDate(carnival(year))}`} value={h.includeCarnival} onChange={(includeCarnival) => set({ includeCarnival })} />
      </Section>

      <Section title="Feriados municipais e outros">
        {h.custom.map((c, i) => (
          <Row
            key={`${c.date}-${i}`}
            label={c.name}
            value={c.recurring ? `${c.date.slice(3, 5)}/${c.date.slice(0, 2)} (anual)` : formatDate(c.date)}
            right={
              <IconButton label={`Remover ${c.name}`} size={32} onPress={() => set({ custom: h.custom.filter((_, j) => j !== i) })} style={{ backgroundColor: 'transparent', marginLeft: 4 }}>
                <Trash2 size={16} color={t.danger} />
              </IconButton>
            }
          />
        ))}
        <FieldRow label="Nome" value={name} onChangeText={setName} placeholder="Ex.: Santo António" />
        <FieldRow label="Data" value={date} onChangeText={setDate} placeholder="DD/MM" keyboardType="numbers-and-punctuation" detail="DD/MM repete todos os anos; DD/MM/AAAA só nesse ano" />
      </Section>
      <Button title="Adicionar feriado" kind="secondary" icon={<Plus size={18} color={t.accent} />} onPress={add} style={{ marginTop: space.md }} />

      {h.nationalEnabled ? (
        <Section title={`Feriados nacionais ${year}`}>
          {national.map(([d, n]) => <Row key={d} label={n} value={formatDate(d)} />)}
        </Section>
      ) : null}
      <View style={{ height: space.lg }} />
      <Txt v="caption" tertiary center>Feriados obrigatórios do Código do Trabalho (art. 234.º).</Txt>
    </Screen>
  );
}
