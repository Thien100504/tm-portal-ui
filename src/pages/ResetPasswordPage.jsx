import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/z';
import { KeyRound, Loader2, Lock, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import authService from '@/services/authService';
import { getApiError } from '@/lib/apiError';
import { AuthCard, BackToLogin } from '@/pages/ForgotPasswordPage';

function PasswordField({ label, error, field }) {
  return (
    <div>
      <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted-foreground mb-1.5">
        {label}
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Lock className="h-4 w-4 text-muted-foreground/60" />
        </div>
        <input
          type="password"
          autoComplete="new-password"
          {...field}
          className="block w-full pl-9 pr-3 py-2 text-[13px] bg-background border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)] text-foreground placeholder:text-muted-foreground/50"
          placeholder="••••••••"
        />
      </div>
      {error && (
        <p className="mt-1.5 text-[11px] font-medium text-[color:var(--color-destructive)]">
          {error.message}
        </p>
      )}
    </div>
  );
}

/** The link from the email: choose a new password (signs out every other session). */
export default function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [invalid, setInvalid] = useState(!token);
  const [error, setError] = useState('');

  const schema = z
    .object({
      password: z
        .string()
        .min(8, { message: t('auth.password_min_8') })
        .regex(/[A-Z]/, { message: t('auth.password_uppercase') })
        .regex(/\d/, { message: t('auth.password_number') }),
      confirmPassword: z.string(),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t('auth.password_mismatch'),
      path: ['confirmPassword'],
    });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const submit = async ({ password }) => {
    setError('');
    try {
      await authService.resetPassword(token, password);
      toast.success(t('auth.reset.done_title'), { description: t('auth.reset.done') });
      navigate('/login');
    } catch (err) {
      if (err?.response?.data?.detail === 'auth.reset_token_invalid') setInvalid(true);
      else setError(getApiError(err, t('common.error')));
    }
  };

  if (invalid) {
    return (
      <AuthCard icon={ShieldAlert} title={t('auth.reset.invalid_title')}>
        <p className="text-[13px] text-foreground leading-relaxed">{t('auth.reset.invalid')}</p>
        <Link to="/forgot-password" className="block mt-5">
          <Button className="w-full">{t('auth.reset.new_link')}</Button>
        </Link>
        <BackToLogin />
      </AuthCard>
    );
  }

  return (
    <AuthCard icon={KeyRound} title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')}>
      {error && (
        <div className="bg-[color:var(--color-destructive)]/10 text-[color:var(--color-destructive)] p-3 rounded-lg text-xs font-medium mb-4 border border-[color:var(--color-destructive)]/20">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit(submit)} className="space-y-4">
        <PasswordField
          label={t('profile.new_password', { defaultValue: 'New password' })}
          error={errors.password}
          field={register('password')}
        />
        <PasswordField
          label={t('auth.confirm_password')}
          error={errors.confirmPassword}
          field={register('confirmPassword')}
        />
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : t('auth.reset.save')}
        </Button>
      </form>
      <BackToLogin />
    </AuthCard>
  );
}
