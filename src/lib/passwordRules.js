import { z } from '@/lib/z';

/**
 * The password rules, the same everywhere a password is set (sign-up, reset
 * link, profile, admin reset) and the same as the API's: at least 8
 * characters, one uppercase letter, one digit.
 */
const RULES = [
  [(v) => v.length >= 8, 'auth.password_min_8'],
  [(v) => /[A-Z]/.test(v), 'auth.password_uppercase'],
  [(v) => /\d/.test(v), 'auth.password_number'],
];

/** The zod field for a new password (forms using react-hook-form). */
export function passwordField(t) {
  return RULES.reduce((field, [ok, key]) => field.refine(ok, { message: t(key) }), z.string());
}

/** The first rule the password breaks, translated, or null. */
export function passwordProblem(value, t) {
  const broken = RULES.find(([ok]) => !ok(value));
  return broken ? t(broken[1]) : null;
}
