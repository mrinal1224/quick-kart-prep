# Class 06 — Supabase Authentication in QuickKart

**Duration:** 120 minutes (planned)  
**Project:** QuickKart — Expo Router, React Native, TypeScript, Supabase  
**Current checkpoint:** Step 2.14 — Signup with email OTP verification

> Instructor note: Extend this same file after each live-coding step. Signup is implemented; login, protected routes and profile are upcoming.

## Class outcomes and sequence

| Time | Topic | Status |
| --- | --- | --- |
| 0–25 min | Auth concepts, dashboard, client configuration | Step 1 |
| 25–45 min | Signup screen, registration and email OTP | Step 2 (allow extra time for OTP demo) |
| 45–60 min | Login screen | Upcoming |
| 60–85 min | AuthContext and session listener | Upcoming |
| 85–100 min | Protected routes | Upcoming |
| 100–110 min | Session persistence tests | Upcoming |
| 110–120 min | Profile and logout; clear cart | Upcoming |

## Step 0 — Preflight: database connectivity

Open the existing app. Categories and products must load and the cart must work. If the error contains an HTML page titled "526: Invalid SSL certificate", Cloudflare cannot validate the origin certificate; it is not a React Native layout error. The current home screen renders the raw error message. Check the project status, project URL, and network before changing auth code. Never disable TLS verification.

```bash
curl -i "https://YOUR_PROJECT_ID.supabase.co/rest/v1/"
```

A 401 missing-key response confirms that an HTTP endpoint responded; it does not prove that database access or authentication works. A 526 points to an origin TLS problem. Do not paste private credentials into class notes. Restart Metro after changing environment variables.

## Step 1 — Mobile authentication infrastructure

### 1.1 Opening discussion (3–5 minutes)

Ask: "Our customer has added milk and bread to the cart. How will QuickKart know whose order this is? What happens when the customer closes the application?"

The current cart is global React state for the running app, not an authenticated user's database cart. We first need an identity. Authentication answers who the user is; authorization answers what they are permitted to access. Example: logging in proves identity; restricting an order to its owner requires authorization, enforced by database RLS.

| Traditional MERN | Supabase |
| --- | --- |
| User model and registration endpoint | Managed auth.users and signUp |
| Password hashing and validation | Managed Auth service |
| Login API and JWT generation | signInWithPassword |
| Refresh and sign-out endpoints | Managed session APIs |
| Authorization middleware / checks | Row Level Security for database access |

Do not confuse a publishable project key with a logged-in user identity.

### 1.2 User, session, access and refresh tokens

Draw this sequence:

```text
QuickKart -> Supabase Auth: email + password (HTTPS)
Supabase Auth: verifies credentials
Supabase Auth -> QuickKart: user + access token + refresh token
QuickKart -> local storage: persist session
QuickKart -> Data API: Authorization: Bearer <access token>
Data API -> PostgreSQL: enforce RLS using authenticated identity
```

The user object contains an identity (ID, email, metadata). A session contains the user and tokens. The access token is a short-lived JWT; the refresh token allows the client to obtain a replacement access token while the session remains valid. For illustration, an access token issued at 10:00 might expire at 11:00, depending on project settings. Supabase can rotate refresh tokens; do not treat them as permanent passwords. Never print either token.

Ask: "If a user changes their email, should we link their orders to email or user ID?" Expected: stable user ID. "Does a valid JWT automatically permit access to every table?" Expected: no, RLS must authorize the operation.

### 1.3 Dashboard walkthrough

1. Open the existing project at https://supabase.com/dashboard.
2. Under Authentication, inspect Users and the email sign-in provider/settings.
3. Ensure email/password authentication and new account registration are enabled.
4. Explain email confirmation. In a dedicated development project only, temporarily disabling confirmation can make the classroom signup demo immediate. Keep verification enabled in production; if enabled, registration may return a user without a session.
5. Inspect the built-in users table in SQL Editor (admin-only context):

```sql
SELECT id, email, created_at FROM auth.users;
```

Do not create a second credentials table or store passwords in public tables. A separate public.profiles table with RLS can be introduced later. Dashboard labels may vary; never alter shared production auth settings for a demo.

### 1.4 Install dependencies

