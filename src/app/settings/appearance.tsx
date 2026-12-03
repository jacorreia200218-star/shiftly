import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { Row, Screen, Section, Segmented, ToggleRow, Txt } from '@/ui/components';
import { space } from '@/ui/theme';

export default function AppearanceScreen() {
  const a = useApp((s) => s.settings.appearance);
  const set = (patch: Partial<typeof a>) => update((s) => ({ ...s, appearance: { ...s.appearance, ...patch } }));
  return (
    <Screen>
      <View style={{ marginTop: space.xl }}>
        <Txt v="footnote" secondary style={{ marginLeft: space.lg, marginBottom: space.sm }}>TEMA</Txt>
        <Segmented value={a.theme} onChange={(theme) => set({ theme })}
          options={[{ value: 'system', label: 'Automático' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Escuro' }]} />
      </View>
      <Section title="Cores dos turnos">
        <Row label="Alterar cores e siglas" onPress={() => router.push('/settings/shift-types')} />
      </Section>
      <Section title="Registo rápido" footer="Depois de escolher um turno na folha do dia, passa automaticamente para o dia seguinte.">
        <ToggleRow label="Avançar para o dia seguinte" value={a.autoAdvance} onChange={(autoAdvance) => set({ autoAdvance })} />
      </Section>
    </Screen>
  );
}
