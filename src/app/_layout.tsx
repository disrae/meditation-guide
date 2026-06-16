import '@/global.css';

import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { OfflineOverlay } from '@/components/offline-overlay';
import { Palette } from '@/constants/theme';
import { useNetwork } from '@/hooks/useNetwork';

const AppTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Palette.ink,
    card: Palette.ink,
    text: Palette.stone,
    border: Palette.inkElevated,
    primary: Palette.accent,
  },
};

export default function RootLayout() {
  const { isOffline } = useNetwork();

  return (
    <ThemeProvider value={AppTheme}>
      <View style={{ flex: 1, backgroundColor: Palette.ink }}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
        </Stack>
        <OfflineOverlay visible={isOffline} />
      </View>
    </ThemeProvider>
  );
}