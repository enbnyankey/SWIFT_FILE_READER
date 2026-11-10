"use client";

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'react-toastify';
import { ArrowLeft, ArrowRight, FileText, KeyRound, Loader2, Mail, MailCheck, ShieldCheck } from 'lucide-react';
import { dismissErrorToast, explainFailure, requestJson, showErrorToast } from '../../lib/apiErrors';
import '../auth-theme.css';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const STEPS = [
  { icon: Mail, title: 'Enter your email', text: 'Use the address linked to your MX File Monitor account.' },
  { icon: MailCheck, title: 'Check your inbox', text: 'If the account exists, we send you a secure reset link.' },
  { icon: KeyRound, title: 'Choose a new password', text: 'Follow the link and set a new password to sign back in.' },
];

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    dismissErrorToast();

    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      showErrorToast({
        title: 'Check the email address',
        detail: trimmed ? `"${trimmed}" doesn't look like a valid email address.` : 'Enter the email address linked to your account.',
      });
      return;
    }

    setLoading(true);
    try {
      const data = await requestJson('POST', '/auth/forgot-password', { email: trimmed });
      const message = data.message || 'If an account exists for this email, a reset link has been sent.';
      setSentTo(trimmed);
      setSentMessage(message);
      toast.success('Reset link sent. Check your inbox.');
    } catch (failure) {
      showErrorToast(await explainFailure(failure, "Couldn't send reset email"));
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setSentTo('');
    setSentMessage('');
  };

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

      <div className="relative grid min-h-screen lg:grid-cols-[1.12fr_1fr]">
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

            <h1 className="lx-rise mt-12 max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight xl:text-[56px]" style={{ animationDelay: '120ms' }}>
              Locked out?{' '}
              <span className="lx-gradient-text-ink">Let&apos;s get you back in.</span>
            </h1>
            <p className="lx-rise mt-5 max-w-lg text-base leading-7 text-[#5b6478]" style={{ animationDelay: '200ms' }}>
              Resetting your password takes less than a minute.
            </p>

            <ol className="lx-rise mt-10 max-w-lg space-y-3" style={{ animationDelay: '280ms' }}>
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                const done = Boolean(sentTo) && index < 2;
                const current = sentTo ? index === 1 : index === 0;
                return (
                  <li
                    key={step.title}
                    className={`flex items-start gap-4 rounded-lg border p-4 backdrop-blur transition-all duration-500 ${current ? 'border-[#000083]/20 bg-white shadow-[0_16px_30px_-20px_rgba(0,0,131,0.45)]' : 'border-white/60 bg-white/50'}`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors duration-500 ${done ? 'bg-[#14b8a6] text-white' : current ? 'bg-[#000083] text-white' : 'bg-[#eef1fb] text-[#000083]'}`}>
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">
                        <span className="mr-1.5 text-[#98a2b3]">0{index + 1}</span>
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm text-[#667085]">{step.text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* ─────────── Form side ─────────── */}
        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-[440px]">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#000083] text-white">
                <FileText className="h-5 w-5" />
              </div>
              <p className="text-lg font-semibold">MX File Monitor</p>
            </div>

            <div className="lx-rise relative" style={{ animationDelay: '120ms' }}>
              <div className="lx-halo pointer-events-none absolute -inset-6 rounded-2xl opacity-40 blur-2xl" />
              <div className="lx-border-soft relative rounded-xl p-px">
                <div className="relative overflow-hidden rounded-[calc(0.75rem-1px)] bg-white px-7 py-9 sm:px-10">
                  <Link href="/login" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#000083]">
                    <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" /> Back to sign in
                  </Link>

                  {sentTo ? (
                    <div key="sent" className="lx-fade mt-6 text-center">
                      <span className="lx-pop mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-[#14b8a6]/10 text-[#0d9488]">
                        <MailCheck className="h-7 w-7" />
                      </span>
                      <h2 className="mt-5 text-[26px] font-semibold tracking-tight">Check your inbox</h2>
                      <p className="mt-2 text-sm leading-6 text-[#667085]">
                        {sentMessage}
                      </p>
                      <p className="mt-3 inline-flex max-w-full items-center gap-2 truncate rounded-full bg-[#f2f4fb] px-3 py-1.5 text-sm font-medium">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-[#000083]" />
                        <span className="truncate">{sentTo}</span>
                      </p>

                      <Link
                        href="/login"
                        className="lx-primary group relative mt-7 inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-md text-sm font-semibold text-white"
                      >
                        <span className="lx-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" />
                        Back to sign in
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                      <p className="mt-4 text-sm text-[#667085]">
                        Didn&apos;t get it? Check spam, or{' '}
                        <button suppressHydrationWarning type="button" onClick={resetForm} className="font-semibold text-[#000083] hover:underline">
                          try another email
                        </button>
                      </p>
                    </div>
                  ) : (
                    <div key="form" className="lx-fade">
                      <h2 className="mt-5 text-[30px] font-semibold tracking-tight">Forgot password?</h2>
                      <p className="mt-1 text-sm text-[#667085]">
                        Enter your email and we&apos;ll send you a link to reset it.
                      </p>

                      <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
                        <div>
                          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-[#344054]">
                            Email address
                          </label>
                          <div className="lx-field">
                            <Mail className="lx-field-icon h-4 w-4 shrink-0" />
                            <input suppressHydrationWarning
                              id="email"
                              type="email"
                              name="email"
                              autoComplete="email"
                              autoFocus
                              placeholder="you@bank.com"
                              className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#a3abbd]"
                              value={email}
                              onChange={(event) => setEmail(event.target.value)}
                              required
                            />
                          </div>
                        </div>

                        <button suppressHydrationWarning
                          type="submit"
                          disabled={loading}
                          className="lx-primary group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-md text-sm font-semibold text-white transition-all duration-300 active:scale-[0.99] disabled:cursor-not-allowed"
                        >
                          <span className="lx-shine pointer-events-none absolute inset-y-0 -left-1/2 w-1/2" />
                          {loading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" /> Sending link…
                            </>
                          ) : (
                            <>
                              Send reset link
                              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                            </>
                          )}
                        </button>
                      </form>

                      <p className="mt-6 rounded-md bg-[#f6f7fb] px-4 py-3 text-xs leading-5 text-[#667085]">
                        For security, we won&apos;t confirm whether an email is registered. If you sign in with Staff360 (XAuth), your password is managed there.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[#98a2b3]">
              <ShieldCheck className="h-3 w-3" /> Protected system · Authorised users only
            </p>
          </div>
        </section>
      </div>

    </div>
  );
}
