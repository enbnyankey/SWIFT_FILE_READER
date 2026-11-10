'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, BellOff } from 'lucide-react';
import { liveStore } from '../../lib/liveNotifications';
import { LEVEL_STYLE, pageFor } from './LiveNotifications';

const ago = (iso) => {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
};

export default function NotificationBell() {
  const { items, unread, status, popups } = useSyncExternalStore(liveStore.subscribe, liveStore.get, liveStore.get);
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const ref = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return undefined;
    liveStore.markAllRead();
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const id = setInterval(() => tick((n) => n + 1), 30000);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      clearInterval(id);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && unread) liveStore.markAllRead();
  }, [open, unread]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread ? `, ${unread} new` : ''}`}
        aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:bg-slate-50"
      >
        {popups ? <Bell className="h-[18px] w-[18px]" /> : <BellOff className="h-[18px] w-[18px]" />}
        {unread ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
        <span
          className={`absolute bottom-1 right-1 h-2 w-2 rounded-full ring-2 ring-white ${status === 'live' ? 'bg-emerald-500' : status === 'offline' ? 'bg-amber-500' : 'bg-slate-300'}`}
          title={status === 'live' ? 'Live updates on' : status === 'offline' ? 'Server unreachable' : 'Connecting…'}
        />
      </button>

      {open ? (
        <div className="fixed inset-x-2 top-16 z-40 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_24px_55px_-22px_rgba(15,23,42,0.38)] [animation:dropdown-pop_.12s_ease-out] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">File notifications</p>
              <p className="text-[11px] text-slate-500">
                {status === 'live' ? 'Live — results appear as files are processed' : status === 'offline' ? 'Paused — server unreachable' : 'Connecting…'}
              </p>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
              Pop-ups
              <button
                type="button"
                role="switch"
                aria-checked={popups}
                onClick={() => liveStore.setPopups(!popups)}
                className={`relative h-5 w-9 rounded-full transition-colors ${popups ? 'bg-[#000083]' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${popups ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
            </label>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length ? (
              items.map((event) => {
                const style = LEVEL_STYLE[event.level] || LEVEL_STYLE.info;
                return (
                  <button
                    key={`${event.at}-${event.id}`}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      router.push(pageFor(event));
                    }}
                    className="flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-slate-50"
                  >
                    <style.icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: style.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-slate-900">{event.title}</span>
                        <span className="shrink-0 text-[11px] text-slate-400">{ago(event.at)}</span>
                      </span>
                      <span className="mt-0.5 block break-words text-xs leading-snug text-slate-600">{event.message}</span>
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-6 py-10 text-center">
                <Bell className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">No notifications yet</p>
                <p className="mt-1 text-xs text-slate-400">Drop a file into a source folder and its result will show here.</p>
              </div>
            )}
          </div>
          {items.length ? (
            <div className="border-t border-slate-100 px-4 py-2 text-right">
              <button type="button" onClick={() => liveStore.clear()} className="text-xs font-semibold text-slate-500 hover:text-slate-800">
                Clear all
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
