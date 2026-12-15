import * as Linking from 'expo-linking';

// Expo Go uses a development URL; installed native builds use the app scheme.
export function getAuthRedirectUrl() {
  return Linking.createURL('auth-callback');
}
