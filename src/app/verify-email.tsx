import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../utils/supabase';
import { getAuthRedirectUrl } from '../../utils/auth-redirect';

const RESEND_DELAY = 60;

export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const email = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const [deadline, setDeadline] = useState(() => params.sent === '1' ? Date.now() + RESEND_DELAY * 1000 : 0);
  const [secondsLeft, setSecondsLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);

  useEffect(() => {
    const update = () => setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    if (deadline <= Date.now()) return;
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  async function handleResend() {
    if (!validEmail || inFlight.current || Date.now() < deadline) return;
    const client = supabase;
    if (!client) {
      setError('Supabase is not configured.');
      return;
    }
    inFlight.current = true;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const { error: authError } = await client.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      });
      if (authError) {
        setError(authError.message);
        return;
      }
      setDeadline(Date.now() + RESEND_DELAY * 1000);
      setSecondsLeft(RESEND_DELAY);
      setMessage('If a pending signup exists, check your inbox for a new confirmation link.');
    } catch {
      setError('Unable to resend. Please try again.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}><Text style={styles.brand}>QUICKKART</Text></View>
        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.body}>Open the confirmation link sent to:</Text>
        <Text style={styles.email}>{email || 'No email provided'}</Text>
        <Text style={styles.body}>After confirming, return to QuickKart. If the app does not open automatically, sign in with your email and password.</Text>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
        {!!message && <Text accessibilityRole="alert" style={styles.success}>{message}</Text>}
        <Pressable accessibilityRole="button" disabled={loading} style={styles.button} onPress={() => router.replace({ pathname: '/login', params: { email } })}>
          <Text style={styles.buttonText}>Continue to sign in</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={!validEmail || loading || secondsLeft > 0} onPress={handleResend}
          style={[styles.link, (!validEmail || loading || secondsLeft > 0) && styles.disabled]}>
          {loading ? <ActivityIndicator /> : <Text style={styles.linkText}>{secondsLeft > 0 ? 'Resend link in ' + secondsLeft + 's' : 'Resend confirmation link'}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" disabled={loading} style={styles.link} onPress={() => router.replace('/signup')}>
          <Text style={styles.linkText}>Back to signup</Text>
        </Pressable>
        {__DEV__ && <Text selectable style={styles.debug}>Development redirect URL: {getAuthRedirectUrl()}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24, gap: 16 },
  banner: { backgroundColor: '#FACC15', padding: 20, borderRadius: 16 },
  brand: { fontSize: 24, fontWeight: '800', color: '#18181B' },
  title: { fontSize: 28, fontWeight: '700', color: '#18181B' },
  body: { fontSize: 15, color: '#52525B', lineHeight: 23 },
  email: { fontWeight: '700', fontSize: 16, color: '#18181B' },
  button: { backgroundColor: '#FACC15', borderRadius: 12, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#18181B', fontWeight: '700', fontSize: 16 },
  link: { alignItems: 'center', padding: 12 },
  linkText: { color: '#18181B', fontWeight: '600' },
  disabled: { opacity: 0.45 },
  error: { color: '#B91C1C' },
  success: { color: '#166534' },
  debug: { color: '#71717A', fontSize: 12 },
});
