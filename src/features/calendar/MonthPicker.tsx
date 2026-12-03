import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MONTHS_SHORT_PT } from '@/domain/dates';
import { haptic, IconButton, Txt } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { radius, space, useTheme } from '@/ui/theme';

export function MonthPicker({ visible, onClose, year, month, onPick }: {
  visible: boolean; onClose: () => void; year: number; month: number; onPick: (y: number, m: number) => void;
}) {
  const t = useTheme();
  const [y, setY] = useState(year);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) { setWasVisible(visible); if (visible) setY(year); }
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, marginBottom: space.md }}>
        <IconButton label="Ano anterior" onPress={() => setY(y - 1)} style={{ backgroundColor: t.surfaceAlt }}><ChevronLeft size={20} color={t.text} /></IconButton>
        <Txt v="title">{y}</Txt>
        <IconButton label="Ano seguinte" onPress={() => setY(y + 1)} style={{ backgroundColor: t.surfaceAlt }}><ChevronRight size={20} color={t.text} /></IconButton>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.lg }}>
        {MONTHS_SHORT_PT.map((name, i) => {
          const active = y === year && i + 1 === month;
          return (
            <View key={name} style={{ width: '25%', padding: 4 }}>
              <Pressable
                onPress={() => { haptic(); onPick(y, i + 1); onClose(); }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => ({ paddingVertical: 14, borderRadius: radius.md, alignItems: 'center', backgroundColor: active ? t.accent : pressed ? t.separator : t.surfaceAlt })}
              >
                <Txt v="headline" color={active ? '#fff' : t.text} style={{ textTransform: 'capitalize' }}>{name}</Txt>
              </Pressable>
            </View>
          );
        })}
      </View>
    </Sheet>
  );
}
