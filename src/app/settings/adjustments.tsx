import { Plus, Trash2 } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { newId } from '@/domain/defaults';
import type { Adjustment } from '@/domain/types';
import { moneyField, percentField, update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { Button, FieldRow, IconButton, NumberFieldRow, Screen, Section, Segmented, ToggleRow, Txt } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { space, useTheme } from '@/ui/theme';

export default function AdjustmentsScreen() {
  const t = useTheme();
  const list = useApp((s) => s.settings.adjustments);
  const setList = (fn: (l: Adjustment[]) => Adjustment[]) => update((s) => ({ ...s, adjustments: fn(s.adjustments) }));
  const patch = (id: string, p: Partial<Adjustment>) => setList((l) => l.map((a) => (a.id === id ? { ...a, ...p } : a)));
  const add = (type: Adjustment['type']) => setList((l) => [...l, {
    id: newId('adj'), name: type === 'allowance' ? 'Novo abono' : 'Novo desconto', type, calculation: 'fixed', value: 0, excludeMeal: false, enabled: true,
  }]);

  return (
    <Screen>
      <Txt v="footnote" secondary style={{ marginTop: space.lg, marginHorizontal: space.lg }}>
        Abonos somam ao valor bruto. Descontos permitem estimar o líquido — a aplicação não inclui taxas de IRS ou Segurança Social: introduza os valores ou percentagens que se aplicam a si.
      </Txt>
      {list.map((a) => (
        <Section key={a.id} title={a.type === 'allowance' ? 'Abono' : 'Desconto'}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <FieldRow label="Nome" value={a.name} onChangeText={(name) => patch(a.id, { name })} />
            </View>
            <IconButton label={`Eliminar ${a.name}`} onPress={() => confirm('Eliminar?', a.name, () => setList((l) => l.filter((x) => x.id !== a.id)))} style={{ backgroundColor: 'transparent', marginRight: space.sm }}>
              <Trash2 size={18} color={t.danger} />
            </IconButton>
          </View>
          <View style={{ padding: space.md }}>
            <Segmented value={a.calculation} onChange={(calculation) => patch(a.id, { calculation, value: 0 })}
              options={[{ value: 'fixed', label: 'Valor fixo' }, { value: 'percentOfGross', label: '% do bruto' }]} />
          </View>
          {a.calculation === 'fixed'
            ? <NumberFieldRow label="Valor mensal" suffix="€" value={a.value} {...moneyField} onCommit={(value) => patch(a.id, { value })} />
            : <NumberFieldRow label="Percentagem" suffix="%" value={a.value} {...percentField} onCommit={(value) => patch(a.id, { value })} />}
          {a.type === 'deduction' && a.calculation === 'percentOfGross'
            ? <ToggleRow label="Excluir subsídio de alimentação da base" value={a.excludeMeal} onChange={(excludeMeal) => patch(a.id, { excludeMeal })} />
            : null}
          <ToggleRow label="Ativo" value={a.enabled} onChange={(enabled) => patch(a.id, { enabled })} />
        </Section>
      ))}
      <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
        <Button title="Abono" kind="secondary" icon={<Plus size={18} color={t.accent} />} onPress={() => add('allowance')} style={{ flex: 1 }} accessibilityLabel="Adicionar abono" />
        <Button title="Desconto" kind="secondary" icon={<Plus size={18} color={t.accent} />} onPress={() => add('deduction')} style={{ flex: 1 }} accessibilityLabel="Adicionar desconto" />
      </View>
    </Screen>
  );
}
