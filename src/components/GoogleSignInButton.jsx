import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { useGoogleClientId } from '@/hooks/useGoogleClientId';
import { getApiError } from '@/lib/apiError';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisPromise = null;

// Google refuses sign-in on plain http pages other than localhost ("doesn't
// comply with Google's OAuth 2.0 policy"), so the button is not offered there
const SECURE_PAGE = typeof window !== 'undefined' && window.isSecureContext;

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

/** Google's "G" logo, in its brand colours. */
function GoogleLogo({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/**
 * A button in the app's own style that hands a Google ID token to `onCredential`.
 *
 * Google only gives an ID token through its own rendered button, so that button
 * lies invisibly over ours and takes the click: the look and the text (i18n) are
 * ours, the sign-in itself stays Google's. It is rendered once per client ID, so
 * changing language or theme does not reload it.
 */
export function GoogleButton({ clientId, label, onCredential, disabled = false }) {
  const { t } = useTranslation();
  const wrapRef = useRef(null);
  const gisRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // the latest handler, without re-rendering Google's button for it
  const handlerRef = useRef(onCredential);
  useEffect(() => {
    handlerRef.current = onCredential;
  });

  useEffect(() => {
    if (!clientId || !SECURE_PAGE) return undefined;
    let cancelled = false;
    loadGis()
      .then(() => {
        if (cancelled || !gisRef.current) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          callback: async ({ credential }) => {
            setBusy(true);
            try {
              await handlerRef.current(credential);
            } finally {
              setBusy(false);
            }
          },
        });
        const width = Math.min(Math.max(wrapRef.current?.offsetWidth || 320, 200), 400);
        window.google.accounts.id.renderButton(gisRef.current, {
          type: 'standard',
          size: 'large',
          width,
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (failed || !SECURE_PAGE) {
    return (
      <p className="text-center text-[12px] text-muted-foreground">
        {t(SECURE_PAGE ? 'auth.google_button_failed' : 'auth.google_needs_https')}
      </p>
    );
  }

  const inactive = disabled || busy;
  return (
    <div ref={wrapRef} className="group relative w-full h-10">
      <div
        aria-hidden="true"
        className={`flex h-full w-full items-center justify-center gap-2.5 rounded-lg border border-border bg-background text-[13px] font-medium text-foreground shadow-sm transition-colors group-hover:bg-muted ${
          inactive ? 'opacity-60' : ''
        }`}
      >
        {busy ? (
          <span className="w-4 h-4 border-2 border-muted-foreground/30 border-t-foreground rounded-full animate-spin" />
        ) : (
          <GoogleLogo />
        )}
        {label}
      </div>
      {/* Google's own button, invisible, on top: it receives the click */}
      <div
        ref={gisRef}
        title={label}
        className={`absolute inset-0 overflow-hidden opacity-[0.01] ${
          inactive ? 'pointer-events-none' : ''
        }`}
      />
    </div>
  );
}

/**
 * Sign in (login page) or sign up (register page) with Google. Renders nothing
 * when the server has Google sign-in off.
 *
 * @param {'signin'|'signup'} mode
 */
export default function GoogleSignInButton({ mode = 'signin' }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { loginWithGoogleAsync } = useAuth();
  const clientId = useGoogleClientId();

  if (!clientId) return null;

  const onCredential = async (credential) => {
    try {
      await loginWithGoogleAsync({ credential, mode });
      toast.success(t('auth.login_success_title'), { description: t('auth.login_success_desc') });
    } catch (error) {
      const detail = error?.response?.data?.detail;
      // point to the page that can help
      const action =
        detail === 'auth.google_not_registered'
          ? { label: t('auth.register_now'), onClick: () => navigate('/register') }
          : detail === 'auth.google_email_registered'
            ? { label: t('auth.login_button'), onClick: () => navigate('/login') }
            : undefined;
      toast.error(t('common.error'), {
        description: getApiError(error, t('auth.google_error_fallback')),
        action,
        duration: action ? 8000 : undefined,
      });
    }
  };

  return (
    <div className="mt-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          {t('auth.or')}
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>
      <GoogleButton
        clientId={clientId}
        label={mode === 'signup' ? t('auth.google_signup') : t('auth.google_signin')}
        onCredential={onCredential}
      />
    </div>
  );
}
