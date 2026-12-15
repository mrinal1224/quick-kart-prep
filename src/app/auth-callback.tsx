import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../utils/supabase';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const { code, error, error_code } = useLocalSearchParams<{ code?: string; error?: string; error_code?: string }>();
  const handled = useRef<string | null>(null);
  const [message, setMessage] = useState('Checking your confirmation link...');
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (error || error_code || typeof code !== 'string' || !code) {
      setMessage('Could not complete automatic sign-in. If you confirmed your email, sign in manually. Otherwise request a fresh link.');
      setLoading(false);
      return;
    }
    const client = supabase;
    if (!client) {
      setMessage('Supabase is not configured.');
      setLoading(false);
      return;
    }
    if (handled.current === code) return;
    handled.current = code;
    setLoading(true);
    setSignedIn(false);
    async function exchange() {
      try {
        const { data, error: authError } = await client!.auth.exchangeCodeForSession(code as string);
        if (authError || !data.session) {
          setMessage('Automatic sign-in failed. Return to login and use your email and password.');
          return;
        }
        setSignedIn(true);
        setMessage('Email verified. You are signed in!');
      } catch {
        setMessage('Unable to finish automatic sign-in. Try signing in manually.');
      } finally {
        setLoading(false);
      }
    }
    void exchange();
  }, [code, error, error_code]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>QuickKart email confirmation</Text>
        {loading && <ActivityIndicator />}
        <Text accessibilityRole="alert" style={styles.message}>{message}</Text>
        {!loading && <Pressable accessibilityRole="button" style={styles.button} onPress={() => router.replace(signedIn ? '/(tabs)' : '/login')}>
          <Text style={styles.buttonText}>{signedIn ? 'Continue to home' : 'Continue to sign in'}</Text>
        </Pressable>}
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24, gap: 18 },
  title: { fontSize: 26, color: '#18181B', fontWeight: '700' },
  message: { color: '#52525B', fontSize: 16, lineHeight: 24 },
  button: { backgroundColor: '#FACC15', borderRadius: 12, padding: 16, alignItems: 'center' },
  buttonText: { color: '#18181B', fontWeight: '700' },
});
