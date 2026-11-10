'use client';

// Setup > System (admins only): restart the app and reset the application data from the website,
// instead of the .bat files on the server PC.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast as notify } from 'react-toastify';
import { AlertTriangle, Database, RefreshCw, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { Button, CARD } from './ui';
import ServiceControls from './ServiceControls';

const pretty = (t) =>
  ({
    tb_printpaths: 'MX folder paths',
    tb_mt_printpaths: 'MT folder paths',
    tb_users: 'Users',
    users: 'Users (old table)',
    tb_printers: 'Printers',
    tb_scheduled_path_and_time: 'Schedules',
    tb_mx_details: 'MX file records',
    tb_mt_details: 'MT file records',
    tb_file_transfer_and_audit_logs: 'Transfer & audit log',
    tb_file_references: 'File references',
    tb_file_backups: 'Backup records',
    tb_notifications: 'Notifications',
  })[t] || t;

function ResetConfirm({ preview, onClose, onDone }) {
  const [typed, setTyped] = useState('');
  const [restartAfter, setRestartAfter] = useState(true);
  const [busy, setBusy] = useState(false);
  const ok = typed.trim().toUpperCase() === 'RESET';

  const run = async () => {
    setBusy(true);
    try {
      const r = await authFetch(`${API_BASE_URL}/system/reset-data`, { method: 'POST', body: JSON.stringify({ confirm: 'RESET' }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      const d = body.data;
      notify.success(`Application data reset: ${d.deletedRows} rows cleared from ${d.cleared.length} tables.${d.backupFile ? ` Safety copy: ${d.backupFile}` : ''}`, { autoClose: 10000 });
      onDone({ restart: restartAfter && d.canRestart });
    } catch (e) {
      notify.error(`Reset failed: ${e.message}`, { autoClose: 12000 });
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Reset application data">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40" onClick={() => !busy && onClose()} />
      <div className="relative w-full max-w-md overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-red-50 text-red-600">
              <AlertTriangle className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Reset application data?</h2>
              <p className="text-xs text-slate-500">This cannot be undone.</p>
            </div>
          </div>
          {!busy ? (
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>
        <div className="space-y-4 px-5 py-4 text-sm text-slate-700">
          <p>
            <b>{preview.totalToClear.toLocaleString()}</b> rows in <b>{preview.clear.length}</b> tables will be deleted. Folder paths, users, printers and schedules are kept.
            A safety copy is saved on the server first.
          </p>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Type RESET to confirm</span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              placeholder="RESET"
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-semibold tracking-wider outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input type="checkbox" checked={restartAfter} onChange={(e) => setRestartAfter(e.target.checked)} className="h-4 w-4 accent-[#000083]" />
            Restart the server afterwards (recommended)
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <button
            type="button"
            onClick={run}
            disabled={!ok || busy}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {busy ? 'Resetting…' : 'Reset data'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function AdminSystemPanel() {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const loadPreview = useCallback(async () => {
    setError('');
    try {
      const r = await authFetch(`${API_BASE_URL}/system/reset-data`, { cache: 'no-store' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      setPreview(body.data);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const afterReset = async ({ restart }) => {
    setConfirmOpen(false);
    if (restart) {
      setRestarting(true);
      await authFetch('/runtime-control', { method: 'POST', body: JSON.stringify({ action: 'restart-server' }) }).catch(() => {});
      await new Promise((r) => setTimeout(r, 8000));
      setRestarting(false);
    }
    loadPreview();
  };

  return (
    <div className="space-y-6">
      {/* Start / Stop / Restart / Start with Windows / Logs */}
      <ServiceControls />

      {/* Reset data */}
      <section className={`${CARD} overflow-hidden`}>
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="flex gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-red-50 text-red-600">
              <Database className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">Reset application data</h3>
              <p className="mt-0.5 max-w-xl text-sm text-slate-500">
                Start with a clean slate - the same as <b>Reset MX Monitor.bat</b>. Clears file records, logs and notifications; keeps your setup. Files in the folders are not touched.
              </p>
            </div>
          </div>
          <Button variant="danger" icon={Trash2} onClick={() => setConfirmOpen(true)} disabled={!preview || restarting}>
            {restarting ? 'Restarting server…' : 'Reset data…'}
          </Button>
        </div>
        {error ? (
          <p className="border-t border-slate-100 px-5 py-3 text-sm text-red-600">Couldn&apos;t load the table list: {error}</p>
        ) : preview ? (
          <div className="grid gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-2">
            <div className="bg-white p-5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Kept
              </p>
              <ul className="space-y-1.5 text-sm">
                {preview.keep.map((t) => (
                  <li key={t.table} className="flex justify-between gap-3">
                    <span className="text-slate-700">{pretty(t.table)}</span>
                    <span className="tabular-nums text-slate-500">{t.rows.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-white p-5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-red-600">
                <Trash2 className="h-3.5 w-3.5" /> Cleared ({preview.totalToClear.toLocaleString()} rows)
              </p>
              <ul className="space-y-1.5 text-sm">
                {preview.clear
                  .filter((t) => t.rows > 0)
                  .map((t) => (
                    <li key={t.table} className="flex justify-between gap-3">
                      <span className="text-slate-700">{pretty(t.table)}</span>
                      <span className="tabular-nums text-slate-500">{t.rows.toLocaleString()}</span>
                    </li>
                  ))}
                {preview.clear.some((t) => !t.rows) ? (
                  <li className="text-xs text-slate-400">+ {preview.clear.filter((t) => !t.rows).length} empty tables</li>
                ) : null}
              </ul>
            </div>
          </div>
        ) : (
          <p className="border-t border-slate-100 px-5 py-3 text-sm text-slate-400">Loading…</p>
        )}
      </section>

      {confirmOpen && preview ? <ResetConfirm preview={preview} onClose={() => setConfirmOpen(false)} onDone={afterReset} /> : null}
    </div>
  );
}
