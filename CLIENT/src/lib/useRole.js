'use client';

// The signed-in user's role, from the server (GET /system/me), shared by every component.
// The role saved at login is used as a first guess so menus don't flicker; the server has the final say.
import { useEffect, useState } from 'react';
import { API_BASE_URL, authFetch, getAuthToken } from './api';

let cache = { token: null, role: null, isAdmin: false, checked: false };
let inflight = null;
const listeners = new Set();

const hintFromLogin = () => {
  try {
    const role = String(JSON.parse(localStorage.getItem('authUser') || 'null')?.role || '').toUpperCase();
    return role ? { role, isAdmin: role === 'ADMIN' } : null;
  } catch (_) {
    return null;
  }
};

const load = () => {
  const token = getAuthToken();
  if (cache.checked && cache.token === token) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = authFetch(`${API_BASE_URL}/system/me`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((body) => {
      const role = body?.data?.role || null;
      cache = { token, role, isAdmin: Boolean(body?.data?.isAdmin), checked: Boolean(body) };
      listeners.forEach((fn) => fn(cache));
      return cache;
    })
    .catch(() => cache)
    .finally(() => {
      inflight = null;
    });
  return inflight;
};

/** Ask the server again (e.g. after an admin changed your role). */
export const refreshRole = () => {
  cache = { ...cache, checked: false };
  return load();
};

export function useRole() {
  const [state, setState] = useState(() => {
    if (typeof window === 'undefined') return { role: null, isAdmin: false, checked: false };
    if (cache.checked && cache.token === getAuthToken()) return cache;
    const hint = hintFromLogin();
    return hint ? { ...hint, checked: false } : { role: null, isAdmin: false, checked: false };
  });
  useEffect(() => {
    listeners.add(setState);
    load().then((c) => c.checked && setState(c));
    return () => listeners.delete(setState);
  }, []);
  // VIEWER is read-only: hide what it can't do (print, reprint). The server refuses it anyway.
  return { ...state, canAct: String(state.role || '').toUpperCase() !== 'VIEWER' };
}
