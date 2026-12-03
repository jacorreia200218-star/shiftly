import { router } from 'expo-router';
import {
  Bell, BriefcaseMedical, CalendarHeart, Clock, Database, Euro, FileSignature, Palette, Percent,
  TriangleAlert, User, Utensils, Wallet,
} from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { formatMoney } from '@/domain/money';
import { useApp } from '@/state';
import { LargeTitle, Row, Screen, Section, Txt } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

function Icon({ children }: { children: React.ReactNode; color?: string }) {
  return <View style={{ width: 24, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
}

export default function SettingsScreen() {
  const t = useTheme();
  const settings = useApp((s) => s.settings);
  const types = useApp((s) => s.shiftTypes.filter((x) => !x.archived).length);
  const supplements = useApp((s) => s.supplements.filter((x) => x.enabled).length);
  const ic = { size: 20, strokeWidth: 1.6, color: t.textSecondary };
  const { salary } = settings;

  return (
    <Screen header={<LargeTitle title="Definições" />}>
      <Section title="Perfil">
        <Row
          label={settings.profile.name || 'O seu perfil'}
          detail={[settings.profile.profession, settings.profile.institution].filter(Boolean).join(' · ') || 'Nome, instituição e profissão'}
          left={<Icon><User {...ic} /></Icon>}
          onPress={() => router.push('/settings/profile')}
        />
      </Section>

      <Section title="Horários">
        <Row label="Tipos de turno e horários" value={`${types}`} left={<Icon><Clock {...ic} /></Icon>} onPress={() => router.push('/settings/shift-types')} />
      </Section>

      <Section title="Remuneração">
        <Row
          label="Salário e valor/hora"
          value={salary.paymentModel === 'monthly' ? (salary.baseSalaryCents ? formatMoney(salary.baseSalaryCents) : 'Por definir') : salary.hourlyRateCents ? `${formatMoney(salary.hourlyRateCents)}/h` : 'Por definir'}
          left={<Icon><Euro {...ic} /></Icon>}
          onPress={() => router.push('/settings/salary')}
        />
        <Row label="Suplementos e horas extra" detail="Noite, fins de semana, feriados" value={supplements ? `${supplements} ${supplements === 1 ? 'ativo' : 'ativos'}` : 'Nenhum ativo'} left={<Icon><Percent {...ic} /></Icon>} onPress={() => router.push('/settings/supplements')} />
        <Row label="Subsídio de alimentação" value={settings.meal.enabled ? `${formatMoney(settings.meal.dailyCents)}/dia` : 'Desativado'} left={<Icon><Utensils {...ic} /></Icon>} onPress={() => router.push('/settings/meal')} />
        <Row label="Abonos e descontos" value={settings.adjustments.length ? String(settings.adjustments.length) : undefined} left={<Icon><Wallet {...ic} /></Icon>} onPress={() => router.push('/settings/adjustments')} />
      </Section>

      <Section title="Contrato">
        <Row label="Horas e dias de trabalho" value={`${String(settings.contract.weeklyHours).replace('.', ',')}h/semana`} left={<Icon><FileSignature {...ic} /></Icon>} onPress={() => router.push('/settings/contract')} />
        <Row label="Feriados" value={settings.holidays.nationalEnabled ? 'Nacionais' : 'Personalizados'} left={<Icon><CalendarHeart {...ic} /></Icon>} onPress={() => router.push('/settings/holidays')} />
        <Row label="Alertas de planeamento" value={settings.alerts.enabled ? 'Ativos' : 'Desativados'} left={<Icon><TriangleAlert {...ic} /></Icon>} onPress={() => router.push('/settings/alerts')} />
      </Section>

      <Section title="Aplicação">
        <Row label="Aparência" value={{ system: 'Automático', light: 'Claro', dark: 'Escuro' }[settings.appearance.theme]} left={<Icon><Palette {...ic} /></Icon>} onPress={() => router.push('/settings/appearance')} />
        <Row label="Notificações" value={settings.notifications.enabled ? 'Ativas' : 'Desativadas'} left={<Icon><Bell {...ic} /></Icon>} onPress={() => router.push('/settings/notifications')} />
        <Row label="Backup e exportação" left={<Icon><Database {...ic} /></Icon>} onPress={() => router.push('/settings/data')} />
      </Section>

      <View style={{ alignItems: 'center', marginTop: space.xxl }}>
        <BriefcaseMedical size={20} strokeWidth={1.5} color={t.textTertiary} />
        <Txt v="footnote" tertiary style={{ marginTop: 6 }}>Shiftly 1.0 · dados guardados apenas neste dispositivo</Txt>
      </View>
    </Screen>
  );
}
