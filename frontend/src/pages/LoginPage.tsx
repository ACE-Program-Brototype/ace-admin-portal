import React, { useState } from 'react';
import { PasswordForm } from '../components/PasswordForm';
import axios from 'axios';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth';
import { loginAdmin } from '../api/auth';
import { validateLoginFields, type LoginFieldErrors } from '../utils/formValidation';
import { Eye, EyeOff, Loader2, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [step, setStep] = useState<'login' | 'forgot' | 'setup'>('login');
  const [setupGrant, setSetupGrant] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    if (isAuthenticated) {
      const origin = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';
      navigate(origin, { replace: true });
    }
  }, [isAuthenticated, navigate, location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextErrors = validateLoginFields(email, password);
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    setIsLoading(true);
    try {
      const response = await loginAdmin({ email: email.trim(), password });
      if ('nextStep' in response) {
        setPassword('');
        setSetupGrant(response.grant);
        setStep('setup');
        return;
      }
      login(response.token, response.data);
      const origin = (location.state as { from?: { pathname: string } })?.from?.pathname || '/';
      navigate(origin, { replace: true });
    } catch (err: unknown) {
      let message = 'Invalid email or password. Please try again.';
      if (axios.isAxiosError<{ message?: string }>(err)) {
        message = err.response?.data?.message || err.message || message;
      } else if (err instanceof Error) {
        message = err.message;
      }
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (step !== 'login') {
    return <PasswordForm mode={step} initialEmail={email} initialGrant={setupGrant}
      onCancel={() => { setSetupGrant(''); setStep('login'); setError(null); setFieldErrors({}); }} />;
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-sm">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-zinc-900 border border-zinc-800 text-white font-bold tracking-tight text-sm mb-4 shadow-sm">
            ACE
          </div>
          <h1 className="text-xl font-semibold text-zinc-100 tracking-tight">
            Sign in to Admin Portal
          </h1>
          <p className="text-xs text-zinc-400 mt-1.5">
            Enter your credentials to access the console
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-6 shadow-xl">
          {location.state?.passwordSaved && (
            <p role="status" className="mb-4 text-sm text-emerald-300">Password saved. Sign in with your new password.</p>
          )}
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors(prev => ({ ...prev, email: undefined }));
                }}
                placeholder="name@ace.com"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                className={`w-full px-3 py-2 bg-zinc-950 border rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 transition ${
                  fieldErrors.email
                    ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
                    : 'border-zinc-800 focus:border-zinc-500 focus:ring-zinc-500'
                }`}
              />
              {fieldErrors.email && (
                <p id="login-email-error" role="alert" className="mt-1.5 text-xs text-rose-400">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-zinc-300">
                  Password
                </label>
                <button type="button" disabled={isLoading} className="text-xs text-amber-300 hover:underline"
                  onClick={() => { setPassword(''); setError(null); setFieldErrors({}); setStep('forgot'); }}>
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setFieldErrors(prev => ({ ...prev, password: undefined }));
                  }}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                  className={`w-full px-3 py-2 pr-10 bg-zinc-950 border rounded-lg text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 transition ${
                    fieldErrors.password
                      ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
                      : 'border-zinc-800 focus:border-zinc-500 focus:ring-zinc-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="login-password-error" role="alert" className="mt-1.5 text-xs text-rose-400">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2 px-4 rounded-lg text-sm font-medium text-zinc-950 bg-zinc-100 hover:bg-white active:bg-zinc-200 transition flex items-center justify-center space-x-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-zinc-400 mt-6">
          ACE Community Express &bull; Brototype
        </p>
      </div>
    </div>
  );
};
