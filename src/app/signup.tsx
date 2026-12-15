import { useState } from 'react';

import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '../../utils/supabase';
import { getAuthRedirectUrl } from '../../utils/auth-redirect';

export default function SignupScreen() {
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const goHome = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  // Resume a pending signup without entering the password again.
  const openVerification = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter your email address to continue verification.');
      return;
    }

    router.replace({
      pathname: '/verify-email',
      params: { email: normalizedEmail },
    });
  };

  const handleSignup = async () => {
    if (loading || success) return;

    setError('');

    const fullName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // Validate before calling the authentication service.
    if (!fullName || !normalizedEmail || !password || !confirmPassword) {
      setError('Please fill in all fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const client = supabase;

    if (!client) {
      setError('Supabase is not configured. Check your .env file.');
      return;
    }

    Keyboard.dismiss();
    setLoading(true);

    try {
      const { data, error: authError } = await client.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl(),
          data: {
            full_name: fullName,
          },
        },
      });

      if (authError) {
        // Do not render an entire HTML gateway error in the UI.
        const message = authError.message;
        setError(
          /<[^>]+>/.test(message) || message.length > 250
            ? 'Authentication service is temporarily unavailable. Please try again.'
            : message
        );
        return;
      }

      setPassword('');
      setConfirmPassword('');

      if (data.session) {
        setSuccess('Account created! You are signed in.');
      } else {
        router.replace({
          pathname: '/verify-email',
          params: { email: normalizedEmail, sent: '1' },
        });
      }
    } catch {
      setError('Unable to reach the authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={goHome}
            style={styles.backButton}
          >
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <View style={styles.banner}>
            <Text style={styles.brand}>QUICKKART</Text>
            <Text style={styles.tagline}>Delivery in 10 minutes</Text>
          </View>

          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Start shopping with QuickKart.</Text>

          {!success && (
            <>
              <Text style={styles.label}>Full name</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Full name"
                placeholder="Enter your name"
                placeholderTextColor="#71717A"
                autoCapitalize="words"
                autoComplete="name"
                value={name}
                onChangeText={setName}
                editable={!loading}
              />

              <Text style={styles.label}>Email address</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Email address"
                placeholder="you@example.com"
                placeholderTextColor="#71717A"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                editable={!loading}
              />

              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Password"
                placeholder="At least 8 characters"
                placeholderTextColor="#71717A"
                secureTextEntry={true}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="none"
                value={password}
                onChangeText={setPassword}
                editable={!loading}
              />

              <Text style={styles.label}>Confirm password</Text>
              <TextInput
                style={styles.input}
                accessibilityLabel="Confirm password"
                placeholder="Re-enter your password"
                placeholderTextColor="#71717A"
                secureTextEntry={true}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="none"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                editable={!loading}
              />

              {!!error && (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              )}

              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: loading, busy: loading }}
                style={[styles.button, loading && styles.disabled]}
                onPress={handleSignup}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#18181B" />
                ) : (
                  <Text style={styles.buttonText}>Create account</Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={loading}
                style={{ alignItems: 'center', padding: 16 }}
                onPress={openVerification}
              >
                <Text style={styles.backText}>Already registered? Check your email</Text>
              </Pressable>
              <Pressable disabled={loading} style={{ alignItems: 'center', padding: 12 }} onPress={() => router.replace('/login')}>
                <Text style={styles.backText}>Already verified? Sign in</Text>
              </Pressable>
            </>
          )}

          {!!success && (
            <>
              <Text accessibilityRole="alert" style={styles.success}>
                {success}
              </Text>
              <Pressable
                accessibilityRole="button"
                style={styles.button}
                onPress={goHome}
              >
                <Text style={styles.buttonText}>Back to Home</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: 24, paddingBottom: 40 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 12 },
  backText: { color: '#18181B', fontSize: 15, fontWeight: '600' },
  banner: { backgroundColor: '#FACC15', borderRadius: 16, padding: 20, marginVertical: 16 },
  brand: { color: '#18181B', fontSize: 24, fontWeight: '800' },
  tagline: { color: '#18181B', fontSize: 14, marginTop: 4 },
  title: { color: '#18181B', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#52525B', fontSize: 15, marginTop: 6, marginBottom: 18 },
  label: { color: '#18181B', fontSize: 14, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: { color: '#18181B', backgroundColor: '#F9FAFB', borderColor: '#D4D4D8', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  error: { color: '#B91C1C', marginTop: 16, lineHeight: 21 },
  success: { color: '#166534', backgroundColor: '#F0FDF4', padding: 16, borderRadius: 12, lineHeight: 22, marginTop: 12 },
  button: { minHeight: 52, borderRadius: 12, backgroundColor: '#FACC15', justifyContent: 'center', alignItems: 'center', marginTop: 24 },
  buttonText: { color: '#18181B', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.6 },
});
