import { useEffect } from 'react';

import {
  Stack,
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from 'expo-router';

import * as SplashScreen from 'expo-splash-screen';
import { AppState, Platform, useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { CartProvider } from '@/context/CartContext';
import { supabase } from '../../utils/supabase';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();

  // Refresh tokens in the foreground and stop the timer in the background.
  useEffect(() => {
    const client = supabase;

    if (!client || Platform.OS === 'web') {
      return;
    }

    if (AppState.currentState === 'active') {
      void client.auth.startAutoRefresh();
    } else {
      void client.auth.stopAutoRefresh();
    }

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void client.auth.startAutoRefresh();
      } else {
        void client.auth.stopAutoRefresh();
      }
    });

    return () => {
      subscription.remove();
      void client.auth.stopAutoRefresh();
    };
  }, []);

  return (
    <CartProvider>
      <ThemeProvider
        value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}
      >
        <AnimatedSplashOverlay />

        <Stack>
          <Stack.Screen
            name="(tabs)"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="signup"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="verify-email"
            options={{ headerShown: false }}
          />
        </Stack>
      </ThemeProvider>
    </CartProvider>
  );
}
