import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/z';
import { motion } from 'framer-motion';
import { Mail, Lock, LogIn, ArrowRight, Sparkles, Sun, Moon, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/contexts/useTheme';
import MouseGlowBackground from '@/components/MouseGlowBackground';
import { Button } from '@/components/ui/Button';
import { toast } from 'sonner';
import { getApiError } from '@/lib/apiError';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { docsUrl } from '@/lib/docs';
import { switchLanguage } from '@/lib/switchLanguage';

export default function LoginPage() {
  const { loginAsync } = useAuth();
  const { resolvedTheme: theme, toggleTheme, themeStyle, motion: motionEnabled } = useTheme();
  const { t, i18n } = useTranslation();
  const [globalError, setGlobalError] = useState('');
  // too many wrong passwords: locked until this time (ms), from Retry-After
  const [lockedUntil, setLockedUntil] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [searchParams] = useSearchParams();
  // an admin disabled the account while it was signed in (see lib/axios.js)
  const disabled = searchParams.get('reason') === 'disabled';

  const secondsLeft = lockedUntil ? Math.max(0, Math.ceil((lockedUntil - now) / 1000)) : 0;
  useEffect(() => {
    if (!lockedUntil) return undefined;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= lockedUntil) {
        setLockedUntil(null);
        setGlobalError('');
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lockedUntil]);
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;
  const isGlass = themeStyle === 'glass';

  const loginSchema = z.object({
    email: z.string().email({ message: t('auth.invalid_email') }),
    password: z.string().min(6, { message: t('auth.password_min') }),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data) => {
    try {
      setGlobalError('');
      await loginAsync(data);
      toast.success(t('auth.login_success_title'), { description: t('auth.login_success_desc') });
      // The navigation to /dashboard is handled by the onSuccess callback in useAuth.js
    } catch (error) {
      const status = error?.response?.status;
      const headers = error?.response?.headers || {};
      let errorMsg = getApiError(error, t('auth.login_error_fallback'));
      if (status === 423) {
        // locked: count down to the moment it opens again
        const seconds = parseInt(headers['retry-after'], 10) || 15 * 60;
        setNow(Date.now());
        setLockedUntil(Date.now() + seconds * 1000);
        errorMsg = t('auth.account_locked_short');
      } else if (status === 401 && headers['x-login-attempts-left']) {
        // a warning before the lock
        errorMsg = t('auth.attempts_left', { count: Number(headers['x-login-attempts-left']) });
      }
      setGlobalError(errorMsg);
      toast.error(t('common.error'), { description: errorMsg });
    }
  };

  return (
    <MouseGlowBackground>
      {/* Top right floating toggles */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="absolute top-6 right-6 z-50 flex items-center gap-3"
      >
        <Button
          variant="outline"
          size="icon"
          onClick={() => switchLanguage(motionEnabled)}
          className={`w-9 h-9 text-[11px] font-bold uppercase transition-all shadow-sm ${isGlass ? 'bg-card/50 backdrop-blur-md' : 'bg-card'}`}
          title="Change language"
        >
          {i18n.language === 'vi' ? 'VI' : 'EN'}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          className={`w-9 h-9 transition-all shadow-sm ${isGlass ? 'bg-card/50 backdrop-blur-md' : 'bg-card'}`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </Button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, type: 'spring', bounce: 0.4 }}
        className={`w-full max-w-md border border-border shadow-2xl rounded-2xl p-8 relative z-10 ${
          isGlass ? 'bg-card/80 backdrop-blur-xl' : 'bg-card'
        }`}
      >
        <div className="flex justify-center mb-6">
          <div className="bg-[color:var(--color-ai)]/10 p-3 rounded-xl border border-[color:var(--color-ai)]/20 shadow-inner">
            <Sparkles className="w-8 h-8 text-[color:var(--color-ai)]" />
          </div>
        </div>

        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-foreground tracking-tight mb-1.5">
            {t('auth.login_title')}
          </h1>
          <p className="text-[13px] text-muted-foreground font-medium">
            {t('auth.login_subtitle')}
          </p>
        </div>

        {disabled && !globalError && (
          <div className="bg-[color:var(--color-destructive)]/10 text-[color:var(--color-destructive)] p-3 rounded-lg text-xs font-medium mb-6 border border-[color:var(--color-destructive)]/20 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-px" />
            {t('auth.account_disabled_notice')}
          </div>
        )}

        {globalError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="bg-[color:var(--color-destructive)]/10 text-[color:var(--color-destructive)] p-3 rounded-lg text-xs font-medium mb-6 border border-[color:var(--color-destructive)]/20 flex items-center gap-2"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[color:var(--color-destructive)] flex-shrink-0" />
            <span>
              {globalError}
              {lockedUntil && secondsLeft > 0 && (
                <span className="block mt-1 font-semibold tabular-nums">
                  {t('auth.try_again_in', { time: countdown })}
                </span>
              )}
            </span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
              {t('auth.email')}
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Mail className="h-4 w-4 text-muted-foreground/60" />
              </div>
              <input
                type="email"
                {...register('email')}
                className={`block w-full pl-9 pr-3 py-2 text-[13px] bg-background border ${
                  errors.email
                    ? 'border-[color:var(--color-destructive)] focus:ring-[color:var(--color-destructive)]'
                    : 'border-border focus:ring-[color:var(--color-ai)]'
                } rounded-lg focus:outline-none focus:ring-1 text-foreground transition-all placeholder:text-muted-foreground/50`}
                placeholder={t('auth.email_placeholder')}
              />
            </div>
            {errors.email && (
              <p className="mt-1.5 text-[11px] font-medium text-[color:var(--color-destructive)]">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                {t('auth.password')}
              </label>
              <Link
                to="/forgot-password"
                className="text-[11px] font-medium text-[color:var(--color-ai)] hover:text-[color:var(--color-ai-soft)] transition-colors"
              >
                {t('auth.forgot_password')}
              </Link>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Lock className="h-4 w-4 text-muted-foreground/60" />
              </div>
              <input
                type="password"
                {...register('password')}
                className={`block w-full pl-9 pr-3 py-2 text-[13px] bg-background border ${
                  errors.password
                    ? 'border-[color:var(--color-destructive)] focus:ring-[color:var(--color-destructive)]'
                    : 'border-border focus:ring-[color:var(--color-ai)]'
                } rounded-lg focus:outline-none focus:ring-1 text-foreground transition-all placeholder:text-muted-foreground/50`}
                placeholder={t('auth.password_placeholder')}
              />
            </div>
            {errors.password && (
              <p className="mt-1.5 text-[11px] font-medium text-[color:var(--color-destructive)]">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting || secondsLeft > 0} className="w-full mt-2">
            {isSubmitting ? (
              <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <>
                <LogIn className="w-4 h-4 mr-2" />
                {t('auth.login_button')}
              </>
            )}
          </Button>
        </form>

        <GoogleSignInButton mode="signin" />

        <div className="mt-6 text-center text-[12px] text-muted-foreground">
          {t('auth.no_account')}{' '}
          <Link
            to="/register"
            className="font-semibold text-foreground hover:text-[color:var(--color-ai)] inline-flex items-center group transition-colors"
          >
            {t('auth.register_now')}
            <ArrowRight className="w-3.5 h-3.5 ml-1 transform group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
        {/* the user guide is a separate site (tm-docs) on the same origin */}
        <div className="mt-3 text-center">
          <a
            href={docsUrl('', i18n.language)}
            className="text-[11px] text-muted-foreground hover:text-foreground hover:underline"
          >
            {t('auth.learn_more')}
          </a>
        </div>
      </motion.div>
    </MouseGlowBackground>
  );
}
