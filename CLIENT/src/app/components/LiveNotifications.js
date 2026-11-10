'use client';

// Listens to the server's live event stream and shows each file-processing result
// as a pop-up at the top right (and keeps it in the bell in the top bar).
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import { AlertTriangle, CheckCircle2, Info, WifiOff, XCircle } from 'lucide-react';
import { API_BASE_URL, authFetch } from '../../lib/api';
import { liveStore } from '../../lib/liveNotifications';

export const LEVEL_STYLE = {
  success: { icon: CheckCircle2, color: '#10b981', toast: 'success', autoClose: 8000 },
  warning: { icon: AlertTriangle, color: '#f59e0b', toast: 'warning', autoClose: 15000 },
  error: { icon: XCircle, color: '#ef4444', toast: 'error', autoClose: 30000 },
  info: { icon: Info, color: '#1d3fd8', toast: 'info', autoClose: 8000 },
};

export const pageFor = (event) => (event?.system === 'MT' ? '/mtFiles' : event?.system === 'MX' ? '/mxFiles' : '/activity');


// Parse a chunk of Server-Sent Events text into { event, data, id } records.
const parseBlocks = (buffer) => {
  const blocks = buffer.split(/\r?\n\r?\n/);
  const rest = blocks.pop();
  const records = blocks
    .map((block) => {
      const rec = { event: 'message', data: '', id: null };
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith(':')) continue;
        const i = line.indexOf(':');
        const field = i === -1 ? line : line.slice(0, i);
        const value = i === -1 ? '' : line.slice(i + 1).replace(/^ /, '');
        if (field === 'event') rec.event = value;
        else if (field === 'data') rec.data += (rec.data ? '\n' : '') + value;
        else if (field === 'id') rec.id = value;
      }
      return rec;
    })
    .filter((r) => r.data);
  return { records, rest };
};

export default function LiveNotifications() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const { status } = useSyncExternalStore(liveStore.subscribe, liveStore.get, liveStore.get);

  useEffect(() => {
    let stopped = false;
    let controller = null;
    let timer = null;
    let attempt = 0;
    let lastId = null;
    let serverStartedAt = null;

    const show = (event) => {
      liveStore.add(event);
      if (!liveStore.get().popups) return;
      const style = LEVEL_STYLE[event.level] || LEVEL_STYLE.info;
      // Plain react-toastify message, same look as the app's other notifications. Click opens the MX / MT page.
      toast[style.toast](`${event.title}: ${event.message}`, {
        toastId: `live-${event.at}-${event.id}`,
        autoClose: style.autoClose,
        onClick: () => routerRef.current.push(pageFor(event)),
      });
    };

    const connect = async () => {
      if (stopped) return;
      controller = new AbortController();
      try {
        const url = `${API_BASE_URL}/events/stream${lastId !== null ? `?after=${lastId}` : ''}`;
        const response = await authFetch(url, { signal: controller.signal, headers: { Accept: 'text/event-stream' }, cache: 'no-store' });
        if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
        attempt = 0;
        liveStore.setStatus('live');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          liveStore.setStatus('live');
          buffer += decoder.decode(value, { stream: true });
          const { records, rest } = parseBlocks(buffer);
          buffer = rest;
          for (const rec of records) {
            let data;
            try {
              data = JSON.parse(rec.data);
            } catch (_) {
              continue;
            }
            if (rec.event === 'hello') {
              // First connection, or the server restarted (its numbering starts again): only show new events.
              if (lastId === null || (serverStartedAt && serverStartedAt !== data.serverStartedAt)) lastId = data.latest;
              serverStartedAt = data.serverStartedAt;
            } else if (rec.event === 'file') {
              lastId = Math.max(lastId ?? 0, data.id);
              show(data);
            }
          }
        }
      } catch (error) {
        if (stopped || error?.name === 'AbortError') return;
      }
      if (stopped) return;
      liveStore.setStatus('offline');
      attempt += 1;
      timer = setTimeout(connect, Math.min(30000, 2000 * 2 ** Math.min(attempt - 1, 4)));
    };

    connect();
    const retryNow = () => {
      if (liveStore.get().status === 'live') return;
      clearTimeout(timer);
      controller?.abort();
      attempt = 0;
      connect();
    };
    window.addEventListener('online', retryNow);
    window.addEventListener('mxfm:reconnect', retryNow);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      window.removeEventListener('online', retryNow);
      window.removeEventListener('mxfm:reconnect', retryNow);
    };
  }, []);

  // Banner when the server can't be reached (e.g. it was stopped or the PC slept).
  if (status !== 'offline') return null;
  return (
    <div role="status" className="sticky top-0 z-30 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
      <WifiOff className="h-4 w-4" />
      <span>
        <span className="font-semibold">Can&apos;t reach the server.</span> Live updates are paused — retrying automatically.
      </span>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event('mxfm:reconnect'))}
        className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
      >
        Retry now
      </button>
    </div>
  );
}
