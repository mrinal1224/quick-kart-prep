# Class 7 — Email verification and login (15 December 2026)

## Step 2: OTP verification (historical — superseded by Step 3)
Checkpoint: the class repository already has the signup form and persistent Supabase client. The prep repo now resumes the OTP implementation from the saved Class 6 preparation branch. The Gmail SMTP failure was diagnosed as SMTP 535 BadCredentials; the instructor disabled custom SMTP and confirmed an OTP arrived using the default service. No dashboard changes are made by this commit.

### 2.1 Explain the flow
Signup creates a pending user when email confirmation is required. A null session means the fresh user is not authenticated yet. Supabase generates and delivers the OTP. The app collects the code; the server validates it and issues a session. We do not generate the OTP in React Native.

### 2.2 Update signup.tsx
Restore openVerification to allow a pending user to resume without entering a password again. After signUp returns without a session, replace the route with /verify-email and pass email plus sent: '1'. The sent flag starts the local resend timer. When a session already exists, retain the existing success UI. Do not log the signup response, which may contain tokens. Never pass the password or OTP in route params.

### 2.3 Build verify-email.tsx
useLocalSearchParams reads the email; validate it before making requests. OTP is a string to preserve leading zeroes. This implementation assumes a six-digit code; check the project's configured OTP length before using it. TextInput uses number-pad and one-time-code autofill. Keep verification and resend states separate and use a ref to block overlapping operations.

### 2.4 Verify and resend
```ts
const { data, error } = await client.auth.verifyOtp({
  email,
  token: otp,
  type: 'email',
});
```
Use email for verification, not the resend operation's signup type. Verify success requires a session; the existing Supabase client handles persistence. Show success and let the user continue to home. Global auth state and protected checkout come later.

```ts
const { error } = await client.auth.resend({ type: 'signup', email });
```
A 60-second local cooldown prevents accidental repeated requests, but it is not the OTP expiry or a substitute for server rate limits. Compute time remaining from a deadline to handle backgrounding; clean up the interval. With default SMTP, authorized team addresses and the project-wide email quota still apply; use the OTP already received rather than requesting another unnecessarily.

### 2.5 Full source code
- [signup.tsx](../src/app/signup.tsx)
- [verify-email.tsx](../src/app/verify-email.tsx)
- [Supabase client](../utils/supabase.ts)
- [Earlier detailed teaching script and full code](class-06.md)

### 2.6 Live test
1. Pull main and run npx tsc --noEmit and npx expo lint, then npx expo start --clear.
2. To use an already delivered code, enter its email on signup and tap Already registered? Verify email. Do not submit a duplicate signup.
3. Verify stays disabled until six digits are entered. An invalid/expired code should show an error.
4. Enter a valid code; expect a signed-in message and Continue to Home.
5. Check Authentication > Users for a confirmed email, and Auth logs for the verify request.
6. Test resend only if necessary and within server quota. The countdown is a UI aid.
7. Missing email must disable verification and resend. If confirmation is disabled and signup returns a session, skip OTP.

Remote editor has checked the source and API documentation; native runtime, lint and TypeScript checks have not been executed. Do not claim end-to-end verification until the device test passes.

### Quick viva
- Why can signup return a user but no session?
- Why use a string for an OTP?
- What does verifyOtp validate on the server?
- Why is resend cooldown different from OTP expiry?
- Why should passwords and session tokens never be logged or passed via routing params?

Next: login using signInWithPassword, then AuthContext, profile/logout and checkout authorization.

References: [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp), [resend](https://supabase.com/docs/reference/javascript/auth-resend), [rate limits](https://supabase.com/docs/guides/auth/rate-limits), [Expo URL params](https://docs.expo.dev/router/reference/url-parameters/).

## Step 3 — Switch to confirmation links (active implementation)

The OTP lesson above is historical. The original code is saved in commit a8f223153bb81b520ebf15579909a5b5a3aa6700. Custom Gmail SMTP repeatedly failed with 535, while the default sender delivered a confirmation link. Keep email confirmation enabled; disable custom SMTP and use the default Confirm Signup template (ConfirmationURL, not Token). The remote editor has not changed dashboard settings.

### Dashboard and redirect URL
1. Open Authentication > Emails > SMTP and disable custom SMTP. Confirm email must stay enabled. Default SMTP is limited to authorized team recipients and a small project-wide rate limit.
2. Start Expo and open the login screen. Copy the exact Development redirect URL printed at the bottom (no code or token). Add it under Authentication > URL Configuration > Redirect URLs BEFORE signing up. Example only: exp://192.168.1.20:8081/--/auth-callback. Recheck when the development server address changes. For an installed native build, add quickkart://auth-callback if that is the generated URL. Use exact URLs; avoid wildcard exp:// allowlists on shared or production projects.
3. The existing app.json declares quickkart. Expo Go uses the development server URL instead. A development build is needed for stable custom-scheme support; some email clients may block custom schemes. Browser confirmation followed by manual sign-in is the fallback.
4. Old links created without the redirect or with the former implicit flow are not a valid PKCE callback test. Use a new permitted signup or a confirmation resend if needed, within quota.

### Code and teaching flow
- utils/auth-redirect.ts: Linking.createURL creates the environment-specific callback address.
- utils/supabase.ts: flowType pkce, persistent storage and detectSessionInUrl false. The SDK generates a verifier at initiation. Do not clear app storage between signup and callback.
- src/app/signup.tsx: pass emailRedirectTo in signUp options and route to verify-email if no session.
- src/app/verify-email.tsx: check-inbox screen, manual sign-in, resend signup link with cooldown; no OTP input.
- src/app/auth-callback.tsx: read query code; exchangeCodeForSession(code) verifies against the stored PKCE verifier and returns a session. Never log the code or tokens. A missing/expired/used code or another device may prevent automatic sign-in. Resend may not provide a PKCE code; fallback login remains available. No session is assumed without a successful exchange.
- src/app/login.tsx: email/password login, handle email_not_confirmed, and provide signup/guest navigation. A successful login is an authenticated session. Authentication state, logout, and route protection remain future lessons.
- Home profile icon now opens login.

### Device test checklist
Pull main, run npx expo start --clear, npx tsc --noEmit after typed routes are generated, and npx expo lint. Register a permitted email. Confirm the new email link, and test automatic session or manual login. Wrong password and unconfirmed login must fail. Check Auth Users and logs for confirmed email, and confirm reopening the app preserves the session. Default SMTP quotas still apply. Native runtime, lint and typecheck have not been executed by the remote editor.

References: https://supabase.com/docs/guides/auth/sessions/pkce-flow ; https://supabase.com/docs/guides/auth/redirect-urls ; https://docs.expo.dev/linking/into-your-app/ .
