"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  AtSign,
  Check,
  Eye,
  EyeOff,
  FileText,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  Printer,
  ScrollText,
  ShieldCheck,
  User,
} from 'lucide-react';
import { clearAuthSession } from '../../lib/api';
import { dismissErrorToast, explainFailure, requestJson, showErrorToast } from '../../lib/apiErrors';
import '../auth-theme.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FEATURES = [
  { icon: FileText, title: 'Monitor MT & MX files', text: 'See every outgoing SWIFT file and its conversion status in one place.' },
  { icon: Printer, title: 'Print & archive', text: 'Send files to the right printer and keep backups of what was printed.' },
  { icon: ScrollText, title: 'Full audit trail', text: 'Every action is logged, so you always know who did what and when.' },
];

const STRENGTH = [
  { label: 'Too short', color: '#ef4444' },
  { label: 'Weak', color: '#f97316' },
  { label: 'Fair', color: '#eab308' },
  { label: 'Good', color: '#22c55e' },
  { label: 'Strong', color: '#14b8a6' },
];

function scorePassword(password) {
  if (password.length < 8) return 0;
  let score = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  if (password.length >= 12 && score < 4) score += 1;
  return Math.min(score, 4);
}

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    userName: '',
    email: '',
    password: '',
    firstName: '',
    lastName: '',
  });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const strength = useMemo(() => scorePassword(form.password), [form.password]);
  const checks = [
    { label: 'At least 8 characters', met: form.password.length >= 8 },
    { label: 'Upper & lower case', met: /[a-z]/.test(form.password) && /[A-Z]/.test(form.password) },
    { label: 'A number', met: /\d/.test(form.password) },
    { label: 'A symbol', met: /[^A-Za-z0-9]/.test(form.password) },
  ];
  const passwordsMismatch = confirmPassword.length > 0 && confirmPassword !== form.password;
  const suggestedUserName = form.email.includes('@') ? form.email.split('@')[0] : '';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const validate = () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      return { title: 'Missing name', detail: 'Enter your first and last name.' };
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      return { title: 'Check the email address', detail: 'Enter a valid work email, for example you@bank.com.' };
    }
    if (form.password.length < 8) {
      return { title: 'Password too short', detail: 'Your password must be at least 8 characters long.' };
    }
    if (confirmPassword !== form.password) {
      return { title: "Passwords don't match", detail: 'Re-enter your password so both fields match.' };
    }
    return null;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissErrorToast();

    const problem = validate();
    if (problem) {
      showErrorToast(problem);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        userName:
          form.userName.trim() ||
          form.email.trim().split('@')[0] ||
          form.firstName.trim().replace(/\s+/g, '').toLowerCase(),
      };

      await requestJson('POST', '/auth/register', payload);

      clearAuthSession();
      setCreated(true);
      toast.success('Account created! You can now sign in.');
      window.setTimeout(() => router.push('/login'), 1200);
    } catch (failure) {
      showErrorToast(await explainFailure(failure, "Couldn't create your account"));
    } finally {
      setLoading(false);
    }
  };

  const busy = loading || created;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f4f6fc] text-[#0b1435]">
      {/* ─────────── Backdrop ─────────── */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(160deg,#ffffff_0%,#eef2ff_55%,#e4eafb_100%)]" />
        <div className="lx-blob lx-blob-a absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#a5b8ff]/45 blur-[110px]" />
        <div className="lx-blob lx-blob-b absolute -bottom-48 left-1/3 h-[30rem] w-[30rem] rounded-full bg-[#99f6e4]/45 blur-[120px]" />
        <div className="lx-blob lx-blob-c absolute -right-32 top-1/4 h-[26rem] w-[26rem] rounded-full bg-[#c4b5fd]/35 blur-[110px]" />
        <div className="lx-grid-ink absolute inset-0" />
      </div>

      <div className="relative grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
        {/* ─────────── Story side ─────────── */}
        <section className="relative hidden lg:flex lg:items-center">
          <div className="relative ml-auto w-full max-w-2xl px-12 py-12 xl:px-16">
            <div className="lx-rise flex items-center gap-3" style={{ animationDelay: '40ms' }}>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#000083] text-white shadow-[0_10px_20px_-10px_rgba(0,0,131,0.6)]">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">MX File Monitor</p>
                <p className="text-xs text-[#667085]">MT / MX outgoing payments</p>
              </div>
            </div>

            <h1 className="lx-rise mt-12 max-w-xl text-5xl font-semibold leading-[1.08] tracking-tight xl:text-[56px]" style={{ animationDelay: '120ms' }}>
              Join your team on{' '}
              <span className="lx-gradient-text-ink">MX File Monitor.</span>
            </h1>
            <p className="lx-rise mt-5 max-w-lg text-base leading-7 text-[#5b6478]" style={{ animationDelay: '200ms' }}>
              Create your account to start tracking outgoing SWIFT files with your operations team.
            </p>

            <ul className="lx-rise mt-10 max-w-lg space-y-3" style={{ animationDelay: '280ms' }}>
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li key={feature.title} className="flex items-start gap-4 rounded-lg border border-white/70 bg-white/60 p-4 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_16px_30px_-20px_rgba(0,0,131,0.45)]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{feature.title}</p>
                      <p className="mt-0.5 text-sm text-[#667085]">{feature.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <p className="lx-rise mt-8 flex items-center gap-2 text-xs text-[#667085]" style={{ animationDelay: '340ms' }}>
              <HardDrive className="h-3.5 w-3.5" /> Accounts are for authorised operations staff only.
            </p>
          </div>
        </section>

        {/* ─────────── Form side ─────────── */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-[480px]">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#000083] text-white">
                <FileText className="h-5 w-5" />
              </div>
              <p className="text-lg font-semibold">MX File Monitor</p>
            </div>

            <div className="lx-rise relative" style={{ animationDelay: '120ms' }}>
              <div className="lx-halo pointer-events-none absolute -inset-6 rounded-2xl opacity-40 blur-2xl" />
              <div className="lx-border-soft relative rounded-xl p-px">
                <div className="relative overflow-hidden rounded-[calc(0.75rem-1px)] bg-white px-7 py-8 sm:px-10">
                  <h2 className="text-[30px] font-semibold tracking-tight">Create your account</h2>
                  <p className="mt-1 text-sm text-[#667085]">It only takes a minute. You&apos;ll sign in right after.</p>

                  <form className="mt-7 space-y-4" onSubmit={handleSubmit} noValidate>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="First name" htmlFor="firstName">
                        <User className="lx-field-icon h-4 w-4 shrink-0" />
                        <input suppressHydrationWarning
                          id="firstName"
                          name="firstName"
                          autoComplete="given-name"
                          placeholder="Ama"
                          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                          value={form.firstName}
                          onChange={handleChange}
                        />
                      </Field>
                      <Field label="Last name" htmlFor="lastName">
                        <User className="lx-field-icon h-4 w-4 shrink-0" />
                        <input suppressHydrationWarning
                          id="lastName"
                          name="lastName"
                          autoComplete="family-name"
                          placeholder="Mensah"
                          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                          value={form.lastName}
                          onChange={handleChange}
                        />
                      </Field>
                    </div>

                    <Field label="Work email" htmlFor="email">
                      <Mail className="lx-field-icon h-4 w-4 shrink-0" />
                      <input suppressHydrationWarning
                        id="email"
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="you@bank.com"
                        className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                        value={form.email}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field
                      label="Username"
                      htmlFor="userName"
                      hint={!form.userName && suggestedUserName ? `Leave blank to use “${suggestedUserName}”` : 'Optional — we’ll use your email name if blank'}
                    >
                      <AtSign className="lx-field-icon h-4 w-4 shrink-0" />
                      <input suppressHydrationWarning
                        id="userName"
                        name="userName"
                        autoComplete="username"
                        placeholder={suggestedUserName || 'amamensah'}
                        className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                        value={form.userName}
                        onChange={handleChange}
                      />
                    </Field>

                    <Field label="Password" htmlFor="password">
                      <Lock className="lx-field-icon h-4 w-4 shrink-0" />
                      <input suppressHydrationWarning
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        autoComplete="new-password"
                        placeholder="Create a password"
                        className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                        value={form.password}
                        onChange={handleChange}
                      />
                      <button suppressHydrationWarning
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        className="rounded-md p-1.5 text-[#98a2b3] transition-colors hover:bg-[#eef1fb] hover:text-[#000083]"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </Field>

                    {form.password ? (
                      <div className="lx-fade -mt-1">
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4].map((step) => (
                            <span
                              key={step}
                              className="lx-meter-bar"
                              style={{ backgroundColor: strength >= step ? STRENGTH[strength].color : undefined }}
                            />
                          ))}
                          <span className="ml-2 w-14 text-right text-xs font-semibold" style={{ color: STRENGTH[strength].color }}>
                            {STRENGTH[strength].label}
                          </span>
                        </div>
                        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                          {checks.map((check) => (
                            <li key={check.label} className={`flex items-center gap-1.5 text-xs transition-colors ${check.met ? 'text-[#0d9488]' : 'text-[#98a2b3]'}`}>
                              <Check className={`h-3 w-3 transition-opacity ${check.met ? 'opacity-100' : 'opacity-40'}`} />
                              {check.label}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <Field
                      label="Confirm password"
                      htmlFor="confirmPassword"
                      error={passwordsMismatch ? "Passwords don't match" : ''}
                      success={confirmPassword && !passwordsMismatch ? 'Passwords match' : ''}
                    >
                      <Lock className="lx-field-icon h-4 w-4 shrink-0" />
                      <input suppressHydrationWarning
                        id="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        name="confirmPassword"
                        autoComplete="new-password"
                        placeholder="Re-enter your password"
                        className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                      />
                    </Field>

                    <button suppressHydrationWarning
                      type="submit"
                      disabled={busy}
                      className={`lx-primary group relative mt-2 inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-md text-sm font-semibold text-white transition-all duration-300 active:scale-[0.99] disabled:cursor-not-allowed`}
                    >
                      <span className="lx-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" />
                      {loading || created ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Creating account…
                        </>
                      ) : (
                        <>
                          Create account
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-[#667085]">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-[#000083] hover:underline">
                Sign in
              </Link>
            </p>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-[#98a2b3]">
              <ShieldCheck className="h-3 w-3" /> Protected system · Authorised users only
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, hint, error, success, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[#344054]">
        {label}
      </label>
      <div className={`lx-field ${error ? 'lx-field-error' : ''}`}>{children}</div>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
      ) : success ? (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-[#0d9488]">
          <Check className="h-3 w-3" /> {success}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-[#98a2b3]">{hint}</p>
      ) : null}
    </div>
  );
}
