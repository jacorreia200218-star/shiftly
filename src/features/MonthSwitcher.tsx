import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { formatMonthYear, shiftMonth } from '@/domain/dates';
import { useUI } from '@/state/ui';
import { IconButton, Txt } from '@/ui/components';
import { space, useTheme } from '@/ui/theme';

/** Seletor compacto de mês, partilhado entre separadores. */
export function MonthSwitcher() {
  const t = useTheme();
  const { month: { y, m }, setMonth } = useUI();
  const go = (d: number) => { const n = shiftMonth(y, m, d); setMonth(n.y, n.m); };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
      <IconButton label="Mês anterior" onPress={() => go(-1)} size={36}><ChevronLeft size={20} strokeWidth={1.75} color={t.text} /></IconButton>
      <Txt v="headline">{formatMonthYear(y, m)}</Txt>
      <IconButton label="Mês seguinte" onPress={() => go(1)} size={36}><ChevronRight size={20} strokeWidth={1.75} color={t.text} /></IconButton>
    </View>
  );
}
