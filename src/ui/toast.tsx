import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Txt } from './components';
import { radius, space } from './theme';

interface ToastState {
  id: number;
  message: string | null;
  actionLabel?: string;
  onAction?: () => void;
  bottomOffset: number;
  show(message: string, action?: { label: string; onPress: () => void }): void;
  hide(): void;
}

export const useToast = create<ToastState>((set) => ({
  id: 0,
  message: null,
  bottomOffset: 90,
  show: (message, action) => set((s) => ({ id: s.id + 1, message, actionLabel: action?.label, onAction: action?.onPress })),
  hide: () => set({ message: null, onAction: undefined, actionLabel: undefined }),
}));

export const toast = (message: string, action?: { label: string; onPress: () => void }) => useToast.getState().show(message, action);

export function ToastHost() {
  const { id, message, actionLabel, onAction, hide, bottomOffset } = useToast();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, 4000);
    return () => clearTimeout(timer);
  }, [id, message, hide]);
  if (!message) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + bottomOffset, alignItems: 'center' }}>
      <Animated.View
        key={id}
        entering={FadeInDown.duration(220)}
        exiting={FadeOutDown.duration(180)}
        accessibilityLiveRegion="polite"
        style={{
          flexDirection: 'row', alignItems: 'center', backgroundColor: '#2C2C2E', borderRadius: radius.lg,
          paddingLeft: space.lg, paddingRight: actionLabel ? space.xs : space.lg, paddingVertical: 6, minHeight: 46, maxWidth: '92%',
          shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4,
        }}
      >
        <Txt v="callout" color="#FFFFFF" style={{ flexShrink: 1 }}>{message}</Txt>
        {actionLabel ? (
          <Pressable
            onPress={() => { onAction?.(); hide(); }}
            accessibilityRole="button"
            style={{ paddingHorizontal: space.md, paddingVertical: 8, marginLeft: space.sm }}
          >
            <Txt v="headline" color="#A5A3FF">{actionLabel}</Txt>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}