Supabase JS is already in this repository. Use Expo's installer to align native packages with SDK 58:

```bash
npx expo install @react-native-async-storage/async-storage react-native-url-polyfill
```

This checkpoint pins AsyncStorage 2.2.0 (Expo SDK 58 bundled version) and URL polyfill 3.0.0. If pulling the committed checkpoint, run npm install or npm ci to install the already declared packages. The lockfile entries were assembled from existing package metadata; confirm with npm ci locally, and use Expo's installer if it flags any mismatch.

AsyncStorage is asynchronous, unencrypted persistent key-value storage. It can retain data across normal app restarts, unlike useState. Web localStorage is not a native React Native API. Demonstrate:

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage';

await AsyncStorage.setItem('demo_name', 'QuickKart');
console.log(await AsyncStorage.getItem('demo_name'));
await AsyncStorage.removeItem('demo_name');
```

Ask students what would survive a full process restart. Distinguish local persistence from global React context. The SDK owns session storage; do not manually save passwords or tokens. AsyncStorage is used for the classroom quickstart, not as a claim of secure encrypted storage. Production apps should evaluate a suitable secure storage adapter.

The URL polyfill supplies compatible URL APIs required by libraries in React Native. Import its /auto entry before creating the client. A polyfill fills missing or incompatible platform APIs.

### 1.5 Configure the existing Supabase client

File: [utils/supabase.ts](../utils/supabase.ts). Replace the old basic createClient call with:

```tsx
import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Keep the existing nullable client so screens can handle missing configuration.
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;
```

Explain each line:

- The side-effect import initializes the URL polyfill before Supabase uses URL APIs.
- AsyncStorage is the native persistence adapter; Platform.OS selects native vs web. The conditional spread supplies storage only on native. Web uses the SDK's default storage where available.
- autoRefreshToken enables automatic token refresh while a valid session can be refreshed.
- persistSession instructs the SDK to persist the session using its selected storage. Storage answers where; persistSession answers whether.
- detectSessionInUrl is false for the native email/password flow. OAuth, email-link and recovery redirects require a deliberate deep-link implementation later.
- Retain the existing null guard when env variables are missing, so category and product screens keep their configuration error handling.
- The same single client serves authentication and Data API requests; it automatically attaches the current access token to authenticated requests.

### 1.6 AppState and token refresh lifecycle

Draw: active (foreground) -> inactive (iOS transition) -> background -> active. While foregrounded, the client can refresh; stop its refresh timer when inactive/backgrounded. Web already has visibility handling. Keep one native listener in the root layout, not one per product screen.

File: [src/app/_layout.tsx](../src/app/_layout.tsx).

```tsx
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
        </Stack>
      </ThemeProvider>
    </CartProvider>
  );
}
```

Explain:

- useEffect with [] registers the listener when the root mounts. Capture the nullable client and guard web and missing configuration.
- Check AppState.currentState immediately, since a change event might not occur during initial mounting. Start or stop appropriately.
- addEventListener returns a subscription. Each change invokes the callback with the new state.
- void explicitly discards the returned promise for these lifecycle calls.
- Cleanup removes the listener and stops the timer when the component unmounts. This avoids duplicate subscriptions during development remounts.
- Existing CartProvider, ThemeProvider, splash overlay and stack navigation are retained. No UI or route protection yet.

### 1.7 Environment variables and security

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=YOUR_PUBLISHABLE_KEY
```

Expo public environment variables are bundled into the application. Use a publishable or legacy anon key, never a secret/service_role key. RLS is the security boundary for database rows. Do not commit .env or any credentials. The repository's .env.example contains placeholders only.

### 1.8 Test and checkpoint

```bash
npm ci
npx expo install --check
npx tsc --noEmit
npx expo lint
npx expo start --clear
```

If the project requires a dev build for a native module, rebuild it; the Expo SDK 58 documentation lists AsyncStorage as included in Expo Go.

Temporary diagnostic (inside the root effect, after the client guard):

```tsx
client.auth.getSession().then(({ data, error }) => {
  console.log('Auth error:', error?.message ?? null);
  console.log('Session exists:', Boolean(data.session));
});
```

