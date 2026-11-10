'use client';

// Setup > System: the .bat files as buttons (Start / Stop / Restart / Start with Windows / View logs).
// Talks to /runtime-control, which the WEBSITE runs - so it still works while the API server is stopped.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast as notify } from 'react-toastify';
import { AlertTriangle, FileText, Globe, Play, Power, RefreshCw, RotateCcw, ScrollText, Server, Square, X } from 'lucide-react';
import { authFetch } from '../../lib/api';
import { Button, CARD } from './ui';

const CONTROL = '/runtime-control';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const since = (iso) => {
  if (!iso) return '';
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(s / 86400)} days`;
};

const call = async (method, body) => {
  const r = await authFetch(CONTROL, { method, cache: 'no-store', ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.errorMessage || `HTTP ${r.status}`);
  return data.data;
};

function StatusPill({ app }) {
  const online = app?.status === 'online';
  const label = !app ? 'Not running as a service' : online ? 'Running' : app.status === 'stopped' ? 'Stopped' : app.status;
  const tone = !app ? 'bg-slate-100 text-slate-600' : online ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700';
  const dot = !app ? 'bg-slate-400' : online ? 'bg-emerald-500' : 'bg-red-500';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

const LOGS = [
  { key: 'server', label: 'Server' },
  { key: 'server-error', label: 'Server errors' },
  { key: 'website', label: 'Website' },
  { key: 'website-error', label: 'Website errors' },
];

function LogsModal({ onClose }) {
  const [log, setLog] = useState('server');
  const [text, setText] = useState(null);
  const [error, setError] = useState('');
  const [live, setLive] = useState(true);
  const boxRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await authFetch(`${CONTROL}?logs=${log}&lines=300`, { cache: 'no-store' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      setError('');
      setText(body.data.exists ? body.data.text || '(empty)' : null);
    } catch (e) {
      setError(e.message);
    }
  }, [log]);

  useEffect(() => {
    setText(null);
    load();
    if (!live) return undefined;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load, live]);

  useEffect(() => {
    if (boxRef.current) boxRef.current.scrollTop = boxRef.current.scrollHeight;
  }, [text]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Logs">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40" onClick={onClose} />
      <div className="relative flex h-[80vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[#000083]" />
            <h2 className="text-base font-semibold text-slate-900">Logs</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-white p-1" role="tablist">
              {LOGS.map((l) => (
                <button
                  key={l.key}
                  type="button"
                  role="tab"
                  aria-selected={log === l.key}
                  onClick={() => setLog(l.key)}
                  className={`h-7 rounded px-2.5 text-xs font-semibold ${log === l.key ? 'bg-[#000083] text-white' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} className="h-3.5 w-3.5 accent-[#000083]" />
              Live
            </label>
            <Button size="sm" icon={RefreshCw} onClick={load}>Refresh</Button>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <pre ref={boxRef} className="flex-1 overflow-auto whitespace-pre-wrap break-all bg-[#0b1020] p-4 font-[ui-monospace,Consolas,monospace] text-[12px] leading-5 text-slate-200">
          {error ? `Couldn't load the log: ${error}` : text === null ? 'No log file yet. Logs are written once the app runs as a background service (Start MX Monitor.bat).' : text}
        </pre>
      </div>
    </div>,
    document.body,
  );
}

