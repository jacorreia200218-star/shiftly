import React from 'react';

import { update } from '@/features/settings/helpers';
import { useApp } from '@/state';
import { FieldRow, Screen, Section } from '@/ui/components';

export default function ProfileScreen() {
  const p = useApp((s) => s.settings.profile);
  const set = (patch: Partial<typeof p>) => update((s) => ({ ...s, profile: { ...s.profile, ...patch } }));
  return (
    <Screen>
      <Section footer="Usado apenas nos relatórios exportados. Fica guardado só neste dispositivo.">
        <FieldRow label="Nome" value={p.name} onChangeText={(name) => set({ name })} placeholder="Opcional" autoCapitalize="words" />
        <FieldRow label="Instituição" value={p.institution} onChangeText={(institution) => set({ institution })} placeholder="Opcional" />
        <FieldRow label="Profissão" value={p.profession} onChangeText={(profession) => set({ profession })} placeholder="Opcional" />
      </Section>
    </Screen>
  );
}
