import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, ClipboardCopy, CopyPlus, Eraser, Plus, Repeat, Trash2 } from 'lucide-react-native';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addDays, formatDate, formatLongDate, formatMinutes, isValidHHMM } from '@/domain/dates';
import { entryNetMinutes } from '@/domain/hours';
import { ShiftChip } from '@/features/shifts/QuickShiftBar';
import { actions, useApp, useEntriesByDate, useHolidays, useTypeMap } from '@/state';
import { useUI } from '@/state/ui';
import { haptic, IconButton, ShiftBadge, Txt } from '@/ui/components';
import { radius, space, useTheme } from '@/ui/theme';
import { toast } from '@/ui/toast';

const undoAction = { label: 'Desfazer', onPress: () => { actions().undo(); } };

export default function DaySheet() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date: string }>();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : null;
  const byDate = useEntriesByDate();
  const types = useTypeMap();
  const holidays = useHolidays();
  const shiftTypes = useApp((s) => s.shiftTypes).filter((x) => !x.archived);
  const lastUsedId = useApp((s) => s.lastUsedTypeId);
  const autoAdvance = useApp((s) => s.settings.appearance.autoAdvance);

  if (!date) {
    return <View style={{ padding: space.xl }}><Txt>Data inválida.</Txt></View>;
  }
  const entries = byDate.get(date) ?? [];
  const holiday = holidays.name(date);
  const lastUsed = shiftTypes.find((x) => x.id === lastUsedId);

  const moveTo = (d: string) => {
    const { y, m } = useUI.getState().month;
    if (d.slice(0, 7) !== `${y}-${String(m).padStart(2, '0')}`) useUI.getState().setMonth(Number(d.slice(0, 4)), Number(d.slice(5, 7)));
    router.setParams({ date: d });
  };

  const pick = async (typeId: string) => {
    await actions().setDayShift(date, typeId);
    haptic('success');
    const st = types.get(typeId);
    toast(`${st?.abbreviation ?? 'Turno'} · ${formatDate(date)}`, undoAction);
    if (autoAdvance) moveTo(addDays(date, 1));
    else router.back();
  };

  const currentTypeIds = new Set(entries.map((e) => e.shiftTypeId));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.surface }} contentContainerStyle={{ padding: space.lg, paddingTop: space.xl, paddingBottom: insets.bottom + space.xl }}>
      {/* Cabeçalho com navegação entre dias */}
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton label="Dia anterior" onPress={() => moveTo(addDays(date, -1))} style={{ backgroundColor: t.surfaceAlt }}>
          <ChevronLeft size={20} color={t.text} />
        </IconButton>
        <Animated.View key={date} entering={FadeIn.duration(180)} style={{ flex: 1, alignItems: 'center' }}>
          <Txt v="headline" center>{formatLongDate(date)}</Txt>
          {holiday ? <Txt v="footnote" color={t.danger}>Feriado · {holiday}</Txt> : <Txt v="footnote" secondary>{entries.length === 0 ? 'Sem informação' : `${entries.length} registo${entries.length > 1 ? 's' : ''}`}</Txt>}
        </Animated.View>
        <IconButton label="Dia seguinte" onPress={() => moveTo(addDays(date, 1))} style={{ backgroundColor: t.surfaceAlt }}>
          <ChevronRight size={20} color={t.text} />
        </IconButton>
      </View>

      {/* Turnos registados */}
      {entries.length > 0 ? (
        <Animated.View layout={LinearTransition} style={{ marginTop: space.lg, backgroundColor: t.surfaceAlt, borderRadius: radius.lg }}>
          {entries.map((e, i) => {
            const st = types.get(e.shiftTypeId);
            const mins = entryNetMinutes(e);
            const times = e.periods.filter((p) => isValidHHMM(p.start)).map((p) => `${p.start}–${p.end}`).join(' · ');
            return (
              <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: t.separator }}>
                <Pressable
                  onPress={() => router.push({ pathname: '/entry', params: { id: e.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${st?.name ?? 'turno'}`}
                  style={({ pressed }) => [{ flex: 1, flexDirection: 'row', alignItems: 'center', padding: space.md }, pressed && { opacity: 0.6 }]}
                >
                  <ShiftBadge abbreviation={st?.abbreviation ?? '?'} color={st?.color ?? '#999'} />
                  <View style={{ flex: 1, marginLeft: space.md }}>
                    <Txt v="headline">{st?.name ?? 'Tipo removido'}</Txt>
                    <Txt v="footnote" secondary>
                      {times || 'Sem horário'}{mins ? ` · ${formatMinutes(mins)}` : ''}
                      {e.periods.some((p) => p.breakMinutes) ? ` (pausa ${e.periods.reduce((s, p) => s + p.breakMinutes, 0)} min)` : ''}
                    </Txt>
                    {e.notes ? <Txt v="footnote" tertiary numberOfLines={2}>{e.notes}</Txt> : null}
                  </View>
                </Pressable>
                <IconButton
                  label="Eliminar turno"
                  onPress={async () => { await actions().deleteEntry(e.id); toast('Turno eliminado', undoAction); }}
                  style={{ backgroundColor: 'transparent', marginRight: space.sm }}
                >
                  <Trash2 size={18} color={t.danger} />
                </IconButton>
              </View>
            );
          })}
        </Animated.View>
      ) : null}

      {/* Escolha rápida */}
      <Txt v="footnote" secondary style={{ marginTop: space.xl, marginBottom: space.sm }}>
        {entries.length ? 'SUBSTITUIR POR' : 'ESCOLHER TURNO'}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
        {lastUsed && !currentTypeIds.has(lastUsed.id) ? (
          <View style={{ width: '33.33%', padding: 4 }}>
            <Pressable
              onPress={() => pick(lastUsed.id)}
              accessibilityRole="button"
              accessibilityLabel={`Repetir último turno: ${lastUsed.name}`}
              style={({ pressed }) => ({ minHeight: 64, borderRadius: radius.md + 2, backgroundColor: t.accentSoft, padding: 10, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Repeat size={16} color={t.accent} />
                <Txt v="headline" color={t.accent} style={{ marginLeft: 6, fontSize: 19, fontWeight: '800' }}>{lastUsed.abbreviation}</Txt>
              </View>
              <Txt v="caption" color={t.accent}>Repetir último</Txt>
            </Pressable>
          </View>
        ) : null}
        {shiftTypes.map((st) => (
          <View key={st.id} style={{ width: '33.33%', padding: 4 }}>
            <ShiftChip type={st} active={currentTypeIds.has(st.id)} onPress={() => pick(st.id)} />
          </View>
        ))}
      </View>
      {autoAdvance ? <Txt v="caption" tertiary style={{ marginTop: space.sm }}>Depois de escolher, avança para o dia seguinte.</Txt> : null}

      {/* Ações */}
      <View style={{ marginTop: space.xl, backgroundColor: t.surfaceAlt, borderRadius: radius.lg }}>
        <ActionRow icon={<Plus size={18} color={t.accent} />} label={entries.length ? 'Adicionar outro turno neste dia' : 'Personalizar horário'}
          onPress={() => router.push({ pathname: '/entry', params: { date } })} />
        {entries.length ? (
          <>
            <ActionRow icon={<ClipboardCopy size={18} color={t.accent} />} label="Copiar para outros dias"
              onPress={() => { useUI.getState().startPaste(date); router.back(); }} />
            <ActionRow icon={<CopyPlus size={18} color={t.accent} />} label="Duplicar esta semana para a seguinte"
              onPress={async () => {
                const n = await actions().duplicateWeek(date);
                toast(n ? 'Semana duplicada' : 'Semana sem turnos', n ? undoAction : undefined);
              }} />
            <ActionRow icon={<Eraser size={18} color={t.danger} />} label="Limpar dia" destructive
              onPress={async () => { await actions().clearDays([date]); toast('Dia limpo', undoAction); }} />
          </>
        ) : null}
      </View>
    </ScrollView>
  );
}

function ActionRow({ icon, label, onPress, destructive }: { icon: React.ReactNode; label: string; onPress: () => void; destructive?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={() => { haptic(); onPress(); }} accessibilityRole="button"
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', padding: space.md, paddingVertical: 14 }, pressed && { opacity: 0.6 }]}>
      {icon}
      <Txt style={{ marginLeft: space.md }} color={destructive ? t.danger : t.text}>{label}</Txt>
    </Pressable>
  );
}
