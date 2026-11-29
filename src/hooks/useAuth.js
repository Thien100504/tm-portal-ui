import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import authService from '@/services/authService';
import { useAuthStore } from '@/store/authStore';

/**
 * Custom hook that provides auth operations and current user state.
 * Wraps Zustand auth store + TanStack Query mutations/queries.
 */
export function useAuth() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, isAuthenticated, setAuth, clearAuth, setUser, setInitialized } = useAuthStore();

  // ---- Query: current user ----
  const currentUserQuery = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const me = await authService.getMe();
      setUser(me);
      return me;
    },
    enabled: isAuthenticated,
    retry: false,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  // Mark initialized once user query settles
  if (isAuthenticated && (currentUserQuery.isSuccess || currentUserQuery.isError)) {
    if (!useAuthStore.getState().isInitialized) {
      setInitialized();
    }
  }

  // Both sign-in methods end the same way: load the profile, open the dashboard
  const onSignedIn = async (tokenResponse) => {
    const me = await authService.getMe();
    setAuth(me, tokenResponse.access_token);
    queryClient.setQueryData(['auth', 'me'], me);
    navigate('/dashboard');
  };

  // ---- Mutation: login ----
  const loginMutation = useMutation({
    mutationFn: (data) => authService.login(data),
    onSuccess: onSignedIn,
  });

  // ---- Mutation: sign in with Google (ID token from Google Identity Services) ----
  const googleLoginMutation = useMutation({
    mutationFn: ({ credential, mode }) => authService.loginWithGoogle(credential, mode),
    onSuccess: onSignedIn,
  });

  // ---- Mutation: register ----
  const registerMutation = useMutation({
    mutationFn: (data) => authService.register(data),
    onSuccess: () => {
      navigate('/login');
    },
  });

  // ---- Mutation: logout ----
  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
      navigate('/login');
    },
    onError: () => {
      // Even if the server-side logout fails, clear local state
      clearAuth();
      queryClient.clear();
      navigate('/login');
    },
  });

  // Replace the signed-in user after a profile change (store + cached query),
  // so every screen shows the new name, picture and sign-in methods at once
  const updateUser = (me) => {
    setUser(me);
    queryClient.setQueryData(['auth', 'me'], me);
  };

  return {
    // State
    user,
    isAuthenticated,
    isLoading: currentUserQuery.isLoading,
    setUser: updateUser,

    // Mutations
    login: loginMutation.mutate,
    loginAsync: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,

    loginWithGoogleAsync: googleLoginMutation.mutateAsync,

    register: registerMutation.mutate,
    registerAsync: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,

    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
