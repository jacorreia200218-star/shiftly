import { Tabs } from 'expo-router/js-tabs';
import { CalendarDays, ChartColumn, Settings, Wallet } from 'lucide-react-native';
import React from 'react';

import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.textTertiary,
        tabBarStyle: { backgroundColor: t.bg, borderTopWidth: 0, elevation: 0 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500', letterSpacing: 0.2 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Calendário', tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={22} strokeWidth={1.6} /> }} />
      <Tabs.Screen name="stats" options={{ title: 'Estatísticas', tabBarIcon: ({ color, size }) => <ChartColumn color={color} size={22} strokeWidth={1.6} /> }} />
      <Tabs.Screen name="earnings" options={{ title: 'Pagamentos', tabBarIcon: ({ color, size }) => <Wallet color={color} size={22} strokeWidth={1.6} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Definições', tabBarIcon: ({ color, size }) => <Settings color={color} size={22} strokeWidth={1.6} /> }} />
    </Tabs>
  );
}
