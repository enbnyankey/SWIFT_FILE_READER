"use client";

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'react-toastify';
import {
  ArrowDown,
  ArrowRight,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { API_BASE_URL, setAuthSession } from '../../lib/api';
import {
  MISSING_API_URL_ERROR,
  dismissErrorToast,
  explainFailure,
  requestJson,
  showErrorToast,
} from '../../lib/apiErrors';

// useSearchParams needs a Suspense boundary for Next.js production builds.
export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginContent />
    </Suspense>
  );
}


// Temporary preview themes — pick one, then the switcher gets removed.
const THEMES = {
  light: {
    label: 'Light',
    root: 'bg-[#f4f6fc] text-[#0b1435]',
    base: 'bg-[linear-gradient(160deg,#ffffff_0%,#eef2ff_55%,#e4eafb_100%)]',
    blobs: ['bg-[#a5b8ff]/45', 'bg-[#99f6e4]/45', 'bg-[#c4b5fd]/35'],
    grid: 'lx-grid-ink',
    leftPanel: '',
    storyDark: false,
    sideDark: false,
  },
  slate: {
    label: 'Slate',
    root: 'bg-[#18213d] text-white',
    base: 'bg-[linear-gradient(160deg,#2c3a66_0%,#1e2849_50%,#161e38_100%)]',
    blobs: ['bg-[#5b74c9]/30', 'bg-[#2dd4bf]/12', 'bg-[#7c6fd6]/20'],
    grid: 'lx-grid',
    leftPanel: '',
    storyDark: true,
    sideDark: true,
  },
  split: {
    label: 'Split',
    root: 'bg-[#f4f6fc] text-[#0b1435]',
    base: 'bg-[#f4f6fc]',
    blobs: [],
    grid: '',
    leftPanel: 'lg:bg-[radial-gradient(ellipse_at_top_left,rgba(110,135,220,0.35),transparent_60%),linear-gradient(160deg,#2c3a66,#161e38)] lg:text-white',
    storyDark: true,
    sideDark: false,
  },
  deep: {
    label: 'Deep navy',
    root: 'bg-[#03042a] text-white',
    base: 'bg-[linear-gradient(160deg,#00008a_0%,#02033f_45%,#03042a_100%)]',
    blobs: ['bg-[#3a5bff]/40', 'bg-[#14b8a6]/25', 'bg-[#6d5bff]/30'],
    grid: 'lx-grid',
    leftPanel: '',
    storyDark: true,
    sideDark: true,
  },
};

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState({ usernameOrEmail: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [xauthLoading, setXauthLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [success, setSuccess] = useState(false);
  const [greeting] = useState(getGreeting);
  const cardRef = useRef(null);
  // Where to go after signing in: the page the user was on (same-site paths only).
  const redirectParam = searchParams.get('redirect') || '';
  const redirectTarget = redirectParam.startsWith('/') && !redirectParam.startsWith('//') && !redirectParam.startsWith('/login') ? redirectParam : '/';

  useEffect(() => {
    try {
      if (sessionStorage.getItem('sessionExpired')) {
        sessionStorage.removeItem('sessionExpired');
        toast.info('Your session expired. Please sign in again.', { toastId: 'session-expired' });
      }
    } catch (_) {
      // storage unavailable
    }
  }, []);

  // Staff360 sign-in sent the user back here: say why (the server only passes a code).
  useEffect(() => {
    const reason = searchParams.get('xauth_error');
    if (!reason) return;
    showErrorToast(
      reason === 'no_access'
        ? { title: 'No access', detail: 'You do not have access to MX File Monitor. Please contact your administrator.' }
        : { title: 'Staff360 sign-in failed', detail: 'Something went wrong while signing you in with Staff360. Please try again.' },
    );
    const url = new URL(window.location.href);
    url.searchParams.delete('xauth_error');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, [searchParams]);
  const [themeKey, setThemeKey] = useState(() => {
    const requested = searchParams.get('theme');
    return requested && THEMES[requested] ? requested : 'light';
  });
  const t = THEMES[themeKey];

  useEffect(() => {
    const jwtToken = String(searchParams.get('authToken') || '').trim();
    const xauthToken = String(searchParams.get('token') || '').trim();

    if (!jwtToken && !xauthToken) {
      return;
    }

    const finalizeLogin = async () => {
      setLoading(true);
      dismissErrorToast();
      try {
        if (jwtToken) {
          const userRaw = searchParams.get('user');
          let user = null;
          if (userRaw) {
            try {
              user = JSON.parse(userRaw);
            } catch (_) {
              user = null;
            }
          }

          setAuthSession(jwtToken, user);
          setSuccess(true);
          router.replace(redirectTarget);
          return;
        }

        const data = await requestJson('GET', `/xauth/callback?token=${encodeURIComponent(xauthToken)}`, undefined, { requireToken: true });
        setAuthSession(data.token, data.user);
        setSuccess(true);
        toast.success('Signed in with Staff360. Opening your dashboard…');
        router.replace(redirectTarget);
      } catch (failure) {
        showErrorToast(await explainFailure(failure, 'XAuth sign-in failed'));
      } finally {
        setLoading(false);
      }
    };

    finalizeLogin();
  }, [router, searchParams]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissErrorToast();

    if (!form.usernameOrEmail.trim() || !form.password) {
      showErrorToast({
        title: 'Missing details',
        detail: 'Enter your username or email and your password.',
      });
      return;
    }

    setLoading(true);
    try {
      const data = await requestJson('POST', '/auth/login', form, { requireToken: true });
      setAuthSession(data.token, data.user);
      setSuccess(true);
      toast.success(`Welcome back${data.user?.fullName ? `, ${data.user.fullName.split(' ')[0]}` : ''}! Opening your dashboard…`);
      router.replace(redirectTarget);
    } catch (failure) {
      showErrorToast(await explainFailure(failure, 'Sign-in failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleXAuthLogin = () => {
    if (!API_BASE_URL) {
      showErrorToast(MISSING_API_URL_ERROR);
      return;
    }

    setXauthLoading(true);
    console.log('[XAUTH CLIENT] Redirecting user to XAuth initiate endpoint', {
      apiBaseUrl: API_BASE_URL,
    });
    window.location.href = `${API_BASE_URL}/xauth/login`;
  };

  const detectCapsLock = (event) => {
    if (typeof event.getModifierState === 'function') {
      setCapsLockOn(event.getModifierState('CapsLock'));
    }
  };

  // Soft spotlight that follows the cursor across the card.
  const handleCardMove = (event) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    card.style.setProperty('--my', `${event.clientY - rect.top}px`);
  };

  const busy = loading || xauthLoading || success;

  const storyMuted = t.storyDark ? 'text-white/60' : 'text-[#5b6478]';
  const sideMuted = t.sideDark ? 'text-white/60' : 'text-[#667085]';

  return (
    <div className={`relative min-h-screen overflow-hidden ${t.root}`}>
      {/* ─────────── Backdrop ─────────── */}
      <div className="pointer-events-none absolute inset-0">
        <div className={`absolute inset-0 ${t.base}`} />
        {t.blobs[0] ? <div className={`lx-blob lx-blob-a absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full blur-[110px] ${t.blobs[0]}`} /> : null}
        {t.blobs[1] ? <div className={`lx-blob lx-blob-b absolute -bottom-48 left-1/3 h-[30rem] w-[30rem] rounded-full blur-[120px] ${t.blobs[1]}`} /> : null}
        {t.blobs[2] ? <div className={`lx-blob lx-blob-c absolute -right-32 top-1/4 h-[26rem] w-[26rem] rounded-full blur-[110px] ${t.blobs[2]}`} /> : null}
        {t.grid ? <div className={`absolute inset-0 ${t.grid}`} /> : null}
      </div>

      <div className="relative grid min-h-screen lg:grid-cols-[1.12fr_1fr]">
        {/* ─────────── Story side ─────────── */}
        <section className={`relative hidden overflow-hidden lg:flex lg:items-center ${t.leftPanel}`}>
          {t.leftPanel ? <div className="lx-grid pointer-events-none absolute inset-0" /> : null}
          <div className="relative ml-auto w-full max-w-2xl px-12 py-12 xl:px-16">
            <div className="lx-rise flex items-center gap-3" style={{ animationDelay: '40ms' }}>
              <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${t.storyDark ? 'bg-white/10 ring-1 ring-white/20 backdrop-blur' : 'bg-[#000083] text-white shadow-[0_10px_20px_-10px_rgba(0,0,131,0.6)]'}`}>
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">MX File Monitor</p>
                <p className={`text-xs ${t.storyDark ? 'text-white/50' : 'text-[#667085]'}`}>MT / MX outgoing payments</p>
              </div>
            </div>

            <p
              className={`lx-rise mt-10 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium backdrop-blur ${t.storyDark ? 'border-white/15 bg-white/5 text-white/75' : 'border-[#000083]/10 bg-white/70 text-[#344054]'}`}
              style={{ animationDelay: '100ms' }}
            >
              <span className="relative flex h-2 w-2">
                <span className="lx-ping absolute inline-flex h-full w-full rounded-full bg-[#14b8a6]" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#14b8a6]" />
              </span>
              ISO 20022 migration ready
            </p>

            <h1 className="lx-rise mt-5 max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight xl:text-[56px]" style={{ animationDelay: '160ms' }}>
              From MT to MX,{' '}
              <span className={t.storyDark ? 'lx-gradient-text' : 'lx-gradient-text-ink'}>nothing slips through.</span>
            </h1>
            <p className={`lx-rise mt-5 max-w-lg text-base leading-7 ${storyMuted}`} style={{ animationDelay: '230ms' }}>
              Track every outgoing SWIFT file as it&apos;s picked up, translated, printed and archived.
            </p>

            <div className="lx-rise mt-8" style={{ animationDelay: '300ms' }}>
              <MessageTranslator solid={!t.storyDark} />
            </div>
          </div>
        </section>

        {/* ─────────── Sign-in side ─────────── */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-[440px]">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${t.sideDark ? 'bg-white/10 ring-1 ring-white/20' : 'bg-[#000083] text-white'}`}>
                <FileText className="h-5 w-5" />
              </div>
              <p className="text-lg font-semibold">MX File Monitor</p>
            </div>

            <div className="lx-rise relative" style={{ animationDelay: '120ms' }}>
              <div className={`lx-halo pointer-events-none absolute -inset-6 rounded-2xl blur-2xl ${t.sideDark ? 'opacity-70' : 'opacity-40'}`} />
              <div className={`relative rounded-xl p-px ${t.sideDark ? 'lx-border' : 'lx-border-soft'}`}>
                <div
                  ref={cardRef}
                  onMouseMove={handleCardMove}
                  className="lx-card relative overflow-hidden rounded-[calc(0.75rem-1px)] bg-white px-7 py-9 text-[#0b1435] sm:px-10"
                >
                  <p className="text-sm font-medium text-[#000083]" suppressHydrationWarning>
                    {greeting} 👋
                  </p>
                  <h2 className="mt-1 text-[30px] font-semibold tracking-tight">Sign in</h2>
                  <p className="mt-1 text-sm text-[#667085]">Welcome back. Let&apos;s check on today&apos;s files.</p>

                  <form className="relative mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
                    <div>
                      <label htmlFor="usernameOrEmail" className="mb-1.5 block text-sm font-medium text-[#344054]">
                        Username or email
                      </label>
                      <div className="lx-field">
                        <User className="lx-field-icon h-4 w-4 shrink-0" />
                        <input suppressHydrationWarning
                          id="usernameOrEmail"
                          type="text"
                          name="usernameOrEmail"
                          autoComplete="username"
                          placeholder="you@bank.com or username"
                          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                          value={form.usernameOrEmail}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between">
                        <label htmlFor="password" className="text-sm font-medium text-[#344054]">
                          Password
                        </label>
                        <Link href="/forgot-password" className="text-xs font-semibold text-[#000083] hover:underline">
                          Forgot password?
                        </Link>
                      </div>
                      <div className="lx-field">
                        <Lock className="lx-field-icon h-4 w-4 shrink-0" />
                        <input suppressHydrationWarning
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                          value={form.password}
                          onChange={handleChange}
                          onKeyDown={detectCapsLock}
                          onKeyUp={detectCapsLock}
                          onBlur={() => setCapsLockOn(false)}
                          required
                        />
                        <button suppressHydrationWarning
                          type="button"
                          onClick={() => setShowPassword((current) => !current)}
                          className="rounded-md p-1.5 text-[#98a2b3] transition-colors hover:bg-[#eef1fb] hover:text-[#000083]"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {capsLockOn ? (
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Caps Lock is on
                        </p>
                      ) : null}
                    </div>

                    <button suppressHydrationWarning
                      type="submit"
                      disabled={busy}
                      className={`lx-primary group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-md text-sm font-semibold text-white transition-all duration-300 active:scale-[0.99] disabled:cursor-not-allowed`}
                    >
                      <span className="lx-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" />
                      {loading || success ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Signing in…
                        </>
                      ) : (
                        <>
                          Sign in
                          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center gap-3 text-xs text-[#98a2b3]">
                      <span className="h-px flex-1 bg-[#eaecf2]" />
                      or continue with
                      <span className="h-px flex-1 bg-[#eaecf2]" />
                    </div>

                    <button suppressHydrationWarning
                      type="button"
                      disabled={busy}
                      onClick={handleXAuthLogin}
                      className="group inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-md border border-[#dfe3ee] bg-white text-sm font-semibold text-[#0b1435] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#000083]/30 hover:shadow-[0_10px_24px_-14px_rgba(0,0,131,0.45)] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {xauthLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#000083]" /> Redirecting to XAuth…
                        </>
                      ) : (
                        <>
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#000083]/8 text-[#000083] transition-colors group-hover:bg-[#000083] group-hover:text-white">
                            <ShieldCheck className="h-3.5 w-3.5" />
                          </span>
                          Staff360 (XAuth)
                        </>
                      )}
                    </button>
                  </form>
                </div>
              </div>
            </div>

            <p className={`lx-rise mt-7 text-center text-sm ${sideMuted}`} style={{ animationDelay: '220ms' }}>
              Don&apos;t have an account?{' '}
              <Link href="/signup" className={`font-semibold underline-offset-4 hover:underline ${t.sideDark ? 'text-white' : 'text-[#000083]'}`}>
                Create one
              </Link>
            </p>
            <p className={`mt-3 flex items-center justify-center gap-1.5 text-[11px] ${t.sideDark ? 'text-white/40' : 'text-[#98a2b3]'}`}>
              <ShieldCheck className="h-3 w-3" /> Protected system · Authorised users only
            </p>
          </div>
        </section>
      </div>

      {/* Temporary theme switcher for choosing a look */}
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-full bg-white/95 p-1 text-xs text-[#0b1435] shadow-[0_10px_30px_-10px_rgba(0,0,40,0.5)] ring-1 ring-black/5">
        <span className="px-2 font-medium text-[#667085]">Preview</span>
        {Object.entries(THEMES).map(([key, theme]) => (
          <button suppressHydrationWarning
            key={key}
            type="button"
            onClick={() => setThemeKey(key)}
            className={`rounded-full px-3 py-1.5 font-semibold transition-colors ${themeKey === key ? 'bg-[#000083] text-white' : 'hover:bg-[#eef1fb]'}`}
          >
            {theme.label}
          </button>
        ))}
      </div>

      <style jsx global>{`
        .lx-grid {
          background-image:
            linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
          background-size: 56px 56px;
          mask-image: radial-gradient(ellipse at 30% 40%, black 10%, transparent 70%);
        }
        .lx-grid-ink {
          background-image:
            linear-gradient(rgba(0, 0, 131, 0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0, 0, 131, 0.05) 1px, transparent 1px);
          background-size: 56px 56px;
          mask-image: radial-gradient(ellipse at 30% 40%, black 10%, transparent 70%);
        }
        .lx-gradient-text-ink {
          background: linear-gradient(90deg, #000083, #0d9488, #000083);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: lxSheen 6s linear infinite;
        }
        .lx-border-soft {
          background: linear-gradient(140deg, rgba(0, 0, 131, 0.18), rgba(20, 184, 166, 0.25) 45%, rgba(0, 0, 131, 0.08));
          box-shadow: 0 30px 60px -30px rgba(0, 0, 80, 0.35);
        }
        .lx-blob { will-change: transform; }
        .lx-blob-a { animation: lxDriftA 18s ease-in-out infinite; }
        .lx-blob-b { animation: lxDriftB 22s ease-in-out infinite; }
        .lx-blob-c { animation: lxDriftC 20s ease-in-out infinite; }

        .lx-gradient-text {
          background: linear-gradient(90deg, #a5c0ff, #5eead4, #a5c0ff);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: lxSheen 6s linear infinite;
        }

        .lx-halo {
          background: radial-gradient(closest-side, rgba(94, 234, 212, 0.35), rgba(58, 91, 255, 0.25), transparent);
        }
        .lx-border {
          background: linear-gradient(140deg, rgba(165, 192, 255, 0.9), rgba(94, 234, 212, 0.6) 40%, rgba(255, 255, 255, 0.15) 70%, rgba(165, 192, 255, 0.7));
          box-shadow: 0 40px 80px -30px rgba(0, 0, 40, 0.8);
        }
        .lx-card::before {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: 0;
          transition: opacity 300ms ease;
          background: radial-gradient(320px circle at var(--mx, 50%) var(--my, 0%), rgba(0, 0, 131, 0.06), transparent 70%);
        }
        .lx-card:hover::before { opacity: 1; }

        .lx-field {
          display: flex;
          align-items: center;
          gap: 0.625rem;
          height: 3rem;
          padding: 0 0.5rem 0 0.875rem;
          border-radius: 0.375rem;
          border: 1px solid #dfe3ee;
          background: #f8f9fd;
          color: #0b1435;
          transition: border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease;
        }
        .lx-field:hover { border-color: #c5cce0; }
        .lx-field:focus-within {
          border-color: #000083;
          background: #fff;
          box-shadow: 0 0 0 4px rgba(0, 0, 131, 0.1);
        }
        .lx-field-icon { color: #98a2b3; transition: color 180ms ease; }
        .lx-field:focus-within .lx-field-icon { color: #000083; }

        .lx-primary {
          background: linear-gradient(135deg, #1b2bd6 0%, #000083 55%, #00005c 100%);
          box-shadow: 0 14px 28px -14px rgba(0, 0, 131, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.18);
        }
        .lx-primary:not(:disabled):hover {
          transform: translateY(-1px);
          box-shadow: 0 20px 34px -14px rgba(0, 0, 131, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.22);
        }
        .lx-primary:disabled { opacity: 0.85; }
        .lx-primary-success {
          background: linear-gradient(135deg, #14b8a6, #0f766e);
          opacity: 1 !important;
        }
        .lx-shine {
          background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.28), transparent);
          transform: skewX(-20deg);
          transition: left 700ms ease;
        }
        .group:hover .lx-shine { left: 125%; }

        .lx-rise {
          opacity: 0;
          transform: translateY(14px);
          animation: lxRise 700ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .lx-shake { animation: lxShake 380ms ease-in-out; }
        .lx-pop { animation: lxPop 400ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        .lx-ping { animation: lxPing 1.8s cubic-bezier(0, 0, 0.2, 1) infinite; }

        .lx-mono {
          font-family: ui-monospace, 'Cascadia Code', Consolas, 'Courier New', monospace;
        }
        .lx-row {
          transition: background-color 400ms ease, color 400ms ease, border-color 400ms ease;
          border-left: 2px solid transparent;
        }
        .lx-row-active {
          background: rgba(94, 234, 212, 0.1);
          border-left-color: #5eead4;
          color: #fff;
        }
        .lx-row-active-mx {
          background: rgba(165, 192, 255, 0.12);
          border-left-color: #a5c0ff;
          color: #fff;
        }
        .lx-arrow { animation: lxNudge 1.6s ease-in-out infinite; }

        @keyframes lxDriftA { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(80px, 60px); } }
        @keyframes lxDriftB { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-70px, -50px); } }
        @keyframes lxDriftC { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-50px, 70px); } }
        @keyframes lxSheen { to { background-position: 200% center; } }
        @keyframes lxRise { to { opacity: 1; transform: translateY(0); } }
        @keyframes lxShake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-5px); }
          40%, 80% { transform: translateX(5px); }
        }
        @keyframes lxPop { from { transform: scale(0.3); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        @keyframes lxPing { 75%, 100% { transform: scale(2.2); opacity: 0; } }
        @keyframes lxNudge { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(3px); } }

        @media (prefers-reduced-motion: reduce) {
          .lx-blob, .lx-gradient-text, .lx-gradient-text-ink, .lx-rise, .lx-shake, .lx-pop, .lx-ping, .lx-arrow {
            animation: none;
            opacity: 1;
            transform: none;
          }
        }
      `}</style>
    </div>
  );
}

const FIELD_MAP = [
  { tag: 'Reference', mt: ':20:REF2026104817', mx: '<MsgId>REF2026104817</MsgId>' },
  { tag: 'Amount', mt: ':32A:261028USD125000,00', mx: '<IntrBkSttlmAmt Ccy="USD">125000.00</IntrBkSttlmAmt>' },
  { tag: 'Debtor', mt: ':50K:/0012345678 ACME TRADING LTD', mx: '<Dbtr><Nm>ACME TRADING LTD</Nm></Dbtr>' },
  { tag: 'Creditor', mt: ':59:/9876543210 GLOBEX INC', mx: '<Cdtr><Nm>GLOBEX INC</Nm></Cdtr>' },
];

// Live MT103 → pacs.008 field mapping that cycles through each field.
function MessageTranslator({ solid = false }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActive((current) => (current + 1) % FIELD_MAP.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className={`max-w-xl overflow-hidden rounded-lg border shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)] backdrop-blur-md ${solid ? 'border-[#000083]/20 bg-[#0b1240]' : 'border-white/12 bg-white/[0.04]'}`}>
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
        </div>
        <span className="text-[11px] font-medium text-white/45">Live translation preview</span>
      </div>

      <div className="p-4">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
          <span className="text-[#5eead4]">MT103 · FIN</span>
          <span className="text-white/35">source</span>
        </div>
        <div className="lx-mono mt-2 space-y-0.5 text-[12px] text-white/45">
          {FIELD_MAP.map((field, index) => (
            <div key={field.mt} className={`lx-row truncate rounded-r-md px-2.5 py-1 ${index === active ? 'lx-row-active' : ''}`}>
              {field.mt}
            </div>
          ))}
        </div>

        <div className="my-3 flex items-center gap-3">
          <span className="h-px flex-1 bg-linear-to-r from-transparent to-white/15" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/70">
            <ArrowDown className="lx-arrow h-3 w-3 text-[#5eead4]" />
            Mapping <span className="text-white">{FIELD_MAP[active].tag}</span>
          </span>
          <span className="h-px flex-1 bg-linear-to-l from-transparent to-white/15" />
        </div>

        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
          <span className="text-[#a5c0ff]">pacs.008.001.08 · XML</span>
          <span className="text-white/35">output</span>
        </div>
        <div className="lx-mono mt-2 space-y-0.5 text-[12px] text-white/45">
          {FIELD_MAP.map((field, index) => (
            <div key={field.mx} className={`lx-row truncate rounded-r-md px-2.5 py-1 ${index === active ? 'lx-row-active-mx' : ''}`}>
              {field.mx}
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-1.5">
          {FIELD_MAP.map((field, index) => (
            <span
              key={field.tag}
              className={`h-1 rounded-full transition-all duration-500 ${index === active ? 'w-6 bg-[#5eead4]' : 'w-2 bg-white/20'}`}
            />
          ))}
          <span className="ml-auto text-[11px] text-white/40">
            Field {active + 1} of {FIELD_MAP.length}
          </span>
        </div>
      </div>
    </div>
  );
}
