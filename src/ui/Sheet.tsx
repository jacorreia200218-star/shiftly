import React, { type ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic, Txt } from './components';
import { radius, space, useTheme } from './theme';

/** Folha inferior simples (menus e seletores). */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' }} onPress={onClose} accessibilityLabel="Fechar" />
      <View style={{ backgroundColor: t.surface, borderTopLeftRadius: radius.xl + 4, borderTopRightRadius: radius.xl + 4, paddingBottom: insets.bottom + space.lg, paddingTop: space.sm }}>
        <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: t.separator, marginBottom: space.md }} />
        {title ? <Txt v="headline" center style={{ marginBottom: space.md }}>{title}</Txt> : null}
        {children}
      </View>
    </Modal>
  );
}

export function SheetAction({ icon, label, detail, onPress, destructive }: { icon?: ReactNode; label: string; detail?: string; onPress: () => void; destructive?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => { haptic(); onPress(); }}
      accessibilityRole="button"
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingVertical: 14 }, pressed && { backgroundColor: t.surfaceAlt }]}
    >
      {icon ? <View style={{ width: 32 }}>{icon}</View> : null}
      <View style={{ flex: 1 }}>
        <Txt color={destructive ? t.danger : t.text}>{label}</Txt>
        {detail ? <Txt v="footnote" secondary style={{ marginTop: 2 }}>{detail}</Txt> : null}
      </View>
    </Pressable>
  );
}
