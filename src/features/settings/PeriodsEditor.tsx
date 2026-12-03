import { Minus, Moon, Plus, X } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { formatMinutes, hhmmToMinutes, isValidHHMM } from '@/domain/dates';
import { entryNetMinutes, periodGrossMinutes } from '@/domain/hours';
import type { ShiftPeriod } from '@/domain/types';
import { Button, IconButton, Txt } from '@/ui/components';
import { TimeField } from '@/ui/TimeField';
import { radius, space, useTheme } from '@/ui/theme';

/** Editor de períodos (entrada, saída, pausa) com cálculo automático da duração. */
export function PeriodsEditor({ periods, onChange }: { periods: ShiftPeriod[]; onChange: (p: ShiftPeriod[]) => void }) {
  const t = useTheme();
  const valid = periods.every((p) => isValidHHMM(p.start) && isValidHHMM(p.end) && p.breakMinutes < periodGrossMinutes(p));
  const net = valid ? entryNetMinutes({ date: '2000-01-01', periods }) : 0;
  const upd = (i: number, patch: Partial<ShiftPeriod>) => onChange(periods.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  return (
    <View>
      {periods.map((p, i) => {
        const crosses = isValidHHMM(p.start) && isValidHHMM(p.end) && hhmmToMinutes(p.end) <= hhmmToMinutes(p.start);
        return (
          <View key={i} style={{ backgroundColor: t.surface, borderRadius: radius.lg, padding: space.md, marginBottom: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.sm }}>
              <Txt v="subhead" style={{ flex: 1, fontWeight: '600' }}>{periods.length > 1 ? `Período ${i + 1}` : 'Período'}</Txt>
              <IconButton label={`Remover período ${i + 1}`} size={30} onPress={() => onChange(periods.filter((_, j) => j !== i))} style={{ backgroundColor: 'transparent' }}>
                <X size={18} color={t.textSecondary} />
              </IconButton>
            </View>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <TimeField label="Entrada" value={p.start} onChange={(v) => upd(i, { start: v })} />
              <TimeField label="Saída" value={p.end} onChange={(v) => upd(i, { end: v })} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md }}>
              <Txt style={{ flex: 1 }}>Intervalo de descanso</Txt>
              <IconButton label="Diminuir intervalo" size={34} onPress={() => upd(i, { breakMinutes: Math.max(0, p.breakMinutes - 15) })} style={{ backgroundColor: t.surfaceAlt }}><Minus size={16} color={t.text} /></IconButton>
              <Txt v="headline" style={{ width: 70, textAlign: 'center' }}>{p.breakMinutes} min</Txt>
              <IconButton label="Aumentar intervalo" size={34} onPress={() => upd(i, { breakMinutes: p.breakMinutes + 15 })} style={{ backgroundColor: t.surfaceAlt }}><Plus size={16} color={t.text} /></IconButton>
            </View>
            {crosses ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
                <Moon size={14} color={t.textSecondary} />
                <Txt v="footnote" secondary style={{ marginLeft: 6 }}>Atravessa a meia-noite</Txt>
              </View>
            ) : null}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Button
          title={periods.length ? 'Adicionar período' : 'Definir horário'}
          kind="plain" compact icon={<Plus size={18} color={t.accent} />}
          onPress={() => {
            const last = periods[periods.length - 1];
            onChange([...periods, last ? { start: last.end, end: last.end, breakMinutes: 0 } : { start: '08:00', end: '16:00', breakMinutes: 0 }]);
          }}
        />
        <View style={{ flex: 1 }} />
        {periods.length ? <Txt v="headline" color={t.accent}>Duração efetiva: {valid ? formatMinutes(net) : '—'}</Txt> : <Txt secondary>Sem horário</Txt>}
      </View>
    </View>
  );
}
