"use client";

import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { API_BASE_URL } from '../../lib/api';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const tokenFromQuery = new URLSearchParams(window.location.search).get('token') || '';
    if (tokenFromQuery) {
      setToken(tokenFromQuery);
    }
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!token.trim()) {
      setError('Reset token is required');
      return;
    }

    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError('Please enter and confirm your new password');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: token.trim(),
          newPassword,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.errorMessage || 'Unable to reset password');
      }

      setMessage(data.message || 'Password updated successfully. Redirecting to login...');
      setTimeout(() => {
        router.replace('/login');
      }, 1200);
    } catch (submitError) {
      setError(submitError.message || 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f6fb] flex items-center justify-center px-6 py-12">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-30px_rgba(15,23,42,0.35)] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative overflow-hidden bg-linear-to-b from-[#2342ab] to-[#2f4fbe] px-8 py-10 text-white md:px-12 md:py-14">
          <div className="pointer-events-none absolute -left-12 top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 right-10 h-52 w-52 rounded-full bg-[#a8bcff]/20 blur-2xl" />

          <div className="mb-16 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white/20">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <span className="text-[28px] font-semibold tracking-tight text-[#b9c7ff]">MT/MX System</span>
          </div>

          <h1 className="max-w-xl text-4xl font-semibold leading-tight md:text-5xl">
            Set a new password.
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-9 text-[#c5d3ff]">
            Enter the one-time reset code from your email and choose a new password for your account.
          </p>

          <div className="mt-10 rounded-lg border border-white/20 bg-white/10 p-5 backdrop-blur-[2px]">
            <p className="text-sm text-[#d7e1ff]">
              After this is saved, you will be sent back to the login screen.
            </p>
          </div>
        </section>

        <section className="px-6 py-10 md:px-12 md:py-14 lg:px-10 xl:px-12">
          <div className="mx-auto flex w-full max-w-md flex-col justify-center">
            <div className="mb-8">
              <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-[#123eb1]">
                <ArrowLeft className="h-4 w-4" /> Back to login
              </Link>
              <h2 className="mt-4 text-4xl font-semibold text-[#111d35] md:text-5xl">Reset password</h2>
              <p className="mt-2 text-[15px] text-[#5f6677]">
                Paste your reset token and choose a new password.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-[#3d4557]">Reset Token / OTP</span>
                <input suppressHydrationWarning
                  type="text"
                  name="token"
                  placeholder="Paste token from email"
                  className="w-full rounded-md border border-[#cfd7e7] bg-[#f8faff] px-3 py-3 text-sm text-[#111d35] outline-none transition-all duration-300 placeholder:text-[#8089a0] focus:border-[#9db1e5]"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-[#3d4557]">New Password</span>
                <div className="group flex items-center gap-2 rounded-md border border-[#cfd7e7] bg-[#f8faff] px-3 py-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#b8c6e5] focus-within:border-[#9db1e5]">
                  <Lock className="h-4 w-4 text-[#7a8397]" />
                  <input suppressHydrationWarning
                    type={showPassword ? 'text' : 'password'}
                    name="newPassword"
                    placeholder="Enter new password"
                    className="w-full bg-transparent text-sm text-[#111d35] outline-none placeholder:text-[#8089a0]"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                  <button suppressHydrationWarning
                    type="button"
                    onClick={() => setShowPassword((current) => !current)}
                    className="text-[#7a8397] transition-transform duration-300 group-hover:scale-110"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1 block text-sm font-medium text-[#3d4557]">Confirm Password</span>
                <div className="group flex items-center gap-2 rounded-md border border-[#cfd7e7] bg-[#f8faff] px-3 py-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#b8c6e5] focus-within:border-[#9db1e5]">
                  <Lock className="h-4 w-4 text-[#7a8397]" />
                  <input suppressHydrationWarning
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Re-enter new password"
                    className="w-full bg-transparent text-sm text-[#111d35] outline-none placeholder:text-[#8089a0]"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                  <button suppressHydrationWarning
                    type="button"
                    onClick={() => setShowConfirmPassword((current) => !current)}
                    className="text-[#7a8397] transition-transform duration-300 group-hover:scale-110"
                    aria-label={showConfirmPassword ? 'Hide password confirmation' : 'Show password confirmation'}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {error ? <p className="text-sm text-red-600">{error}</p> : null}
              {message ? <p className="text-sm text-green-700">{message}</p> : null}

              <button suppressHydrationWarning
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center rounded-md bg-[#123eb1] px-6 py-3 text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0f3597] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {loading ? 'Saving...' : 'Update Password'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}