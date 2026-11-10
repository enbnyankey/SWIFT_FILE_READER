// Live notifications for the web app: when a file dropped in a source folder is processed,
// its result is pushed to every open browser (GET /events/stream, Server-Sent Events).
import { EventEmitter } from 'events';

const bus = new EventEmitter();
bus.setMaxListeners(200);

const RECENT_MAX = 100; // kept so a browser that reconnects gets what it missed
const DEDUPE_MS = 10 * 60 * 1000; // same file + same outcome isn't announced twice within 10 minutes
const recent = [];
const lastSeen = new Map();
let seq = 0;

const clip = (text, max = 300) => {
    const s = String(text ?? '').replace(/\s+/g, ' ').trim();
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

/** Publish one event: { level: 'success'|'warning'|'error'|'info', system, fileName, title, message } */
export const publishEvent = (event) => {
    const key = `${event.system}|${event.fileName}|${event.level}|${event.title}`;
    const now = Date.now();
    if (event.fileName && now - (lastSeen.get(key) || 0) < DEDUPE_MS) return null;
    lastSeen.set(key, now);
    if (lastSeen.size > 2000) for (const [k, t] of lastSeen) if (now - t > DEDUPE_MS) lastSeen.delete(k);

    seq += 1;
    const full = {
        id: seq,
        at: new Date(now).toISOString(),
        level: event.level || 'info',
        system: event.system || null,
        fileName: event.fileName || null,
        title: clip(event.title, 120),
        message: clip(event.message),
    };
    recent.push(full);
    if (recent.length > RECENT_MAX) recent.shift();
    bus.emit('event', full);
    return full;
};

export const subscribe = (listener) => {
    bus.on('event', listener);
    return () => bus.off('event', listener);
};

export const eventsAfter = (id) => recent.filter((e) => e.id > id);
export const latestEventId = () => seq;

const money = (amount, currency) => {
    const n = Number(amount);
    if (!Number.isFinite(n) || !n) return '';
    return ` · ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${currency ? ` ${currency}` : ''}`;
};

/** MX: one file's result from the MX poller. */
export const publishMxResult = (r) => {
    if (!r?.fileName) return;
    if (!r.success) {
        publishEvent({ level: 'error', system: 'MX', fileName: r.fileName, title: 'MX file failed', message: `${r.fileName}: ${r.error || r.message || 'unknown error'}` });
        return;
    }
    let message = `${r.fileName} moved to the destination folder`;
    let level = 'success';
    if (r.printed) message += ` and printed${r.printJobId ? ` (job #${r.printJobId})` : ''}`;
    else if (r.printError) {
        message += `, but printing failed: ${r.printError}`;
        level = 'warning';
    }
    publishEvent({ level, system: 'MX', fileName: r.fileName, title: level === 'warning' ? 'MX file moved — print failed' : 'MX file processed', message });
};

/** MT: one file's result from the MT watcher. */
export const publishMtResult = (r, failed = false) => {
    if (!r?.fileName) return;
    if (failed) {
        publishEvent({ level: 'error', system: 'MT', fileName: r.fileName, title: 'MT file failed', message: `${r.fileName}: ${r.error || 'unknown error'}` });
        return;
    }
    publishEvent({
        level: 'success',
        system: 'MT',
        fileName: r.fileName,
        title: 'MT file processed',
        message: `${r.fileName}${r.messageType ? ` (${r.messageType}` : ''}${money(r.amount, r.currency)}${r.messageType ? ')' : ''} moved to the destination folder`,
    });
};
