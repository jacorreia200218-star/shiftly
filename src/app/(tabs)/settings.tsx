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

function Icon({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const t = useTheme();
  const settings = useApp((s) => s.settings);
  const types = useApp((s) => s.shiftTypes.filter((x) => !x.archived).length);
  const supplements = useApp((s) => s.supplements.filter((x) => x.enabled).length);
  const ic = { size: 17, color: '#fff' };
  const { salary } = settings;

  return (
    <Screen header={<LargeTitle title="Definições" />}>
      <Section title="Perfil">
        <Row
          label={settings.profile.name || 'O seu perfil'}
          detail={[settings.profile.profession, settings.profile.institution].filter(Boolean).join(' · ') || 'Nome, instituição e profissão'}
          left={<Icon color="#8E8E93"><User {...ic} /></Icon>}
          onPress={() => router.push('/settings/profile')}
        />
      </Section>

      <Section title="Horários">
        <Row label="Tipos de turno e horários" value={`${types}`} left={<Icon color="#5E5CE6"><Clock {...ic} /></Icon>} onPress={() => router.push('/settings/shift-types')} />
      </Section>

      <Section title="Remuneração">
        <Row
          label="Salário e valor/hora"
          value={salary.paymentModel === 'monthly' ? (salary.baseSalaryCents ? formatMoney(salary.baseSalaryCents) : 'Por definir') : salary.hourlyRateCents ? `${formatMoney(salary.hourlyRateCents)}/h` : 'Por definir'}
          left={<Icon color="#34A853"><Euro {...ic} /></Icon>}
          onPress={() => router.push('/settings/salary')}
        />
        <Row label="Suplementos" value={supplements ? `${supplements} ${supplements === 1 ? 'ativo' : 'ativos'}` : 'Nenhum ativo'} left={<Icon color="#F29B38"><Percent {...ic} /></Icon>} onPress={() => router.push('/settings/supplements')} />
        <Row label="Subsídio de alimentação" value={settings.meal.enabled ? `${formatMoney(settings.meal.dailyCents)}/dia` : 'Desativado'} left={<Icon color="#E0607E"><Utensils {...ic} /></Icon>} onPress={() => router.push('/settings/meal')} />
        <Row label="Abonos e descontos" value={settings.adjustments.length ? String(settings.adjustments.length) : undefined} left={<Icon color="#4FB6B0"><Wallet {...ic} /></Icon>} onPress={() => router.push('/settings/adjustments')} />
      </Section>

      <Section title="Contrato">
        <Row label="Horas e dias de trabalho" value={`${String(settings.contract.weeklyHours).replace('.', ',')}h/semana`} left={<Icon color="#3B4A8C"><FileSignature {...ic} /></Icon>} onPress={() => router.push('/settings/contract')} />
        <Row label="Feriados" value={settings.holidays.nationalEnabled ? 'Nacionais' : 'Personalizados'} left={<Icon color="#E5484D"><CalendarHeart {...ic} /></Icon>} onPress={() => router.push('/settings/holidays')} />
        <Row label="Alertas de planeamento" value={settings.alerts.enabled ? 'Ativos' : 'Desativados'} left={<Icon color="#C27C0E"><TriangleAlert {...ic} /></Icon>} onPress={() => router.push('/settings/alerts')} />
      </Section>

      <Section title="Aplicação">
        <Row label="Aparência" value={{ system: 'Automático', light: 'Claro', dark: 'Escuro' }[settings.appearance.theme]} left={<Icon color="#AF52DE"><Palette {...ic} /></Icon>} onPress={() => router.push('/settings/appearance')} />
        <Row label="Notificações" value={settings.notifications.enabled ? 'Ativas' : 'Desativadas'} left={<Icon color="#FF3B30"><Bell {...ic} /></Icon>} onPress={() => router.push('/settings/notifications')} />
        <Row label="Backup e exportação" left={<Icon color="#007AFF"><Database {...ic} /></Icon>} onPress={() => router.push('/settings/data')} />
      </Section>

      <View style={{ alignItems: 'center', marginTop: space.xxl }}>
        <BriefcaseMedical size={22} color={t.textTertiary} />
        <Txt v="footnote" tertiary style={{ marginTop: 6 }}>Shiftly 1.0 · dados guardados apenas neste dispositivo</Txt>
      </View>
    </Screen>
  );
}
