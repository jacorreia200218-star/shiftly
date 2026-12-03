import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { configureNotifications, syncNotifications } from '@/services/notifications';
import { appStore, useApp } from '@/state';
import { ToastHost } from '@/ui/toast';
import { useTheme } from '@/ui/theme';

export default function RootLayout() {
  const ready = useApp((s) => s.ready);
  useEffect(() => { appStore.getState().init(); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {ready ? <App /> : <Splash />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Splash() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F2F7' }}>
      <ActivityIndicator />
    </View>
  );
}

function App() {
  const t = useTheme();
  const onboardingDone = useApp((s) => s.settings.onboardingDone);
  const segments = useSegments();

  useEffect(() => {
    if (!onboardingDone && segments[0] !== 'onboarding') router.replace('/onboarding');
  }, [onboardingDone, segments]);

  // Notificações locais: reagendar sempre que os dados mudam.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = appStore.subscribe((s, prev) => {
      if (s.entries === prev.entries && s.settings === prev.settings && s.shiftTypes === prev.shiftTypes) return;
      clearTimeout(timer);
      timer = setTimeout(() => syncNotifications(appStore.getState()).catch(() => {}), 1500);
    });
    configureNotifications();
    syncNotifications(appStore.getState()).catch(() => {});
    return () => { unsub(); clearTimeout(timer); };
  }, []);

  const navTheme = t.dark
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: t.bg, card: t.surface, primary: t.accent } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: t.bg, card: t.bg, primary: t.accent } };

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false, headerTintColor: t.accent, headerTitleStyle: { color: t.text }, headerStyle: { backgroundColor: t.bg }, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: '' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen
          name="day/[date]"
          options={{
            presentation: 'formSheet', headerShown: false,
            sheetAllowedDetents: [0.62, 1], sheetGrabberVisible: true, sheetCornerRadius: 24,
            contentStyle: { backgroundColor: t.surface },
          }}
        />
        <Stack.Screen name="entry" options={{ presentation: 'modal', title: 'Turno', headerStyle: { backgroundColor: t.surface }, contentStyle: { backgroundColor: t.surface } }} />
        <Stack.Screen name="settings/profile" options={{ title: 'Perfil' }} />
        <Stack.Screen name="settings/shift-types" options={{ title: 'Tipos de turno' }} />
        <Stack.Screen name="settings/shift-type/[id]" options={{ title: 'Tipo de turno' }} />
        <Stack.Screen name="settings/shift-combo" options={{ title: 'Turno combinado' }} />
        <Stack.Screen name="settings/salary" options={{ title: 'Remuneração' }} />
        <Stack.Screen name="settings/supplements" options={{ title: 'Suplementos e horas extra' }} />
        <Stack.Screen name="settings/supplement/[id]" options={{ title: 'Suplemento' }} />
        <Stack.Screen name="settings/meal" options={{ title: 'Subsídio de alimentação' }} />
        <Stack.Screen name="settings/adjustments" options={{ title: 'Abonos e descontos' }} />
        <Stack.Screen name="settings/contract" options={{ title: 'Contrato' }} />
        <Stack.Screen name="settings/holidays" options={{ title: 'Feriados' }} />
        <Stack.Screen name="settings/alerts" options={{ title: 'Alertas' }} />
        <Stack.Screen name="settings/notifications" options={{ title: 'Notificações' }} />
        <Stack.Screen name="settings/data" options={{ title: 'Backup e exportação' }} />
        <Stack.Screen name="settings/appearance" options={{ title: 'Aparência' }} />
      </Stack>
      <ToastHost />
    </ThemeProvider>
  );
}