Expected on a clean, logged-out install: Auth error: null; Session exists: false. An existing valid session may produce true. This is a session initialization check, not a test of signup, login or backend permissions. Remove the diagnostic after testing.

- [ ] Existing category and product screens load.
- [ ] Existing cart add/decrement/remove behavior works.
- [ ] Dependencies install with no lockfile mismatch.
- [ ] Typecheck and lint run locally.
- [ ] Session initializes without storage errors.
- [ ] App can move foreground/background without auth lifecycle errors.

Testing limitation: the GitHub checkpoint was statically reviewed; npm registry, device runtime, lint and typecheck were unavailable in the editing environment. Run the checks above on the instructor machine.

### 1.9 Quick recap / viva questions

| Question | Expected answer |
| --- | --- |
| Authentication vs authorization? | Identity vs allowed actions. |
| Why not use React state alone? | It is lost when the app process restarts. |
| Why do we need AsyncStorage? | Native persistent storage adapter for the SDK. |
| Is AsyncStorage encrypted? | No. Consider secure storage for production. |
| Why access and refresh tokens? | Short-lived request credentials plus session renewal. |
| Why use AppState? | Control refresh activity across mobile lifecycle. |
| Why clean up the listener? | Prevent stale or duplicate listeners. |
| Can we use service_role in Expo? | No; public client bundles are inspectable. |
| Does getSession prove login works? | No; it only checks local session initialization here. |

## Step 2 — Signup screen and registration

**Goal:** create a real user using email/password, with full name metadata and clear feedback. Do not implement login, AuthContext, route guards or profile yet. The existing Home profile icon temporarily opens signup; it is not a protected route.

### 2.1 Explain the request/response before coding

Ask: "Why don't we insert a password into a public users table?" Expected: credential handling belongs to the Auth service, which validates credentials and hashes passwords.

```text
Form -> client-side validation -> supabase.auth.signUp()
     -> Supabase Auth service -> user and optional session / error
     -> UI success message or error message
```

For a new valid email/password signup, with email confirmation enabled, the SDK normally returns a user and null session. With confirmation disabled it can return an authenticated session immediately. A user object is not proof of a new account: duplicate-account responses may be intentionally obfuscated to avoid email enumeration. Do not reveal whether an address exists based on the response. The dashboard is the instructor's administrative verification tool, not something available to the app.

### 2.2 Create the screen and its temporary navigation

Create [src/app/signup.tsx](../src/app/signup.tsx). Expo Router maps this file to /signup.

In [src/app/_layout.tsx](../src/app/_layout.tsx), add this inside the existing Stack:

```tsx
<Stack.Screen name="signup" options={{ headerShown: false }} />
```

The route is discovered automatically; this declaration configures the header. The screen supplies its own Back button. Keep the existing CartProvider, splash overlay, ThemeProvider and lifecycle effect.

In [src/app/(tabs)/index.tsx](../src/app/(tabs)/index.tsx), replace only the profile icon View:

```tsx
<Pressable
  style={styles.profileIcon}
  onPress={() => router.push('/signup')}
  accessibilityRole="button"
  accessibilityLabel="Create an account"
>
  <RNText style={styles.profileEmoji}>👤</RNText>
</Pressable>
```

router.push adds a screen to the navigation stack. Back pops it; if a direct URL has no back history, replace with /(tabs). Later we replace this temporary entry point with auth-aware navigation.

### 2.3 State and form design

Teach four controlled inputs (name, email, password, confirmPassword), loading, error and success. value and onChangeText bind input to state. secureTextEntry masks the display, not encryption. keyboardType selects a useful keyboard; it does not validate. autoCapitalize="none" avoids unwanted capitalization for credentials. KeyboardAvoidingView and ScrollView keep the form usable with the keyboard open. Editable and disabled props prevent changes/repeated submissions while the request is in flight.

### 2.4 Validation and credential handling

