'use client';

import { useState } from 'react';
import { toast } from 'react-toastify';
import { Check, Copy } from 'lucide-react';
import { API_BASE_URL } from './api';

// ─────────── Error handling ───────────

export const ERROR_TOAST_ID = 'login-error';

export const MISSING_API_URL_ERROR = {
  title: 'API address not configured',
  detail: 'NEXT_PUBLIC_API_BASE_URL is missing from CLIENT/.env.local. Add it and restart the dev server.',
  technical: 'API_BASE_URL is undefined',
};

class HttpError extends Error {
  constructor(message, { status, statusText, method, path, body }) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.statusText = statusText;
    this.method = method;
    this.path = path;
    this.body = body;
  }
}

// fetch + JSON parsing that keeps the request details for error messages.
export async function requestJson(method, path, payload, { requireToken = false } = {}) {
  if (!API_BASE_URL) {
    throw Object.assign(new Error('API base URL is not configured'), { missingApiUrl: true });
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: payload ? { 'Content-Type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    });
  } catch (networkError) {
    throw Object.assign(networkError, { network: true, method, path });
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = null;
  }

  if (!response.ok) {
    const serverMessage = data?.errorMessage || data?.message || data?.error;
    throw new HttpError(serverMessage || `The server returned HTTP ${response.status} ${response.statusText}`.trim(), {
      status: response.status,
      statusText: response.statusText,
      method,
      path,
      body: text.slice(0, 300),
    });
  }

  if (requireToken && (!data || !data.token)) {
    throw new HttpError('The server responded OK but did not return a session token.', {
      status: response.status,
      statusText: response.statusText,
      method,
      path,
      body: text.slice(0, 300),
    });
  }

  return data || {};
}

// After a network failure, check whether the server is up at all.
// An opaque no-cors request succeeds if the server answers, so a failure
// with CORS but success without it means CORS is blocking this origin.
async function probeServer() {
  try {
    await fetch(API_BASE_URL, { mode: 'no-cors', cache: 'no-store' });
    return 'reachable';
  } catch (_) {
    return 'unreachable';
  }
}

export async function explainFailure(failure, fallbackTitle) {
  if (failure?.missingApiUrl) {
    return MISSING_API_URL_ERROR;
  }

  const route = failure?.method ? `${failure.method} ${failure.path}` : '';

  const viaProxy = typeof API_BASE_URL === 'string' && API_BASE_URL.startsWith('/');

  if (failure?.network) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const technical = `${failure.name}: ${failure.message} · ${route} · ${API_BASE_URL}`;

    if (viaProxy) {
      return {
        title: "Can't reach the app server",
        detail: `The request to ${origin}${API_BASE_URL} got no response. Make sure the Next.js dev server is still running.`,
        technical,
      };
    }

    if ((await probeServer()) === 'reachable') {
      return {
        title: 'Request blocked by CORS',
        detail: `The server at ${API_BASE_URL} is running but doesn't allow requests from ${origin}. Add ${origin} to CORS_ORIGINS in SERVER/.env and restart the server.`,
        technical,
      };
    }

    return {
      title: "Can't reach the server",
      detail: `No response from ${API_BASE_URL}. Check that the backend is running and that the address and port in CLIENT/.env.local are correct.`,
      technical,
    };
  }

  if (failure instanceof HttpError) {
    const technical = `${route} → HTTP ${failure.status} ${failure.statusText || ''}`.trim() + (failure.body ? ` · ${failure.body}` : '');
    let title = fallbackTitle;
    if (failure.status === 401 || failure.status === 403) title = 'Request rejected';
    else if (failure.status === 404) title = 'Endpoint not found';
    else if (failure.status >= 500) title = 'Server error';
    let detail = failure.message;
    if (viaProxy && failure.status >= 500 && /^(Internal Server Error|The server returned HTTP 5)/.test(detail)) {
      detail = 'The backend (BACKEND_URL in CLIENT/.env.local) may be down or unreachable, or it hit an error. Check that it is running.';
    }
    return { title, detail, technical };
  }

  return {
    title: fallbackTitle,
    detail: failure?.message || 'Something went wrong.',
    technical: failure?.name ? `${failure.name}: ${failure.message}` : undefined,
  };
}

export function showErrorToast(info) {
  const options = { type: 'error', autoClose: 10000, closeOnClick: false };
  const render = <ErrorToastContent {...info} />;
  // Reuse one error toast so repeated failures update it instead of stacking.
  if (toast.isActive(ERROR_TOAST_ID)) {
    toast.update(ERROR_TOAST_ID, { render, ...options });
  } else {
    toast(render, { toastId: ERROR_TOAST_ID, ...options });
  }
}

export function dismissErrorToast() {
  toast.dismiss(ERROR_TOAST_ID);
}

function ErrorToastContent({ title, detail, technical }) {
  const [copied, setCopied] = useState(false);

  const copyDetails = async (event) => {
    event.stopPropagation();
    try {
      await navigator.clipboard.writeText([title, detail, technical].filter(Boolean).join('\n'));
      setCopied(true);
    } catch (_) {
      setCopied(false);
    }
  };

  return (
    <div role="alert" className="min-w-0 pr-1">
      <p className="text-sm font-semibold text-[#0b1435]">{title}</p>
      {detail ? <p className="mt-1 text-[13px] leading-5 text-[#475467]">{detail}</p> : null}
      {technical ? (
        <p className="mt-2 break-all rounded-lg bg-[#f5f6fa] px-2.5 py-1.5 font-[ui-monospace,Consolas,monospace] text-[11px] leading-4 text-[#667085]">
          {technical}
        </p>
      ) : null}
      <button
        type="button"
        onClick={copyDetails}
        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#000083] hover:underline"
      >
        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
        {copied ? 'Copied' : 'Copy details'}
      </button>
    </div>
  );
}
