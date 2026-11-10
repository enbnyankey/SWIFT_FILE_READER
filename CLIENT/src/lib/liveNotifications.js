// Small shared store for live file-processing notifications (no extra libraries).
// LiveNotifications writes to it; the bell in the top bar and the connection banner read it.
const MAX_ITEMS = 50;
const PREF_KEY = 'mxfm.popups';

let state = { items: [], unread: 0, status: 'connecting', lastOkAt: null, popups: true };
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

try {
  if (typeof window !== 'undefined' && localStorage.getItem(PREF_KEY) === 'off') state = { ...state, popups: false };
} catch (_) {
  /* storage unavailable */
}

export const liveStore = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => state,
  add(event) {
    if (state.items.some((e) => e.id === event.id && e.at === event.at)) return;
    state = { ...state, items: [event, ...state.items].slice(0, MAX_ITEMS), unread: state.unread + 1 };
    emit();
  },
  markAllRead() {
    if (!state.unread) return;
    state = { ...state, unread: 0 };
    emit();
  },
  clear() {
    state = { ...state, items: [], unread: 0 };
    emit();
  },
  setStatus(status) {
    if (state.status === status && status !== 'live') return;
    state = { ...state, status, lastOkAt: status === 'live' ? Date.now() : state.lastOkAt };
    emit();
  },
  setPopups(on) {
    state = { ...state, popups: on };
    try {
      localStorage.setItem(PREF_KEY, on ? 'on' : 'off');
    } catch (_) {
      /* ignore */
    }
    emit();
  },
};
