'use client';

// "Restart app" from the user menu: restarts the server and/or website (running under PM2)
// and waits until they're back, then reloads the page.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-toastify';
import { AlertTriangle, CheckCircle2, Globe, RefreshCw, Server, X } from 'lucide-react';
import { API_BASE_URL, authFetch } from '../../lib/api';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const since = (iso) => {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(s / 86400)} days`;
};

const OPTIONS = [
  { target: 'all', icon: RefreshCw, title: 'Restart everything', text: 'Server and website. Use this if the app feels stuck. About 30 seconds.' },
  { target: 'server', icon: Server, title: 'Restart the server only', text: 'Reconnects to the database and restarts the folder watchers. About 10 seconds.' },
  { target: 'website', icon: Globe, title: 'Restart the website only', text: 'Reloads the web pages. File processing keeps running.' },
];

export default function RestartDialog({ open, onClose }) {
  const [runtime, setRuntime] = useState(null);
  const [runtimeError, setRuntimeError] = useState('');
  const [phase, setPhase] = useState('choose'); // choose | working | done | failed
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setPhase('choose');
    setMessage('');
    setRuntime(null);
    setRuntimeError('');
    authFetch(`${API_BASE_URL}/system/runtime`, { cache: 'no-store' })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
        setRuntime(body.data);
      })
      .catch((e) => setRuntimeError(e.message || 'The server did not answer.'));
  }, [open]);

  useEffect(() => {
    if (!open || phase === 'working') return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, onClose]);

  const waitForServer = async (oldStartedAt, deadline) => {
    while (Date.now() < deadline) {
      await sleep(1500);
      try {
        const r = await authFetch(`${API_BASE_URL}/system/runtime`, { cache: 'no-store' });
        if (r.ok) {
          const { data } = await r.json();
          if (data?.startedAt && data.startedAt !== oldStartedAt) return true;
        }
      } catch (_) {
        /* still restarting */
      }
    }
    return false;
  };

  const waitForWebsite = async (deadline) => {
    await sleep(4000); // give it time to go down first
    while (Date.now() < deadline) {
      try {
        const r = await fetch(`/login?ping=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) return true;
      } catch (_) {
        /* still restarting */
      }
      await sleep(1500);
    }
    return false;
  };

  const restart = async (target) => {
    setPhase('working');
    setMessage(target === 'website' ? 'Restarting the website…' : target === 'server' ? 'Restarting the server…' : 'Restarting the server and the website…');
    try {
      const r = await authFetch(`${API_BASE_URL}/system/restart`, { method: 'POST', body: JSON.stringify({ target }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      const deadline = Date.now() + 120000;
      const serverOk = target === 'website' ? true : await waitForServer(body.data?.serverStartedAt, deadline);
      const siteOk = target === 'server' ? true : await waitForWebsite(deadline);
      if (!serverOk || !siteOk) {
        throw new Error(
          `${!serverOk ? 'The server' : 'The website'} hasn't come back after 2 minutes. On the server PC, double-click "View Logs.bat" to see why, or "Restart MX Monitor.bat".`,
        );
      }
      setPhase('done');
      setMessage('Back up and running. Reloading the page…');
      setTimeout(() => window.location.reload(), 1200);
    } catch (e) {
      setPhase('failed');
      setMessage(e.message || 'Restart failed.');
      toast.error(`Restart failed: ${e.message}`, { autoClose: 12000 });
    }
  };

  if (!open || typeof document === 'undefined') return null;
  const canRestart = runtime?.managedByPm2;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Restart the app">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40" onClick={() => phase !== 'working' && onClose()} />
      <div className="relative w-full max-w-md overflow-hidden rounded-lg bg-white shadow-2xl [animation:dropdown-pop_.14s_ease-out]">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Restart the app</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {runtime
                ? runtime.managedByPm2
                  ? `Running as a background service · server up for ${since(runtime.startedAt)}`
                  : 'Running from VS Code / a terminal'
                : runtimeError
                  ? 'The server is not answering'
                  : 'Checking…'}
            </p>
          </div>
          {phase !== 'working' ? (
            <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <div className="p-5">
          {phase === 'choose' ? (
            runtimeError || (runtime && !canRestart) ? (
              <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  {runtimeError ? (
                    <p>
                      Couldn&apos;t reach the server ({runtimeError}). If it runs as a background service it restarts by itself; otherwise, on the server PC
                      double-click <b>Restart MX Monitor.bat</b>.
                    </p>
                  ) : (
                    <p>
                      Restarting from here needs the app to run as a background service. On the server PC, stop the <b>npm run dev</b> windows and double-click{' '}
                      <b>Start MX Monitor.bat</b> once. After that, this button works and you won&apos;t need VS Code to keep it running.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {OPTIONS.map((o) => (
                  <button
                    key={o.target}
                    type="button"
                    disabled={!runtime}
                    onClick={() => restart(o.target)}
                    className="flex w-full items-start gap-3 rounded-md border border-slate-200 p-3 text-left transition hover:border-[#000083]/40 hover:bg-[#f7f8fd] disabled:opacity-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
                      <o.icon className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{o.title}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{o.text}</span>
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="flex flex-col items-center py-6 text-center">
              {phase === 'working' ? (
                <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-[#000083] border-t-transparent" />
              ) : phase === 'done' ? (
                <CheckCircle2 className="h-9 w-9 text-emerald-500" />
              ) : (
                <AlertTriangle className="h-9 w-9 text-rose-500" />
              )}
              <p className="mt-3 text-sm font-medium text-slate-800">{message}</p>
              {phase === 'working' ? <p className="mt-1 text-xs text-slate-500">Please keep this page open.</p> : null}
              {phase === 'failed' ? (
                <button type="button" onClick={() => setPhase('choose')} className="mt-4 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  Back
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
