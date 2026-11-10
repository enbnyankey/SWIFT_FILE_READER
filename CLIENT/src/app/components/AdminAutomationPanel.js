'use client';

// Setup > Automation (admins only): the automation switches from SERVER/.env, as toggles.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast as notify } from 'react-toastify';
import { AlertTriangle, Check, Cog, Printer, RefreshCw, RotateCcw, Save } from 'lucide-react';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { Button, CARD } from './ui';

const GROUPS = [
  { id: 'processing', title: 'File processing', icon: Cog },
  { id: 'printing', title: 'Printing', icon: Printer },
];
const APPLIES = {
  live: 'Applies straight away',
  restart: 'Needs a server restart',
  'restart-on': 'Turning on needs a server restart',
};

function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-[#000083]' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export default function AdminAutomationPanel() {
  const [settings, setSettings] = useState(null);
  const [draft, setDraft] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [restartKeys, setRestartKeys] = useState([]);
  const [restarting, setRestarting] = useState(false);
  const [testing, setTesting] = useState(null); // 'check' | 'print' | null

  const load = useCallback(async () => {
    try {
      const r = await authFetch(`${API_BASE_URL}/system/settings`, { cache: 'no-store' });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      setSettings(body.data.settings);
      setDraft(Object.fromEntries(body.data.settings.map((s) => [s.key, s.value])));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirtyKeys = useMemo(() => (settings || []).filter((s) => draft[s.key] !== s.value).map((s) => s.key), [settings, draft]);

  const save = async () => {
    setSaving(true);
    try {
      const values = Object.fromEntries(dirtyKeys.map((k) => [k, draft[k]]));
      const r = await authFetch(`${API_BASE_URL}/system/settings`, { method: 'PUT', body: JSON.stringify({ values }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      setSettings(body.data.settings);
      setDraft(Object.fromEntries(body.data.settings.map((s) => [s.key, s.value])));
      setRestartKeys((current) => [...new Set([...current, ...body.data.restartNeeded])]);
      notify.success(body.data.restartNeeded.length ? 'Settings saved. Restart the server to apply all of them.' : 'Settings saved and applied.');
    } catch (e) {
      notify.error(`Couldn't save: ${e.message}`, { autoClose: 10000 });
    } finally {
      setSaving(false);
    }
  };

  const restartServer = async () => {
    setRestarting(true);
    try {
      const r = await authFetch('/runtime-control', { method: 'POST', body: JSON.stringify({ action: 'restart-server' }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
      await new Promise((res) => setTimeout(res, 6000));
      setRestartKeys([]);
      notify.success('Server restarted - all settings are now in effect.');
      load();
    } catch (e) {
      notify.error(`Couldn't restart the server: ${e.message}. Restart it with Restart MX Monitor.bat or, when running from VS Code, restart npm run dev.`, { autoClose: 15000 });
    } finally {
      setRestarting(false);
    }
  };

  // "Check" asks the printer if it is there (nothing prints). "Print test page" really prints one page.
  const testPrinter = async (mode = 'check') => {
    const address = String(draft.PRINTER_URL || '').trim();
    if (!address) return;
    setTesting(mode);
    try {
      if (mode === 'print') {
        const r = await authFetch(`${API_BASE_URL}/tbPrinters/printTestPage`, { method: 'POST', body: JSON.stringify({ printerUrl: address }) });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.errorMessage || `HTTP ${r.status}`);
        notify.success(`Test page sent to ${body.printerUrl || address}${body.jobId ? ` (job #${body.jobId})` : ''}. Check the printer tray.`, { autoClose: 9000 });
        return;
      }
      const r = await authFetch(`${API_BASE_URL}/tbPrinters/testPrinter`, { method: 'POST', body: JSON.stringify({ printerUrl: address, address }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.errorMessage || body.message || `HTTP ${r.status}`);
      notify.success(`Printer answered${body.printerName || body.model ? `: ${[body.printerName, body.model].filter(Boolean).join(' - ')}` : ''} (${body.printerUrl || address}).`);
    } catch (e) {
      notify.error(`${mode === 'print' ? 'Test page failed' : 'Printer check failed'}: ${e.message}`, { autoClose: 12000 });
    } finally {
      setTesting(null);
    }
  };

  if (error) {
    return (
      <section className={`${CARD} p-5 text-sm text-red-600`}>
        Couldn&apos;t load the settings: {error}
      </section>
    );
  }
  if (!settings) return <section className={`${CARD} p-5 text-sm text-slate-400`}>Loading…</section>;

  const labelFor = (k) => settings.find((s) => s.key === k)?.label || k;

  return (
    <div className="space-y-6">
      {restartKeys.length ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-800">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Saved. <b>{restartKeys.map(labelFor).join(', ')}</b> {restartKeys.length === 1 ? 'takes' : 'take'} effect after the server restarts.
            </span>
          </p>
          <Button size="sm" variant="primary" icon={restarting ? undefined : RotateCcw} onClick={restartServer} disabled={restarting}>
            {restarting ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Restarting…
              </>
            ) : (
              'Restart server now'
            )}
          </Button>
        </div>
      ) : null}

      {GROUPS.map((g) => (
        <section key={g.id} className={`${CARD} overflow-hidden`}>
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
              <g.icon className="h-[18px] w-[18px]" />
            </span>
            <h3 className="text-[15px] font-semibold text-slate-900">{g.title}</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {settings
              .filter((s) => s.group === g.id)
              .map((s) => {
                const changed = draft[s.key] !== s.value;
                return (
                  <div key={s.key} className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                    <div className="min-w-0 max-w-xl">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                        {s.label}
                        {changed ? <span className="rounded bg-amber-100 px-1.5 py-px text-[10px] font-bold text-amber-800">NOT SAVED</span> : null}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{s.help}</p>
                      <p className="mt-1 font-[ui-monospace,Consolas,monospace] text-[11px] text-slate-400">
                        {s.key} · {APPLIES[s.applies]}
                      </p>
                    </div>
                    {s.type === 'bool' ? (
                      <Switch checked={Boolean(draft[s.key])} onChange={(v) => setDraft((d) => ({ ...d, [s.key]: v }))} label={s.label} disabled={saving} />
                    ) : (
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <input
                          value={draft[s.key] ?? ''}
                          onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))}
                          placeholder="e.g. 192.168.1.22"
                          aria-label={s.label}
                          className="h-9 w-full rounded-md border border-slate-200 px-3 font-[ui-monospace,Consolas,monospace] text-[13px] outline-none focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10 sm:w-80"
                        />
                        {s.key === 'PRINTER_URL' ? (
                          <>
                            <Button size="sm" onClick={() => testPrinter('check')} disabled={testing !== null || !String(draft.PRINTER_URL || '').trim()} title="Ask the printer if it is there - nothing prints">
                              {testing === 'check' ? 'Checking…' : 'Check'}
                            </Button>
                            <Button size="sm" variant="primary" icon={Printer} onClick={() => testPrinter('print')} disabled={testing !== null || !String(draft.PRINTER_URL || '').trim()}>
                              {testing === 'print' ? 'Printing…' : 'Print test page'}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {dirtyKeys.length ? <span className="mr-auto text-xs text-amber-700">{dirtyKeys.length} unsaved {dirtyKeys.length === 1 ? 'change' : 'changes'}</span> : null}
        <Button onClick={() => setDraft(Object.fromEntries(settings.map((s) => [s.key, s.value])))} disabled={!dirtyKeys.length || saving}>
          Discard
        </Button>
        <Button variant="primary" icon={saving ? undefined : dirtyKeys.length ? Save : Check} onClick={save} disabled={!dirtyKeys.length || saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  );
}
