import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import authService from '@/services/authService';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/contexts/useTheme';
import { getApiError } from '@/lib/apiError';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise = null;

/** Load Google Identity Services once per page. */
function loadGis() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        gisPromise = null; // allow a retry on the next mount
        reject(new Error('gis_load_failed'));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
}

/**
 * "Sign in with Google" button. Renders nothing when the server has no Google
 * client ID configured. Google hands the page a signed ID token, which the API
 * verifies before signing the user in (or creating their account).
 *
 * @param {'signin_with'|'signup_with'|'continue_with'} text - button wording
 */
export default function GoogleSignInButton({ text = 'signin_with' }) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const { loginWithGoogleAsync } = useAuth();
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);

  const { data: providers } = useQuery({
    queryKey: ['auth', 'providers'],
    queryFn: authService.getProviders,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const clientId = providers?.google_client_id;

  // the latest sign-in function, without re-rendering Google's button for it
  const signInRef = useRef(loginWithGoogleAsync);
  useEffect(() => {
    signInRef.current = loginWithGoogleAsync;
  });

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;
    loadGis()
      .then(() => {
        if (cancelled || !ref.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: async ({ credential }) => {
            try {
              await signInRef.current(credential);
              toast.success(t('auth.login_success_title'), {
                description: t('auth.login_success_desc'),
              });
            } catch (error) {
              toast.error(t('common.error'), {
                description: getApiError(error, t('auth.google_error_fallback')),
              });
            }
          },
        });
        const width = Math.min(ref.current.offsetWidth || 400, 400);
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'rectangular',
          text,
          width,
          locale: i18n.language === 'vi' ? 'vi' : 'en',
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId, theme, text, i18n.language, t]);

  if (!clientId) return null;

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          {t('auth.or')}
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>
      {failed ? (
        <p className="text-center text-[12px] text-muted-foreground">
          {t('auth.google_button_failed')}
        </p>
      ) : (
        <div ref={ref} className="flex justify-center min-h-[44px]" />
      )}
    </div>
  );
}
