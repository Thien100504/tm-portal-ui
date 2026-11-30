import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/z';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Loader2, Mail, MailCheck, ShieldQuestion } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import MouseGlowBackground from '@/components/MouseGlowBackground';
import AuthPageToggles from '@/components/AuthPageToggles';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/contexts/useTheme';
import { useAuthProviders } from '@/hooks/useAuthProviders';
import authService from '@/services/authService';
import { getApiError } from '@/lib/apiError';

const RESEND_AFTER = 60; // seconds before "send again" is offered

export function AuthCard({ icon: Icon, title, subtitle, children }) {
  const { themeStyle } = useTheme();
  const isGlass = themeStyle === 'glass';
  return (
    <MouseGlowBackground>
      <AuthPageToggles />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className={`w-full max-w-md border border-border shadow-2xl rounded-2xl p-8 relative z-10 ${
          isGlass ? 'bg-card/80 backdrop-blur-xl' : 'bg-card'
        }`}
      >
        <div className="flex justify-center mb-5">
          <div className="bg-[color:var(--color-ai)]/10 p-3 rounded-xl border border-[color:var(--color-ai)]/20">
            <Icon className="w-7 h-7 text-[color:var(--color-ai)]" />
          </div>
        </div>
        <div className="text-center mb-6">
          <h1 className="text-xl font-bold text-foreground tracking-tight mb-1.5">{title}</h1>
          {subtitle && <p className="text-[13px] text-muted-foreground">{subtitle}</p>}
        </div>
        {children}
      </motion.div>
    </MouseGlowBackground>
  );
}

export function BackToLogin() {
  const { t } = useTranslation();
  return (
    <div className="mt-6 text-center text-[12px]">
      <Link
        to="/login"
        className="font-semibold text-foreground hover:text-[color:var(--color-ai)] inline-flex items-center gap-1"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        {t('auth.has_account')}
      </Link>
    </div>
  );
}

/**
 * Forgot password: emails a single-use link. The page says the same thing
 * whether or not the email has an account, and explains what to do when no
 * email arrives (no account, an address that receives no mail, a Google account).
 */
export default function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const { providers, isLoading } = useAuthProviders();
  const [sentTo, setSentTo] = useState(null);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);

  const schema = z.object({ email: z.string().email({ message: t('auth.invalid_email') }) });
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const send = async ({ email }) => {
    setError('');
    try {
      await authService.forgotPassword(email, i18n.language === 'en' ? 'en' : 'vi');
      setSentTo(email);
      setWait(RESEND_AFTER);
    } catch (err) {
      setError(getApiError(err, t('common.error')));
    }
  };

  if (isLoading) {
    return (
      <AuthCard icon={KeyRound} title={t('auth.forgot.title')}>
        <div className="flex justify-center py-6">
          <Loader2 className="w-6 h-6 animate-spin text-[color:var(--color-ai)]" />
        </div>
      </AuthCard>
    );
  }

  // the server cannot send emails: only an administrator can reset it
  if (!providers.password_reset) {
    return (
      <AuthCard icon={ShieldQuestion} title={t('auth.forgot.title')}>
        <p className="text-[13px] text-foreground leading-relaxed">{t('auth.forgot.disabled')}</p>
        <p className="mt-3 text-[12px] text-muted-foreground leading-relaxed">
          {t('auth.forgot.ask_admin')}
        </p>
        <BackToLogin />
      </AuthCard>
    );
  }

  if (sentTo) {
    return (
      <AuthCard icon={MailCheck} title={t('auth.forgot.sent_title')}>
        <p className="text-[13px] text-foreground leading-relaxed">
          {t('auth.forgot.sent', { email: sentTo, minutes: 30 })}
        </p>
        <ul className="mt-4 space-y-2 text-[12px] text-muted-foreground leading-relaxed list-disc pl-4">
          <li>{t('auth.forgot.tip_spam')}</li>
          <li>{t('auth.forgot.tip_no_account')}</li>
          <li>{t('auth.forgot.tip_google')}</li>
          <li>{t('auth.forgot.ask_admin')}</li>
        </ul>
        <Button
          variant="outline"
          className="w-full mt-5"
          disabled={wait > 0}
          onClick={() => send({ email: getValues('email') || sentTo })}
        >
          {wait > 0 ? t('auth.forgot.resend_in', { seconds: wait }) : t('auth.forgot.resend')}
        </Button>
        <BackToLogin />
      </AuthCard>
    );
  }

  return (
    <AuthCard icon={KeyRound} title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')}>
      {error && (
        <div className="bg-[color:var(--color-destructive)]/10 text-[color:var(--color-destructive)] p-3 rounded-lg text-xs font-medium mb-4 border border-[color:var(--color-destructive)]/20">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit(send)} className="space-y-4">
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
              autoFocus
              {...register('email')}
              className="block w-full pl-9 pr-3 py-2 text-[13px] bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)] text-foreground placeholder:text-muted-foreground/50"
              placeholder={t('auth.email_placeholder')}
            />
          </div>
          {errors.email && (
            <p className="mt-1.5 text-[11px] font-medium text-[color:var(--color-destructive)]">
              {errors.email.message}
            </p>
          )}
        </div>
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : t('auth.forgot.send')}
        </Button>
      </form>
      <BackToLogin />
    </AuthCard>
  );
}
