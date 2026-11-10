'use client';

// Setup > Users (admins only): add users, edit their details, reset passwords, change roles, delete.
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast as notify } from 'react-toastify';
import { Copy, Eye, EyeOff, KeyRound, Pencil, Shield, Trash2, UserPlus, UserRound, Wand2, X } from 'lucide-react';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { refreshRole } from '../../lib/useRole';
import { Button, CARD, EmptyState, SelectInput, TABLE } from './ui';

const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const FIELD = 'h-10 w-full rounded-md border border-slate-200 px-3 text-sm outline-none transition focus:border-[#000083] focus:ring-4 focus:ring-[#000083]/10';

const api = async (path, method = 'GET', body) => {
  const r = await authFetch(`${API_BASE_URL}${path}`, { method, cache: 'no-store', ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.errorMessage || `HTTP ${r.status}`);
  return data.data;
};

// A readable random password: 12 characters, no look-alike letters.
const generatePassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
};

function Modal({ title, icon: Icon, tone = 'navy', onClose, busy, children, footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/40" onClick={() => !busy && onClose()} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className={`flex h-9 w-9 items-center justify-center rounded-md ${tone === 'red' ? 'bg-red-50 text-red-600' : 'bg-[#eef1fb] text-[#000083]'}`}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, required, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label} {required ? <span className="text-red-500">*</span> : null}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

function PasswordInput({ value, onChange, autoFocus }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          autoComplete="new-password"
          className={`${FIELD} pr-10 font-[ui-monospace,Consolas,monospace]`}
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700">
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      <Button
        icon={Wand2}
        onClick={() => {
          onChange(generatePassword());
          setShow(true);
        }}
        title="Make a strong random password"
      >
        Generate
      </Button>
      <Button
        icon={Copy}
        disabled={!value}
        onClick={() => navigator.clipboard.writeText(value).then(() => notify.info('Password copied'), () => notify.error("Couldn't copy"))}
        aria-label="Copy password"
      />
    </div>
  );
}

const EMPTY = { username: '', firstName: '', lastName: '', email: '', staffId: '', role: 'REGULAR', password: '' };

function UserForm({ mode, user, roles, onClose, onSaved }) {
  const [form, setForm] = useState(() => (mode === 'add' ? EMPTY : { ...EMPTY, ...user, staffId: user.staffId || '' }));
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target ? e.target.value : e }));

  const submit = async (e) => {
    e?.preventDefault();
    setBusy(true);
    try {
      if (mode === 'add') {
        await api('/system/users', 'POST', form);
        notify.success(`${form.username} was added. Give them their password - they can change it with "Forgot password".`, { autoClose: 9000 });
      } else {
        const { username, firstName, lastName, email, staffId } = form;
        await api(`/system/users/${user.id}`, 'PUT', { username, firstName, lastName, email, staffId });
        notify.success(`${username} was updated.`);
      }
      onSaved();
    } catch (err) {
      notify.error(err.message, { autoClose: 9000 });
      setBusy(false);
    }
  };

  return (
    <Modal
      title={mode === 'add' ? 'Add a user' : `Edit ${user.username}`}
      icon={mode === 'add' ? UserPlus : Pencil}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={busy}>
            {busy ? 'Saving…' : mode === 'add' ? 'Add user' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" required>
            <input value={form.firstName} onChange={set('firstName')} className={FIELD} autoFocus />
          </Field>
          <Field label="Last name" required>
            <input value={form.lastName} onChange={set('lastName')} className={FIELD} />
          </Field>
        </div>
        <Field label="Username" required hint="Used to sign in. Letters, numbers and . _ - @ - no spaces.">
          <input value={form.username} onChange={set('username')} className={FIELD} autoComplete="off" />
        </Field>
        <Field label="Email" required hint="Password-reset emails go here.">
          <input type="email" value={form.email} onChange={set('email')} className={FIELD} autoComplete="off" />
        </Field>
        <Field label="Staff ID" hint="Optional. Links the account to Staff360 (XAuth) sign-in.">
          <input value={form.staffId} onChange={set('staffId')} className={FIELD} />
        </Field>
        {mode === 'add' ? (
          <>
            <Field label="Role" required>
              <SelectInput value={form.role} onChange={set('role')} aria-label="Role">
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {r === 'ADMIN' ? 'Admin - every screen, including Setup' : 'Regular - every screen except Setup'}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Password" required hint="At least 8 characters. Use Generate for a strong one, then copy it to give to the user.">
              <PasswordInput value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} />
            </Field>
          </>
        ) : null}
        <button type="submit" hidden aria-hidden="true" />
      </form>
    </Modal>
  );
}

function ResetPassword({ user, onClose, onSaved }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api(`/system/users/${user.id}/password`, 'PUT', { password });
      notify.success(`New password set for ${user.username}. Give it to them securely.`, { autoClose: 9000 });
      onSaved();
    } catch (err) {
      notify.error(err.message, { autoClose: 9000 });
      setBusy(false);
    }
  };
  return (
    <Modal
      title={`Reset password - ${user.username}`}
      icon={KeyRound}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={submit} disabled={busy || password.length < 8}>
            {busy ? 'Saving…' : 'Set new password'}
          </Button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        Their old password stops working straight away. Any &quot;forgot password&quot; links they were sent stop working too.
      </p>
      <Field label="New password" required hint="At least 8 characters. Generate one and copy it to give to the user.">
        <PasswordInput value={password} onChange={setPassword} autoFocus />
      </Field>
    </Modal>
  );
}

