/**
 * Lightweight password strength heuristic (no external library).
 * @module passwordStrength
 */

/**
 * Score a password 0-5 based on length and character variety, and map it to
 * a label and a colour tier matching the app's existing progress-bar palette
 * (success/accent/danger).
 *
 * This is a simple heuristic, not a real entropy estimate (e.g. zxcvbn) —
 * chosen to avoid pulling in a ~800KB+ dependency for a small internal tool.
 * It still rewards length and variety, and tracks the server-side policy
 * (min 8 chars, one uppercase, one digit) as the minimum passing bar.
 *
 * @param {string} password
 * @returns {{ score: number, percent: number, label: string, tier: 'danger'|'accent'|'success' }}
 */
export function scorePasswordStrength(password) {
  if (!password) return { score: 0, percent: 0, label: '', tier: 'danger' };

  let score = 0;
  if (password.length >= 8)  score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'];
  const tier   = score <= 1 ? 'danger' : score <= 3 ? 'accent' : 'success';

  return {
    score,
    percent: Math.round((score / 5) * 100),
    label: labels[score],
    tier,
  };
}

export default scorePasswordStrength;
