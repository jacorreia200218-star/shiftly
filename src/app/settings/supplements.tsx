import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import React from 'react';
import { Switch } from 'react-native';

import { describeRule } from '@/features/settings/helpers';
import { actions, useApp } from '@/state';
import { Button, Row, Screen, Section } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

export default function SupplementsScreen() {
  const t = useTheme();
  const rules = useApp((s) => s.supplements);
  return (
    <Screen>
      <Section
        title="Suplementos"
        footer="Para cada um pode indicar um preço/hora próprio (ex.: domingo a 15 €/h), uma percentagem do valor/hora ou um valor extra. Começam desativados e com valor 0 — a aplicação não assume nenhuma regra. As horas extra incluem os turnos marcados como «Horas extra» em Tipos de turno."
      >
        {rules.map((r) => (
          <Row
            key={r.id}
            label={r.name}
            detail={describeRule(r)}
            onPress={() => router.push({ pathname: '/settings/supplement/[id]', params: { id: r.id } })}
            right={<Switch value={r.enabled} onValueChange={(enabled) => actions().saveSupplement({ ...r, enabled })} trackColor={{ true: t.accent }} accessibilityLabel={`Ativar ${r.name}`} />}
            chevron={false}
          />
        ))}
      </Section>
      <Button title="Novo suplemento" kind="secondary" icon={<Plus size={18} color={t.accent} />} onPress={() => router.push({ pathname: '/settings/supplement/[id]', params: { id: 'new' } })} style={{ marginTop: space.lg }} />
    </Screen>
  );
}
