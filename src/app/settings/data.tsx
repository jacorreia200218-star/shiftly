import { Download, FileSpreadsheet, FileText, FlaskConical, RotateCcw, Upload } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { daysInMonth, formatMonthYear, monthKey, MONTHS_PT, toISO } from '@/domain/dates';
import { entriesToCSV, makeBackup, monthReportHTML, parseBackup } from '@/domain/exporting';
import { computeMonthSummary, typeMap } from '@/domain/summary';
import { pickTextFile, sharePDF, shareText } from '@/services/files';
import { actions, appStore, useApp } from '@/state';
import { useUI } from '@/state/ui';
import { Row, Screen, Section, Txt } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

export default function DataScreen() {
  const t = useTheme();
  const { y, m } = useUI((s) => s.month);
  const entriesCount = useApp((s) => s.entries.length);
  const demoCount = useApp((s) => s.entries.filter((e) => e.isDemo).length);
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try { await fn(); } catch (e) {
      toast(e instanceof Error ? e.message : 'Ocorreu um erro.');
    } finally { setBusy(null); }
  };

  const data = () => appStore.getState();
  const icon = (key: string, I: typeof Download, color = t.accent) => (busy === key ? <ActivityIndicator /> : <I size={20} color={color} />);

  return (
    <Screen>
      <Section title={`Exportar · ${formatMonthYear(y, m)}`} footer="Pode escolher outro mês no calendário antes de exportar.">
        <Row label="Resumo mensal em PDF" left={icon('pdf', FileText)} onPress={() => run('pdf', async () => {
          const s = data();
          const summary = computeMonthSummary(s, y, m);
          await sharePDF(`Shiftly-${monthKey(y, m)}.pdf`, monthReportHTML(s, summary, typeMap(s.shiftTypes)));
        })} />
        <Row label="Turnos do mês em CSV" left={icon('csv', FileSpreadsheet)} onPress={() => run('csv', async () => {
          const s = data();
          const csv = entriesToCSV(s.entries, typeMap(s.shiftTypes), { from: toISO(y, m, 1), to: toISO(y, m, daysInMonth(y, m)) });
          await shareText(`Shiftly-turnos-${monthKey(y, m)}.csv`, csv, 'text/csv', 'public.comma-separated-values-text');
        })} />
        <Row label="Todos os turnos em CSV" detail={`${entriesCount} registos`} left={icon('csvall', FileSpreadsheet)} onPress={() => run('csvall', async () => {
          const s = data();
          await shareText('Shiftly-turnos.csv', entriesToCSV(s.entries, typeMap(s.shiftTypes)), 'text/csv', 'public.comma-separated-values-text');
        })} />
      </Section>

      <Section title="Backup" footer="O backup inclui turnos, tipos de turno, suplementos e todas as definições. Guarde-o no iCloud Drive ou envie-o para si.">
        <Row label="Criar backup (JSON)" left={icon('backup', Download)} onPress={() => run('backup', async () => {
          const json = JSON.stringify(makeBackup(data()), null, 2);
          const d = new Date();
          await shareText(`Shiftly-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, json, 'application/json', 'public.json');
        })} />
        <Row label="Importar backup" detail="Substitui todos os dados atuais" left={icon('import', Upload)} onPress={() => run('import', async () => {
          const text = await pickTextFile();
          if (!text) return;
          const imported = parseBackup(text);
          confirm(
            'Importar backup?',
            `Os dados atuais serão substituídos por ${imported.entries.length} turnos e respetivas definições.`,
            async () => { await actions().replaceAll(imported); toast('Backup importado'); },
            'Importar',
          );
        })} />
      </Section>

      <Section title="Dados de exemplo" footer="Os turnos de exemplo ficam marcados e podem ser removidos a qualquer momento, sem afetar os seus registos.">
        <Row label={`Preencher ${MONTHS_PT[m - 1].toLowerCase()} de ${y} com exemplo`} detail="Só nos dias sem registo" left={icon('demo', FlaskConical)} onPress={() => run('demo', async () => {
          const n = await actions().loadDemoMonth(y, m);
          toast(n ? `${n} turnos de exemplo adicionados` : 'Não há dias livres neste mês');
        })} />
        {demoCount > 0 ? (
          <Row label={`Remover dados de exemplo (${demoCount})`} destructive left={icon('cleardemo', FlaskConical, t.danger)} onPress={() => run('cleardemo', async () => {
            const n = await actions().clearDemo();
            toast(`${n} turnos de exemplo removidos`);
          })} />
        ) : null}
      </Section>

      <Section title="Repor">
        <Row label="Apagar todos os dados" destructive left={<RotateCcw size={20} color={t.danger} />} onPress={() => confirm(
          'Apagar todos os dados?',
          'Todos os turnos e definições serão eliminados deste dispositivo. Recomenda-se criar um backup antes.',
          async () => { await actions().resetAll(); toast('Dados apagados'); },
          'Apagar tudo',
        )} />
      </Section>
      <View style={{ height: space.lg }} />
      <Txt v="caption" tertiary center>Os dados ficam guardados localmente neste iPhone (SQLite).</Txt>
    </Screen>
  );
}
