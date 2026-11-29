import { useQuery } from '@tanstack/react-query';
import authService from '@/services/authService';

/** The Google client ID the server uses, or null when Google sign-in is off. */
export function useGoogleClientId() {
  const { data } = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: authService.getProviders,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  return data?.google_client_id || null;
}
