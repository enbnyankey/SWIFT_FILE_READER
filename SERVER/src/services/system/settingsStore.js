// Automation settings that live in SERVER/.env, editable from Setup > Automation.
// Only the keys listed here can be read or changed. Comments and every other line in .env are kept.
import fs from 'fs';
import path from 'path';

const ENV_FILE = path.join(process.cwd(), '.env');

export const SETTINGS = [
    { key: 'AUTO_START_ENABLED', group: 'processing', type: 'bool', default: 'false', applies: 'restart-on',
      label: 'Process files automatically',
      help: 'Pick up new files from the source folders, move them, record them and (if enabled) print them. Turn OFF on a development PC that shares the production database, so two PCs never process the same files.' },
    { key: 'MT_WATCHER_ENABLED', group: 'processing', type: 'bool', default: 'true', applies: 'restart',
      label: 'Watch the MT source folder',
      help: 'React to MT files the moment they arrive. Turn OFF on a development PC for the same reason as above.' },
    { key: 'AUTO_START_ENABLE_BACKUP', group: 'processing', type: 'bool', default: 'false', applies: 'live',
      label: 'Keep a backup copy of each file',
      help: 'Copy every file to the backup folder before moving it.' },
    { key: 'MX_AUTO_PRINT', group: 'printing', type: 'bool', default: 'false', applies: 'live',
      label: 'Print MX files automatically',
      help: 'Print each MX payment (pacs.008, pacs.009, camt.053) as soon as it is processed.' },
    { key: 'ENABLE_MT_AUTO_PRINT', group: 'printing', type: 'bool', default: 'false', applies: 'restart',
      label: 'Print MT files automatically',
      help: 'Print each MT file as soon as it reaches the MT destination folder.' },
    { key: 'PRINTER_URL', group: 'printing', type: 'text', default: '', applies: 'live',
      label: 'Fallback printer address',
      help: 'Used only when no printer is set up under MX / MT setup. Example: http://192.168.1.22:631/ipp/print or just 192.168.1.22.' },
    { key: 'PRINTER_DEBUG', group: 'printing', type: 'bool', default: '0', applies: 'live', trueValue: '1', falseValue: '0',
      label: 'Detailed printer logging',
      help: 'Write extra printer details to the server log (View logs). Useful when printing fails.' },
];
const BY_KEY = new Map(SETTINGS.map((s) => [s.key, s]));

const parseLine = (line) => {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) return null;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    return { key: m[1], value };
};

const readFileValues = () => {
    const values = {};
    if (!fs.existsSync(ENV_FILE)) return values;
    for (const line of fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
        const p = parseLine(line); // commented lines (# KEY=...) don't match: they start with #
        if (p && BY_KEY.has(p.key)) values[p.key] = p.value; // the last one wins, like dotenv
    }
    return values;
};

const toBool = (s, raw) => String(raw ?? s.default).toLowerCase() === String(s.trueValue || 'true');

export const readSettings = () => {
    const file = readFileValues();
    return SETTINGS.map((s) => {
        const raw = file[s.key] ?? process.env[s.key] ?? s.default;
        return { ...s, value: s.type === 'bool' ? toBool(s, raw) : String(raw ?? '') };
    });
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

/** values: { KEY: true/false or 'text' } - only known keys. Returns the keys that need a server restart. */
export const writeSettings = (values = {}, by = 'admin') => {
    const changes = {};
    for (const [key, incoming] of Object.entries(values)) {
        const s = BY_KEY.get(key);
        if (!s) throw httpError(400, `Unknown setting: ${key}`);
        let text;
        if (s.type === 'bool') {
            if (typeof incoming !== 'boolean') throw httpError(400, `${s.label}: must be on or off.`);
            text = incoming ? s.trueValue || 'true' : s.falseValue || 'false';
        } else {
            text = String(incoming ?? '').trim();
            if (text.length > 300 || /[\r\n#"']/.test(text)) throw httpError(400, `${s.label}: invalid value.`);
            if (key === 'PRINTER_URL' && text && !/^(https?:\/\/|ipps?:\/\/)?[\w.-]+(:\d+)?(\/[\w./%-]*)?$/i.test(text)) {
                throw httpError(400, 'Printer address: use an IP address or a URL like http://192.168.1.22:631/ipp/print');
            }
        }
        changes[key] = text;
    }
    const before = readSettings();
    const raw = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const lines = raw.split(/\r?\n/);
    const pending = { ...changes };
    // Replace the LAST active line of each key (that is the one in effect); leave comments alone.
    for (const key of Object.keys(changes)) {
        let idx = -1;
        lines.forEach((line, i) => {
            const p = parseLine(line);
            if (p && p.key === key) idx = i;
        });
        if (idx >= 0) {
            lines[idx] = `${key}=${changes[key]}`;
            delete pending[key];
        }
    }
    if (Object.keys(pending).length) {
        if (lines.length && lines[lines.length - 1] !== '') lines.push('');
        lines.push('# Set from Setup > Automation in the app');
        for (const [key, text] of Object.entries(pending)) lines.push(`${key}=${text}`);
        lines.push('');
    }
    if (raw) fs.writeFileSync(`${ENV_FILE}.previous`, raw); // one previous copy, overwritten each save
    fs.writeFileSync(ENV_FILE, lines.join(eol));

    // Apply right away in the running server where possible.
    for (const [key, text] of Object.entries(changes)) process.env[key] = text;

    const changed = Object.keys(changes).filter((k) => {
        const old = before.find((b) => b.key === k);
        const s = BY_KEY.get(k);
        const now = s.type === 'bool' ? toBool(s, changes[k]) : changes[k];
        return old && old.value !== now;
    });
    const restartNeeded = changed.filter((k) => {
        const s = BY_KEY.get(k);
        if (s.applies === 'restart') return true;
        if (s.applies === 'restart-on') return toBool(s, changes[k]); // turning on needs a restart; off works at once
        return false;
    });
    console.log(`[SETTINGS] ${by} changed: ${changed.map((k) => `${k}=${changes[k]}`).join(', ') || 'nothing'}`);
    return { changed, restartNeeded };
};
