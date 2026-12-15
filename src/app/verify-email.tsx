import { useEffect, useRef, useState } from 'react';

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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../utils/supabase';

const OTP_LENGTH = 6;
const RESEND_DELAY = 60;

function getAuthError(message: string) {
  return /<[^>]+>/.test(message) || message.length > 250
    ? 'Authentication service is temporarily unavailable. Try again.'
    : message;
}

export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const email = typeof params.email === 'string' ? params.email.trim() : '';
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const [otp, setOtp] = useState('');
  const [pending, setPending] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [verified, setVerified] = useState(false);
  const [deadline, setDeadline] = useState(() =>
    params.sent === '1' ? Date.now() + RESEND_DELAY * 1000 : 0
  );
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  );
  const inFlight = useRef(false);

  // Use a deadline so the countdown catches up after backgrounding.
  useEffect(() => {
    const update = () =>
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    update();
    if (deadline <= Date.now()) return;
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const handleVerify = async () => {
    if (inFlight.current || verified) return;
    setError('');
    setMessage('');

    if (!validEmail) {
      setError('Missing or invalid email. Return to signup.');
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the six-digit verification code.');
      return;
    }

    const client = supabase;
    if (!client) {
      setError('Supabase is not configured. Check your .env file.');
      return;
    }

    Keyboard.dismiss();
    inFlight.current = true;
    setPending('verify');

    try {
      const { data, error: authError } = await client.auth.verifyOtp({
        email,
        token: otp,
        type: 'email',
      });

      if (authError) {
        setError(getAuthError(authError.message));
        return;
      }
      if (!data.session) {
        setError('No session was returned. Please sign in after verification.');
        return;
      }

      setOtp('');
      setVerified(true);
      setMessage('Email verified! You are signed in.');
    } catch {
      setError('Unable to verify the code. Please try again.');
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  const handleResend = async () => {
    if (inFlight.current || verified || Date.now() < deadline) return;
    setError('');
    setMessage('');

    if (!validEmail) {
      setError('Missing or invalid email. Return to signup.');
      return;
    }

    const client = supabase;
    if (!client) {
      setError('Supabase is not configured. Check your .env file.');
      return;
    }

    inFlight.current = true;
    setPending('resend');

    try {
      const { error: authError } = await client.auth.resend({
        type: 'signup',
        email,
      });

      if (authError) {
        setError(getAuthError(authError.message));
        return;
      }

      setOtp('');
      setDeadline(Date.now() + RESEND_DELAY * 1000);
      setSecondsLeft(RESEND_DELAY);
      setMessage('If a pending signup exists, check your inbox for a new code.');
    } catch {
      setError('Unable to resend the code. Please try again.');
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            accessibilityRole="button"
            disabled={pending !== null}
            onPress={() => router.replace(verified ? '/(tabs)' : '/signup')}
            style={styles.back}
          >
            <Text style={styles.link}>{verified ? 'Home' : 'Back to signup'}</Text>
          </Pressable>

          <View style={styles.banner}>
            <Text style={styles.brand}>QUICKKART</Text>
            <Text style={styles.subtitle}>Delivery in 10 minutes</Text>
          </View>

          <Text style={styles.title}>Verify your email</Text>
          {!verified && (
            <>
              <Text style={styles.subtitle}>
                Enter the {OTP_LENGTH}-digit code sent to:
              </Text>
              <Text style={styles.email}>{email || 'No email provided'}</Text>

              <TextInput
                accessibilityLabel="Verification code"
                style={styles.otpInput}
                placeholder="000000"
                placeholderTextColor="#A1A1AA"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={OTP_LENGTH}
                value={otp}
                onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
                editable={validEmail && pending === null}
              />
            </>
          )}

          {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
          {!!message && <Text accessibilityRole="alert" style={styles.success}>{message}</Text>}

          {verified ? (
            <Pressable accessibilityRole="button" style={styles.button} onPress={() => router.replace('/(tabs)')}>
              <Text style={styles.buttonText}>Continue to Home</Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                disabled={!validEmail || pending !== null || otp.length !== OTP_LENGTH}
                style={[styles.button, (!validEmail || pending !== null || otp.length !== OTP_LENGTH) && styles.disabled]}
                onPress={handleVerify}
              >
                {pending === 'verify' ? <ActivityIndicator color="#18181B" /> : <Text style={styles.buttonText}>Verify OTP</Text>}
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={!validEmail || pending !== null || secondsLeft > 0}
                style={[styles.resend, (!validEmail || pending !== null || secondsLeft > 0) && styles.disabled]}
                onPress={handleResend}
              >
                <Text style={styles.link}>
                  {pending === 'resend' ? 'Sending...' : secondsLeft > 0 ? 'Resend code in ' + secondsLeft + 's' : 'Resend code'}
                </Text>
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
  back: { alignSelf: 'flex-start', paddingVertical: 12 },
  banner: { backgroundColor: '#FACC15', borderRadius: 16, padding: 20, marginVertical: 16 },
  brand: { color: '#18181B', fontSize: 24, fontWeight: '800' },
  title: { color: '#18181B', fontSize: 28, fontWeight: '700', marginBottom: 12 },
  subtitle: { color: '#52525B', fontSize: 15, lineHeight: 22 },
  email: { color: '#18181B', fontWeight: '700', fontSize: 16, marginTop: 6 },
  otpInput: { color: '#18181B', backgroundColor: '#F9FAFB', borderColor: '#D4D4D8', borderWidth: 1, borderRadius: 12, marginTop: 24, padding: 16, fontSize: 28, textAlign: 'center', letterSpacing: 8 },
  error: { color: '#B91C1C', marginTop: 16, lineHeight: 21 },
  success: { color: '#166534', backgroundColor: '#F0FDF4', padding: 16, borderRadius: 12, lineHeight: 22, marginTop: 16 },
  button: { minHeight: 52, borderRadius: 12, backgroundColor: '#FACC15', justifyContent: 'center', alignItems: 'center', marginTop: 24 },
  buttonText: { color: '#18181B', fontSize: 16, fontWeight: '700' },
  resend: { alignItems: 'center', padding: 16 },
  link: { color: '#18181B', fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.5 },
});
