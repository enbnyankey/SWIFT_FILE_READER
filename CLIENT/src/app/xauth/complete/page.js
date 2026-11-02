"use client";

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { API_BASE_URL, setAuthSession } from '../../../lib/api';

export default function XAuthCompletePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [message, setMessage] = useState('Finishing XAuth sign in...');

  useEffect(() => {
    const authToken = String(
      searchParams.get('token') ||
      searchParams.get('authToken') ||
      searchParams.get('xauthToken') ||
      searchParams.get('xauth_token') ||
      ''
    ).trim();
    const userRaw = searchParams.get('user') || searchParams.get('userPayload');
    const exchangeComplete = searchParams.get('xauth_exchange') === 'complete';

    console.log('[XAUTH CLIENT] /xauth/complete loaded', {
      hasAuthToken: Boolean(authToken),
      tokenLength: authToken.length,
      hasUserPayload: Boolean(userRaw),
      exchangeComplete,
    });

    if (!authToken) {
      console.log('[XAUTH CLIENT] Missing authToken on callback route');
      setMessage('Missing authentication token. Returning to login...');
      router.replace('/login?xauth_error=missing_token');
      return;
    }

    if (!exchangeComplete) {
      const backendBaseUrl = (API_BASE_URL || '/backend').replace(/\/$/, '');
      const exchangeUrl = new URL(`${backendBaseUrl}/xauth/callback`, window.location.origin);
      exchangeUrl.searchParams.set('token', authToken);

      console.log('[XAUTH CLIENT] Exchanging XAuth token with backend', {
        exchangeUrl: exchangeUrl.toString(),
      });

      setMessage('Completing sign in with the MXTRANSFER server...');
      window.location.replace(exchangeUrl.toString());
      return;
    }

    let user = null;
    if (userRaw) {
      try {
        user = JSON.parse(userRaw);
      } catch (error) {
        console.log('[XAUTH CLIENT] Failed to parse user payload', error);
      }
    }

    console.log('[XAUTH CLIENT] Persisting session and redirecting to dashboard', {
      user,
    });

    setAuthSession(authToken, user);
    setMessage('Login successful. Redirecting to dashboard...');
    router.replace('/');
  }, [router, searchParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f6fb] px-6 text-[#111d35]">
      <div className="max-w-md rounded-lg border border-[#d9e3f5] bg-white px-6 py-8 shadow-[0_20px_60px_-30px_rgba(18,62,177,0.25)]">
        <h1 className="text-2xl font-semibold">Staff360 XAuth</h1>
        <p className="mt-2 text-sm text-[#5f6677]">{message}</p>
      </div>
    </main>
  );
}