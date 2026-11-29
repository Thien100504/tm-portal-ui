import { useQuery } from '@tanstack/react-query';
import authService from '@/services/authService';

/**
 * What sign-in features this server has on: { google_client_id, password_reset }.
 * One cached request, shared by the login, register and forgot-password pages.
 */
export function useAuthProviders() {
  const { data, isLoading } = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: authService.getProviders,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  return { providers: data || {}, isLoading };
}
