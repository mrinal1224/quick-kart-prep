# Class 06 — Supabase Authentication in QuickKart

**Duration:** 120 minutes (planned)  
**Project:** QuickKart — Expo Router, React Native, TypeScript, Supabase  
**Current checkpoint:** Step 1 — Mobile authentication infrastructure

> Instructor note: Extend this same file after each live-coding step. Do not teach signup, login, protected routes or profile as already implemented.

## Class outcomes and sequence

| Time | Topic | Status |
| --- | --- | --- |
| 0–25 min | Auth concepts, dashboard, client configuration | Step 1 |
| 25–45 min | Signup screen and registration | Upcoming |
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

## Next step — Signup screen (not implemented yet)

Build email/password registration with name metadata, validation, loading state, error handling and conditional email confirmation. Then extend this teaching script in the same file. Do not add protected routes until auth state is available.

## References

- [Supabase React Native Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/react-native)
- [Expo SDK 58 AsyncStorage](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/)
- [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/)
- [React Native AppState](https://reactnative.dev/docs/appstate)
