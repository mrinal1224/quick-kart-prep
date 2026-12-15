import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../utils/supabase';
import { getAuthRedirectUrl } from '../../utils/auth-redirect';

export default function LoginScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === 'string' ? params.email : '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const normalizedEmail = email.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);

  async function handleLogin() {
    if (inFlight.current) return;
    setError('');
    setUnconfirmed(false);
    if (!validEmail || !password) {
      setError('Enter a valid email and password.');
      return;
    }
    const client = supabase;
    if (!client) { setError('Supabase is not configured.'); return; }
    inFlight.current = true;
    setLoading(true);
    try {
      const { data, error: authError } = await client.auth.signInWithPassword({ email: normalizedEmail, password });
      if (authError) {
        setUnconfirmed(authError.code === 'email_not_confirmed');
        setError(authError.message);
        return;
      }
      if (!data.session) { setError('No session returned. Try again.'); return; }
      setPassword('');
      router.replace('/(tabs)');
    } catch {
      setError('Unable to sign in. Please try again.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.banner}><Text style={styles.brand}>QUICKKART</Text><Text>Delivery in 10 minutes</Text></View>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.label}>Email</Text>
          <TextInput accessibilityLabel="Email" style={styles.input} placeholder="you@example.com" placeholderTextColor="#71717A" value={email}
            onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" editable={!loading} />
          <Text style={styles.label}>Password</Text>
          <TextInput accessibilityLabel="Password" style={styles.input} placeholder="Password" placeholderTextColor="#71717A" value={password}
            onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!loading} />
          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          <Pressable accessibilityRole="button" disabled={loading} style={[styles.button, loading && styles.disabled]} onPress={handleLogin}>
            {loading ? <ActivityIndicator color="#18181B" /> : <Text style={styles.buttonText}>Sign in</Text>}
          </Pressable>
          {unconfirmed && validEmail && <Pressable disabled={loading} style={styles.link} onPress={() => router.replace({ pathname: '/verify-email', params: { email: normalizedEmail } })}>
            <Text style={styles.linkText}>Check or resend confirmation email</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" disabled={loading} style={styles.link} onPress={() => router.replace('/signup')}>
            <Text style={styles.linkText}>New to QuickKart? Create account</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={loading} style={styles.link} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.linkText}>Continue browsing</Text>
          </Pressable>
          {__DEV__ && <Text selectable style={styles.debug}>Development redirect URL: {getAuthRedirectUrl()}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' }, flex: { flex: 1 },
  content: { padding: 24, gap: 10, flexGrow: 1 },
  banner: { backgroundColor: '#FACC15', padding: 20, borderRadius: 16, marginBottom: 12 },
  brand: { fontSize: 24, fontWeight: '800', color: '#18181B' },
  title: { fontSize: 28, fontWeight: '700', color: '#18181B' },
  label: { fontSize: 15, fontWeight: '600', color: '#18181B', marginTop: 8 },
  input: { backgroundColor: '#F9FAFB', color: '#18181B', borderWidth: 1, borderColor: '#D4D4D8', borderRadius: 12, padding: 14, fontSize: 16 },
  button: { backgroundColor: '#FACC15', borderRadius: 12, minHeight: 52, justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#18181B' },
  link: { alignItems: 'center', padding: 12 },
  linkText: { fontWeight: '600', color: '#18181B' },
  disabled: { opacity: 0.5 }, error: { color: '#B91C1C' }, debug: { fontSize: 12, color: '#71717A' },
});