export default function ServiceControls() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);
  const [logsOpen, setLogsOpen] = useState(false);
  const [overlay, setOverlay] = useState('');

  const load = useCallback(async () => {
    try {
      setStatus(await call('GET'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [load]);

  const waitForWebsite = async () => {
    await sleep(4000);
    for (let i = 0; i < 60; i += 1) {
      try {
        const r = await fetch(`/login?ping=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) return true;
      } catch (_) {
        /* still restarting */
      }
      await sleep(2000);
    }
    return false;
  };

  const act = async (action, label) => {
    if (action === 'stop-server' && !window.confirm('Stop the server? Files will not be moved or printed until you start it again.')) return;
    setBusy(action);
    try {
      await call('POST', { action });
      if (action === 'restart-website' || action === 'restart-all') {
        setOverlay(action === 'restart-all' ? 'Restarting the server and website…' : 'Restarting the website…');
        const ok = await waitForWebsite();
        if (ok) window.location.reload();
        else {
          setOverlay('');
          notify.error('The website has not come back after 2 minutes. On the server PC, open View Logs.bat.', { autoClose: 15000 });
        }
        return;
      }
      if (action === 'restart-server' || action === 'start-server') await sleep(2500);
      notify.success(label);
      await load();
    } catch (e) {
      notify.error(e.message, { autoClose: 12000 });
    } finally {
      setBusy(null);
    }
  };

  const server = status?.server;
  const website = status?.website;
  const ready = status?.pm2Installed && (server || website);
  const serverOnline = server?.status === 'online';

  const Row = ({ icon: Icon, title, subtitle, pill, children }) => (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-50 text-slate-600">
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            {pill}
          </div>
          {subtitle ? <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );

  const appSubtitle = (app, what) =>
    app?.status === 'online'
      ? `Up for ${since(app.startedAt)}${app.memoryMb ? ` · ${app.memoryMb} MB` : ''}${app.restarts ? ` · restarted ${app.restarts}×` : ''}`
      : app
        ? `${what} is stopped`
        : null;

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
            <Power className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Service control</h3>
            <p className="mt-0.5 max-w-xl text-sm text-slate-500">The .bat files on the server PC, as buttons: start, stop and restart the app, start it with Windows, and read the logs.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button icon={ScrollText} onClick={() => setLogsOpen(true)}>View logs</Button>
          <Button variant="primary" icon={RotateCcw} onClick={() => act('restart-all')} disabled={!ready || !website || busy !== null}>
            Restart everything
          </Button>
        </div>
      </div>

      {error ? (
        <p className="px-5 py-4 text-sm text-red-600">Couldn&apos;t read the service status: {error}</p>
      ) : !status ? (
        <p className="px-5 py-4 text-sm text-slate-400">Checking…</p>
      ) : (
        <>
          {!ready || !status.websiteUnderPm2 ? (
            <div className="mx-5 mt-4 flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                The app is running from VS Code / a terminal, so these buttons can&apos;t control it yet. On the server PC, stop the <b>npm run dev</b> windows and
                double-click <b>Start MX Monitor.bat</b> once - after that every button here works.
              </p>
            </div>
          ) : null}
          <div className="divide-y divide-slate-100">
            <Row icon={Server} title="Server" subtitle={appSubtitle(server, 'File processing') || 'Moves, records and prints the files'} pill={<StatusPill app={server} />}>
              {serverOnline ? (
                <Button size="sm" variant="danger" icon={Square} onClick={() => act('stop-server', 'Server stopped')} disabled={busy !== null}>
                  {busy === 'stop-server' ? 'Stopping…' : 'Stop'}
                </Button>
              ) : (
                <Button size="sm" variant="success" icon={Play} onClick={() => act('start-server', 'Server started')} disabled={!status.pm2Installed || busy !== null}>
                  {busy === 'start-server' ? 'Starting…' : 'Start'}
                </Button>
              )}
              <Button size="sm" icon={RotateCcw} onClick={() => act('restart-server', 'Server restarted')} disabled={!server || busy !== null}>
                {busy === 'restart-server' ? 'Restarting…' : 'Restart'}
              </Button>
            </Row>
            <Row icon={Globe} title="Website" subtitle={appSubtitle(website, 'The website') || 'The pages you are using now'} pill={<StatusPill app={website} />}>
              <Button size="sm" icon={RotateCcw} onClick={() => act('restart-website')} disabled={!website || busy !== null}>
                Restart
              </Button>
            </Row>
            <Row
              icon={Power}
              title="Start with Windows"
              subtitle={
                status.autostart === null
                  ? 'Only available on the Windows server PC'
                  : status.autostartMode === 'boot'
                    ? 'Starts by itself about 1 minute after the PC boots - no sign-in needed (Windows task "MX File Monitor (boot)")'
                    : status.autostart
                      ? 'Starts when you sign in to Windows and opens the login page'
                      : 'Off - turn on to start the app and open the login page when you sign in'
              }
              pill={
                status.autostart === null ? null : (
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status.autostart ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{status.autostartMode === 'boot' ? 'On · at boot' : status.autostart ? 'On · at sign-in' : 'Off'}</span>
                )
              }
            >
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(status.autostart)}
                aria-label="Start with Windows"
                disabled={status.autostart === null || !status.pm2Installed || busy !== null}
                onClick={() => act(status.autostart ? 'autostart-off' : 'autostart-on', status.autostart ? 'Will no longer start with Windows' : 'Will start with Windows')}
                className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${status.autostart ? 'bg-[#000083]' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${status.autostart ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </Row>
          </div>
        </>
      )}

      {logsOpen ? <LogsModal onClose={() => setLogsOpen(false)} /> : null}
      {overlay
        ? createPortal(
            <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-white/85 backdrop-blur-sm" role="status">
              <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-[#000083] border-t-transparent" />
              <p className="text-sm font-semibold text-slate-800">{overlay}</p>
              <p className="text-xs text-slate-500">The page reloads by itself when it is back.</p>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
