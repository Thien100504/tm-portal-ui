import { useAuthProviders } from '@/hooks/useAuthProviders';

/** The Google client ID the server uses, or null when Google sign-in is off. */
export function useGoogleClientId() {
  return useAuthProviders().providers.google_client_id || null;
}
