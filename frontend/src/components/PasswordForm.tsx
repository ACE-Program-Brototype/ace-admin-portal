import { startTransition, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/auth';
import { requestCode, savePassword, verifyCode, type PasswordFlow } from '../api/auth';
import { getPasswordCriteria } from '../utils/passwordValidation';
import { validatePasswordStepFields, type PasswordFieldErrors } from '../utils/formValidation';

type Props = {
  mode: PasswordFlow | 'setup';
  initialEmail?: string;
  initialGrant?: string;
  onCancel?: () => void;
};

const baseInput = 'mt-2 w-full rounded-lg border bg-zinc-950 px-3 py-2.5 text-base text-white outline-none sm:text-sm';
const inputClass = (hasError?: boolean) =>
  `${baseInput} ${hasError ? 'border-rose-500/80 focus:border-rose-400' : 'border-zinc-700 focus:border-amber-400'}`;
const link = 'min-h-10 text-xs font-medium text-amber-300 hover:underline disabled:text-zinc-500';

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} role="alert" className="mt-1.5 text-xs text-rose-400">{message}</p>;
}

export function PasswordForm({ mode, initialEmail = '', initialGrant = '', onCancel }: Props) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const changing = mode === 'change';
  const [step, setStep] = useState<'request' | 'verify' | 'save'>(mode === 'setup' ? 'save' : 'request');
  const [email, setEmail] = useState(initialEmail);
  const [current, setCurrent] = useState('');
  const [code, setCode] = useState('');
  const [digits, setDigits] = useState(6);
  const [remaining, setRemaining] = useState(0);
  const [grant, setGrant] = useState(initialGrant);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<PasswordFieldErrors>({});

  useEffect(() => {
    if (!remaining) return;
    const id = window.setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => window.clearTimeout(id);
  }, [remaining]);

  function clearFieldError(field: keyof PasswordFieldErrors) {
    setFieldErrors(prev => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError((axios.isAxiosError(err) && err.response?.data?.message) || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    if (mode === 'setup') return;
    const result = await requestCode(mode, changing ? current : email.trim());
    setCurrent('');
    setCode('');
    setDigits(result.digits);
    setRemaining(result.cooldown);
    setFieldErrors({});
    setStep('verify');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validatePasswordStepFields({
      step, changing, current, email, code, digits, password, confirm
    });
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError('');
      return;
    }
    setFieldErrors({});

    void perform(async () => {
      if (step === 'request') return send();
      if (step === 'verify' && mode !== 'setup') {
        const result = await verifyCode(mode, email.trim(), code);
        setGrant(result);
        setCode('');
        setFieldErrors({});
        setStep('save');
        return;
      }
      await savePassword(mode, grant, password);
      // Keep the sign-out and route transition together so ProtectedRoute cannot redirect first.
      startTransition(() => {
        logout();
        onCancel?.();
        navigate('/login', { replace: true, state: { passwordSaved: true } });
      });
    });
  }

  const title = step === 'save' ? 'Choose a new password'
    : step === 'verify' ? 'Check your email' : changing ? 'Change password' : 'Forgot password?';
  const description = step === 'save' ? 'Save your new password, then sign in again on each device.'
    : step === 'verify' ? 'If eligible, a code will arrive at ' + (changing ? user?.email : email) + '. Use the latest code.'
    : changing ? 'Confirm your current password to receive a code at ' + user?.email + '.'
    : 'Enter your registered admin email to request a verification code.';
  const Icon = step === 'verify' ? MailCheck : step === 'save' ? ShieldCheck : KeyRound;

  return (
    <div className={'flex items-center justify-center bg-[#09090b] px-4 py-10 text-zinc-100 ' + (changing ? 'min-h-[70vh]' : 'min-h-screen')}>
      <section className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 shadow-xl">
        <div className="mb-5 flex items-center gap-3 text-sm font-semibold">
          <span className="rounded-xl bg-amber-400/10 p-2.5 text-amber-300"><Icon size={20} /></span>
          ACE Admin Portal
        </div>
        <h1 className="text-xl font-semibold" aria-live="polite">{title}</h1>
        <p className="mt-2 mb-6 text-sm leading-relaxed break-words text-zinc-400">{description}</p>
        <form noValidate onSubmit={submit} className="space-y-4 text-sm">
          {step === 'request' && (changing ? (
            <div>
              <label htmlFor="password-current" className="block">Current password</label>
              <input id="password-current" className={inputClass(Boolean(fieldErrors.current))} type="password"
                autoComplete="current-password" value={current}
                aria-invalid={Boolean(fieldErrors.current)}
                aria-describedby={fieldErrors.current ? 'password-current-error' : undefined}
                onChange={event => { setCurrent(event.target.value); clearFieldError('current'); }} />
              <FieldError id="password-current-error" message={fieldErrors.current} />
            </div>
          ) : (
            <div>
              <label htmlFor="password-email" className="block">Email address</label>
              <input id="password-email" className={inputClass(Boolean(fieldErrors.email))} type="email"
                autoComplete="email" value={email}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'password-email-error' : undefined}
                onChange={event => { setEmail(event.target.value); clearFieldError('email'); }} />
              <FieldError id="password-email-error" message={fieldErrors.email} />
            </div>
          ))}
          {step === 'verify' && (
            <div>
              <label htmlFor="password-code" className="block">Verification code</label>
              <input id="password-code"
                className={inputClass(Boolean(fieldErrors.code)) + ' text-center font-mono tracking-[0.35em] sm:text-xl'}
                type="text" inputMode="numeric" autoComplete="one-time-code" value={code}
                aria-invalid={Boolean(fieldErrors.code)}
                aria-describedby={fieldErrors.code ? 'password-code-error' : undefined}
                onChange={event => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, digits));
                  clearFieldError('code');
                }} />
              <FieldError id="password-code-error" message={fieldErrors.code} />
              <button type="button" className={link} disabled={busy || remaining > 0}
                onClick={() => {
                  setFieldErrors({});
                  setError('');
                  if (changing) setStep('request');
                  else void perform(send);
                }}>
                {remaining > 0 ? 'Resend in ' + remaining + 's' : changing ? 'Confirm password to resend' : 'Resend code'}
              </button>
            </div>
          )}
          {step === 'save' && (
            <>
              <div>
                <label htmlFor="password-new" className="block">New password</label>
                <input id="password-new" className={inputClass(Boolean(fieldErrors.password))} type="password"
                  autoComplete="new-password" value={password}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'password-new-error' : undefined}
                  onChange={event => {
                    setPassword(event.target.value);
                    setFieldErrors(prev => ({
                      ...prev,
                      password: undefined,
                      confirm: prev.confirm === 'Passwords do not match.' ? undefined : prev.confirm
                    }));
                  }} />
                <FieldError id="password-new-error" message={fieldErrors.password} />
              </div>
              <ul className="grid grid-cols-2 gap-2 text-xs">
                {getPasswordCriteria(password).map(rule => (
                  <li key={rule.id} className={rule.met ? 'text-emerald-300' : 'text-zinc-400'}>
                    {rule.met ? '✓ ' : '· '}{rule.label}
                  </li>
                ))}
              </ul>
              <div>
                <label htmlFor="password-confirm" className="block">Confirm password</label>
                <input id="password-confirm" className={inputClass(Boolean(fieldErrors.confirm))} type="password"
                  autoComplete="new-password" value={confirm}
                  aria-invalid={Boolean(fieldErrors.confirm)}
                  aria-describedby={fieldErrors.confirm ? 'password-confirm-error' : undefined}
                  onChange={event => { setConfirm(event.target.value); clearFieldError('confirm'); }} />
                <FieldError id="password-confirm-error" message={fieldErrors.confirm} />
              </div>
            </>
          )}
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          <button type="submit" disabled={busy}
            className="w-full rounded-lg bg-amber-400 px-4 py-3 font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-60">
            {busy ? 'Please wait…' : step === 'save' ? 'Save password' : step === 'verify' ? 'Verify code' : 'Send code'}
          </button>
        </form>
        <button type="button" className={link + ' mt-2 flex items-center gap-2'} disabled={busy}
          onClick={() => changing ? navigate('/dashboard') : onCancel?.()}>
          <ArrowLeft size={14} /> {changing ? 'Back to dashboard' : 'Back to sign in'}
        </button>
      </section>
    </div>
  );
}