function DeleteUser({ user, onClose, onSaved }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = typed.trim() === user.username;
  const submit = async () => {
    setBusy(true);
    try {
      await api(`/system/users/${user.id}`, 'DELETE');
      notify.success(`${user.username} was deleted.`);
      onSaved();
    } catch (err) {
      notify.error(err.message, { autoClose: 9000 });
      setBusy(false);
    }
  };
  return (
    <Modal
      title={`Delete ${user.username}?`}
      icon={Trash2}
      tone="red"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <button
            type="button"
            onClick={submit}
            disabled={!ok || busy}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            {busy ? 'Deleting…' : 'Delete user'}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        <b>{user.name || user.username}</b> will no longer be able to sign in. Their past activity stays in the logs, just no longer linked to an account. This cannot be undone.
      </p>
      <Field label={`Type ${user.username} to confirm`}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} className={FIELD} autoFocus autoComplete="off" />
      </Field>
    </Modal>
  );
}

export default function AdminUsersPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);
  const [dialog, setDialog] = useState(null); // { kind: 'add' | 'edit' | 'password' | 'delete', user }

  const load = useCallback(async () => {
    try {
      setData(await api('/system/users'));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const closeAndReload = () => {
    setDialog(null);
    load();
  };

  const changeRole = async (user, role) => {
    if (role === user.role) return;
    // eslint-disable-next-line no-alert
    if (user.isYou && role !== 'ADMIN' && !window.confirm('Remove your own admin rights? You will lose access to Setup.')) return;
    setSaving(user.id);
    try {
      await api(`/system/users/${user.id}/role`, 'PUT', { role });
      notify.success(`${user.username} is now ${role === 'ADMIN' ? 'an administrator' : `a ${role.toLowerCase()} user`}.`);
      if (user.isYou) {
        await refreshRole();
        window.location.reload();
        return;
      }
      load();
    } catch (e) {
      notify.error(`Couldn't change ${user.username}: ${e.message}`, { autoClose: 9000 });
    } finally {
      setSaving(null);
    }
  };

  // Coloured action buttons: blue = edit, amber = password, red = delete.
  const TONE = {
    edit: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 hover:bg-blue-100',
    password: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100',
    delete: 'bg-red-50 text-red-600 ring-1 ring-red-200 hover:bg-red-100',
  };
  const IconBtn = ({ label, icon: Icon, onClick, tone, disabled }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${TONE[tone]}`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#eef1fb] text-[#000083]">
            <Shield className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-[15px] font-semibold text-slate-900">Users and roles</h3>
            <p className="mt-0.5 text-sm text-slate-500">
              <b>Admin</b>: every screen, including Setup. <b>Regular</b>: every screen except Setup. New sign-ups start as Regular.
            </p>
          </div>
        </div>
        <Button variant="primary" icon={UserPlus} onClick={() => setDialog({ kind: 'add' })} disabled={!data}>
          Add user
        </Button>
      </div>
      {error ? (
        <EmptyState title="Couldn't load users" text={error} />
      ) : !data ? (
        <p className="px-5 py-4 text-sm text-slate-400">Loading…</p>
      ) : (
        <div className={TABLE.wrap}>
          <table className={TABLE.table}>
            <thead>
              <tr className={TABLE.headRow}>
                <th className={TABLE.th}>User</th>
                <th className={TABLE.th}>Email</th>
                <th className={TABLE.th}>Last sign-in</th>
                <th className={TABLE.th}>Role</th>
                <th className={`${TABLE.th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id} className={TABLE.row}>
                  <td className={TABLE.td}>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                        <UserRound className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-medium text-slate-900">
                          {u.username} {u.isYou ? <span className="ml-1 rounded bg-[#eef1fb] px-1.5 py-px text-[10px] font-bold text-[#000083]">YOU</span> : null}
                        </p>
                        <p className="text-xs text-slate-500">
                          {u.name || '—'}
                          {u.staffId ? ` · Staff ID ${u.staffId}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`${TABLE.td} text-slate-600`}>{u.email || '—'}</td>
                  <td className={`${TABLE.td} whitespace-nowrap text-slate-500`}>{when(u.lastLoginAt)}</td>
                  <td className={`${TABLE.td} w-40`}>
                    <SelectInput size="sm" value={u.role} disabled={saving === u.id} onChange={(e) => changeRole(u, e.target.value)} aria-label={`Role for ${u.username}`}>
                      {data.roles.map((r) => (
                        <option key={r} value={r}>
                          {r === 'ADMIN' ? 'Admin' : r.charAt(0) + r.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </SelectInput>
                  </td>
                  <td className={`${TABLE.td} text-right`}>
                    <div className="flex justify-end gap-1.5">
                      <IconBtn label={`Edit ${u.username}`} icon={Pencil} tone="edit" onClick={() => setDialog({ kind: 'edit', user: u })} />
                      <IconBtn label={`Reset password for ${u.username}`} icon={KeyRound} tone="password" onClick={() => setDialog({ kind: 'password', user: u })} />
                      <IconBtn label={u.isYou ? "You can't delete your own account" : `Delete ${u.username}`} icon={Trash2} tone="delete" disabled={u.isYou} onClick={() => setDialog({ kind: 'delete', user: u })} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.kind === 'add' ? <UserForm mode="add" roles={data.roles} onClose={() => setDialog(null)} onSaved={closeAndReload} /> : null}
      {dialog?.kind === 'edit' ? <UserForm mode="edit" user={dialog.user} roles={data.roles} onClose={() => setDialog(null)} onSaved={closeAndReload} /> : null}
      {dialog?.kind === 'password' ? <ResetPassword user={dialog.user} onClose={() => setDialog(null)} onSaved={closeAndReload} /> : null}
      {dialog?.kind === 'delete' ? <DeleteUser user={dialog.user} onClose={() => setDialog(null)} onSaved={closeAndReload} /> : null}
    </section>
  );
}