Trim name and email, normalize email to lowercase for this app, but do not trim or modify passwords. Check required fields, a simple email shape, minimum eight characters (our classroom UX policy, not a substitute for the server's configurable policy), and matching confirmation. The confirmation field is local only; never send it to Supabase. Client checks improve UX and reduce avoidable requests; server validation remains authoritative.

### 2.5 The Supabase call

```tsx
const { data, error: authError } = await client.auth.signUp({
  email: normalizedEmail,
  password,
  options: {
    data: { full_name: fullName },
  },
});
```

- client is the same nullable Supabase client configured in Step 1.
- signUp sends the registration request over HTTPS.
- Await pauses this async function, not the UI thread.
- Destructure data and rename the returned error to authError so it is not confused with React error state.
- options.data stores full_name in user metadata (user.user_metadata.full_name), not a separate profiles table.
- User-editable metadata is not suitable for permissions or roles. RLS and trusted claims must enforce authorization.
- SDK-reported errors are handled explicitly; catch handles unexpected exceptions. The error display avoids dumping long HTML gateway responses, as encountered in Step 0.
- finally clears the loading flag regardless of outcome. Never log passwords, access tokens, or refresh tokens.
- If a session exists, Step 1 storage can persist it; otherwise show neutral verification guidance. No deep-link callback or email template configuration is added in this checkpoint. Confirmation delivery and redirect settings must be configured separately if testing that path.
- Clear password fields on success and prevent another submission from the same screen.

### 2.6 Complete live-coding file (original Step 2 before OTP extension)

```tsx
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
        setSuccess(
          'If confirmation is required, check your email for the verification link. You can sign in after verifying your email.'
        );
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
```

### 2.7 Classroom testing

Pull the checkpoint and start Expo. No new dependency is needed for this step.

```bash
git pull origin main
npx tsc --noEmit
npx expo lint
npx expo start --clear
```

Tap the profile icon in Home. First test invalid inputs without issuing network requests. Then register with a fresh test email in the development Supabase project. Do not use personal passwords in a live demonstration.

| Test | Expected |
| --- | --- |
| Empty form | Required fields error |
| Invalid email | Email validation error |
| Password shorter than 8 | Minimum length error |
| Passwords different | Mismatch error |
| Valid new signup, confirmation off | Success; session exists |
| Valid new signup, confirmation on | Before OTP extension: verification guidance; after section 2.14: OTP screen, no session yet |
| Duplicate email | SDK response or neutral message; do not infer account existence |
| Network/service failure | Friendly error; submit re-enabled |
| Tap repeatedly while loading | Button disabled |
| Focus and type in both password fields on iOS | Masked input remains editable without a blocking AutoFill overlay |
| Back to Home | Existing product and cart navigation remains available |

In Supabase Dashboard > Authentication > Users, check the actual new test user's ID and email. Inspect full_name in user metadata; alternatively, as an admin in SQL Editor:

```sql
SELECT id, email, raw_user_meta_data ->> 'full_name' AS full_name, email_confirmed_at
FROM auth.users
ORDER BY created_at DESC
LIMIT 5;
```

Check persistence later after login and AuthContext. With confirmation off, a signup can already sign the user in; sign out or use a fresh test app session before testing another account. Do not disable confirmation on a shared production project. If categories/products fail after successful signup, check whether existing SELECT RLS policies allow the authenticated role as well as anon; do not disable RLS to make the demo work.

Runtime, actual Supabase project configuration, lint and typecheck have not been verified in the GitHub editing environment.

### 2.8 Quick viva / discussion

| Question | Expected answer |
| --- | --- |
| Why confirm password on the client? | Catch typing mistakes before submitting. |
| Does secureTextEntry encrypt the password? | No, it masks what is displayed. |
| Why is data.session sometimes null? | New account may need email confirmation. |
| Where is full_name stored? | User metadata; not a public profiles row. |
| Why finally? | Reset loading for success and failure. |
| Can user metadata authorize admin access? | No, it is user-editable. |
| Does signup protect routes? | No. AuthContext and guards come later. |

### 2.9 Troubleshooting — iOS Automatic Strong Password overlay

**Observed during the live demo:** On iPhone 16e Simulator (iOS 26.1), the password and confirm-password fields turned yellow and displayed `Automatic Strong Password cover view text`. Manual typing was blocked. This happened before submitting the form, so it is a native input/AutoFill issue rather than a Supabase authentication response.

#### Explain the cause

React Native TextInput passes credential-related hints to the operating system. The original password field used `autoComplete="new-password"`, which requests a new-password autofill suggestion. iOS can group the two secure inputs and show its strong-password overlay. The observed symptom is consistent with this mechanism; the exact OS-level cause has not been independently reproduced.

For this classroom checkpoint, remove the new-password hint and set `textContentType="none"` on both password inputs. Keep `secureTextEntry` enabled. Do not modify the signup handler, password validation, or Supabase configuration to fix a keyboard issue.

```tsx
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
```

| Property | Before | After / reason |
| --- | --- | --- |
| autoComplete | new-password on the first field | Removed to avoid explicitly requesting a generated password |
| textContentType | Unspecified | none on both fields as an iOS AutoFill workaround |
| secureTextEntry | Enabled | Still enabled to mask the displayed characters |

Do not specify conflicting textContentType and autoComplete hints. This is a targeted development workaround; password-manager support is useful in production and should be restored/tested when native input behavior permits. Masking is not encryption.

#### Test the fix

1. Stop Metro and run `npx expo start --clear`.
2. Fully close and reopen the simulator app, then navigate to signup.
3. Type a dummy password manually in both fields. Confirm that characters are masked, both fields accept input, and the unwanted yellow overlay no longer blocks typing.
4. Try mismatched passwords, then matching passwords with a fresh test email; confirm existing validation and signup still work.
5. If the overlay persists, temporarily disable AutoFill Passwords and Passkeys in the simulator's iOS Settings > General > AutoFill & Passwords (labels can vary). Restore the setting after the demo.

The complete corrected screen is included in section 2.6 above and in [signup.tsx](../src/app/signup.tsx). The workaround has not been run on the simulator by the remote editor; verify locally before declaring the issue resolved.

### 2.14 — Email OTP verification (extension to Step 2)

**Problem observed:** signup returns no session with email confirmation enabled. The original confirmation link may verify the email but redirect to an unavailable website. Check email_confirmed_at in Authentication > Users before retrying. We avoid browser redirects by changing the Confirm signup email to an OTP.

**Learning objective:** verify email ownership after email/password registration, not implement passwordless login. Supabase generates, emails, expires and verifies the code; no OTP table, random number generation or secret key in the app.

#### A. Dashboard setup (manual, required)

Keep email provider, signup and Confirm email enabled in the existing development project. Set email OTP length to 6 if configurable. Open Authentication > Email Templates > Confirm signup (labels may vary). Subject: Your QuickKart verification code. Replace the link template with this code-only HTML using the official Token variable. Previously delivered links are unchanged; resend or create a fresh registration. The file [supabase-templates/confirm-signup.html](../supabase-templates/confirm-signup.html) is a copyable template, not automatic dashboard configuration.

```html
<div style="max-width:480px;margin:auto;padding:24px;font-family:Arial,sans-serif;background:#ffffff;color:#18181b;">
  <div style="background:#FACC15;padding:20px;border-radius:12px;">
    <h1 style="margin:0;">QUICKKART</h1>
    <p>Delivery in 10 minutes</p>
  </div>
  <h2>Verify your email address</h2>
  <p>Thank you for registering with QuickKart. Enter the verification code below in your app.</p>
  <div style="background:#f4f4f5;padding:24px;text-align:center;border-radius:12px;">
    <h1 style="letter-spacing:8px;margin:0;">{{ .Token }}</h1>
  </div>
  <p>Do not share this code with anyone.</p>
  <p>If you did not create a QuickKart account, you can ignore this email.</p>
  <hr />
  <p>Team QuickKart</p>
</div>
```

For hosted Supabase built-in mail, delivery is restricted to organization team addresses and two emails per hour across the project according to current official docs. For a classroom cohort, configure custom SMTP or use local Supabase/Mailpit. Do not repeatedly resend to bypass server limits. Check your project's configured code length and expiry; the UI assumes six digits and a 60-second resend cooldown, not the code expiry. Keep production rate limits and verification enabled.

#### B. New route and modified signup flow

File-based routing maps src/app/verify-email.tsx to /verify-email. If signUp returns a session (confirmation disabled), keep the existing signed-in success screen. Otherwise replace signup with verify-email and pass the normalized email plus a sent flag. Do not pass passwords, tokens or OTPs in route parameters. The email is a local route parameter, which can appear in URLs on web; avoid logging it and use a transient auth flow context in production if URL privacy is required.

For the already registered test account, type its email into signup and tap Already registered? Verify email. This opens verification without the initial cooldown, so a pending signup can request a new email. An already confirmed account should use login (next step). A successful resend response is not proof of delivery.

**Complete updated src/app/signup.tsx:**

```tsx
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
                <Text style={styles.backText}>Already registered? Verify email</Text>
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
```

**Complete updated src/app/_layout.tsx:**

```tsx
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
```

#### C. Implement verify-email.tsx

Use useLocalSearchParams to read the route email and sent flag. Validate the email and OTP shape before sending. OTP is a string, not a number: 012345 must preserve its leading zero. A single numeric input supports typing and pasting and uses the one-time-code autofill hint.

```tsx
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
```

#### D. Explain the core operations

- verifyOtp({ email, token: otp, type: 'email' }) is the current documented JavaScript method for signup OTP. Supabase validates ownership, code expiry and reuse on the server. On success it returns an authenticated session; the Step 1 client persists it. The local format check cannot validate the secret itself.
- resend({ type: 'signup', email }) requests another pending signup confirmation. Do not call signInWithOtp here; that is a different authentication entry point.
- pending distinguishes verification from resend so the correct button shows loading. useRef acts as a synchronous request lock to prevent simultaneous requests before React rerenders; finally releases the lock.
- The 60-second countdown is a client UX cooldown, not a security control or OTP expiry. Date.now plus a deadline avoids relying only on interval ticks during backgrounding; cleanup clears the interval.
- Do not print OTP, password or tokens; never use service_role on mobile.
- A verification success replaces the form with a success message and a Continue to Home button. Route protection and global auth state are still future steps.

#### E. Test locally

Pull changes and run npx tsc --noEmit, npx expo lint, and npx expo start --clear. Save the dashboard template first.

| Case | Expected |
| --- | --- |
| Fresh signup, confirmation ON | Verify email screen |
| Old pending signup | Enter email, tap Already registered? Verify email, resend |
| Five digits | Verify disabled |
| Incorrect or expired code | SDK error shown; can retry/resend within limits |
| Valid code | Success and session returned |
| Successful resend | Clear old input, show new 60-second countdown |
| Missing email route parameter | Verify/resend disabled; back available |
| Confirmation OFF | Existing signup success with session, no OTP |
| Dashboard user | email_confirmed_at populated after valid OTP |

Use a permitted test address. If the earlier link already confirmed the account, use a fresh email or proceed to login rather than expecting a new confirmation. Check Spam and Auth logs if no mail arrives. Actual dashboard settings, mail delivery, runtime, lint and typecheck have not been tested by the remote editor.

#### F. Viva

1. Why replace ConfirmationURL with Token? To verify in-app with a code rather than a browser redirect.
2. Why pass email to verifyOtp? The code must be verified for the intended identity.
3. Why store OTP as a string? Preserve leading zeros.
4. Is a 60-second countdown the OTP expiry? No, resend UX and server expiry are different.
5. Why use type email for verify and signup for resend? Those are the documented operations for these respective methods.
6. Is a user authenticated before verification? Not for a fresh signup with confirmation enabled and no session.

## Next step — Login screen (not implemented yet)

Implement signInWithPassword, form validation, login feedback and a link between the two screens. Extend this same teaching script.

## References

- [Supabase React Native Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Expo SDK 58 AsyncStorage](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/)
- [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/)
- [React Native AppState](https://reactnative.dev/docs/appstate)

- [Supabase signUp reference](https://supabase.com/docs/reference/javascript/auth-signup)
- [React Native KeyboardAvoidingView](https://reactnative.dev/docs/keyboardavoidingview)

- [React Native TextInput — textContentType and autoComplete](https://reactnative.dev/docs/textinput)

- [Supabase Auth email templates](https://supabase.com/docs/guides/auth/auth-email-templates)
- [Supabase verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp)
- [Supabase resend](https://supabase.com/docs/reference/javascript/auth-resend)
- [Supabase Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits)
- [Expo Router URL parameters](https://docs.expo.dev/router/reference/url-parameters/)
