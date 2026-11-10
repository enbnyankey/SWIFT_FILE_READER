// Admin controls for the background service (PM2), run by the WEBSITE's own Node process.
// That is why "Start server" works even when the API server is stopped.
//   GET  /runtime-control                      -> status of server, website, auto-start
//   GET  /runtime-control?logs=server&lines=200 -> last lines of a log (server | website | server-error | website-error)
//   POST /runtime-control { action }           -> start-server | stop-server | restart-server | restart-website | restart-all | autostart-on | autostart-off
// Only administrators: the login token is checked here with the same secret the API server uses.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ROOT = path.resolve(process.cwd(), '..'); // SWIFTMXMT (the website runs from SWIFTMXMT/CLIENT)
const LOGS = path.join(ROOT, 'logs');
const SERVER = 'mxfm-server';
const WEBSITE = 'mxfm-client';
const TASK = 'MX File Monitor'; // starts at sign-in (Start with Windows)
const BOOT_TASK = 'MX File Monitor (boot)'; // starts at boot, no sign-in (Start at Boot.bat)
// Startup-folder shortcut made by "Open at Sign-in.bat" (starts the app and opens the login page at sign-in)
const STARTUP_LINK = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'MX File Monitor.lnk');
const LOG_FILES = { server: 'server.log', 'server-error': 'server-error.log', website: 'website.log', 'website-error': 'website-error.log' };
const isWindows = process.platform === 'win32';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// ── auth ──
const readServerEnv = () => {
  try {
    const env = {};
    for (const raw of fs.readFileSync(path.join(ROOT, 'SERVER', '.env'), 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      const eq = line.indexOf('=');
      if (!line || line.startsWith('#') || eq < 1) continue;
      env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    }
    return env;
  } catch (_) {
    return {};
  }
};
const secret = () => {
  const env = readServerEnv();
  return process.env.JWT_SECRET || env.JWT_SECRET || env.ENCRYPTION_KEY || 'dev-secret-change-me';
};
const verifyToken = (token) => {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expected = crypto.createHmac('sha256', secret()).update(`${parts[0]}.${parts[1]}`).digest();
  const given = Buffer.from(parts[2], 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch (_) {
    return null;
  }
};
const requireAdmin = async (request) => {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) return { error: json({ errorMessage: 'Please sign in again.' }, 401) };
  if (String(payload.role || '').toUpperCase() === 'ADMIN') return { payload };
  // Staff360 (XAuth) tokens have no role in them: ask the API server, if it is running.
  try {
    const base = (process.env.BACKEND_URL || '').replace(/\/$/, '');
    const r = await fetch(`${base}/system/me`, { headers: { authorization: header }, cache: 'no-store' });
    const body = await r.json();
    if (body?.data?.isAdmin) return { payload };
  } catch (_) {
    /* server down - can't confirm */
  }
  return { error: json({ errorMessage: 'Only administrators can do this.' }, 403) };
};

// ── helpers ──
const run = (command, options = {}) =>
  new Promise((resolve) => {
    exec(command, { windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024, cwd: ROOT, ...options }, (error, stdout, stderr) =>
      resolve({ ok: !error, stdout: String(stdout || ''), stderr: String(stderr || ''), error: error ? (String(stderr || error.message).trim().split('\n').pop()) : null }),
    );
  });

const pm2List = async () => {
  const r = await run('pm2 jlist');
  if (!r.ok) return { installed: false, apps: [] };
  try {
    const start = r.stdout.indexOf('[');
    const list = JSON.parse(r.stdout.slice(start));
    return {
      installed: true,
      apps: list.map((p) => ({
        name: p.name,
        status: p.pm2_env?.status || 'unknown',
        startedAt: p.pm2_env?.pm_uptime ? new Date(p.pm2_env.pm_uptime).toISOString() : null,
        restarts: p.pm2_env?.restart_time ?? 0,
        memoryMb: p.monit?.memory ? Math.round(p.monit.memory / 1048576) : null,
        cpu: p.monit?.cpu ?? null,
      })),
    };
  } catch (_) {
    return { installed: true, apps: [] };
  }
};

const autostartMode = async () => {
  if (!isWindows) return null;
  const [boot, logon] = await Promise.all([run(`schtasks /Query /TN "${BOOT_TASK}"`), run(`schtasks /Query /TN "${TASK}"`)]);
  const shortcut = Boolean(process.env.APPDATA) && fs.existsSync(STARTUP_LINK);
  return boot.ok ? 'boot' : logon.ok || shortcut ? 'logon' : 'off';
};

const tail = (file, lines) => {
  const full = path.join(LOGS, file);
  if (!fs.existsSync(full)) return null;
  const size = fs.statSync(full).size;
  const want = Math.min(size, 256 * 1024);
  const fd = fs.openSync(full, 'r');
  const buf = Buffer.alloc(want);
  fs.readSync(fd, buf, 0, want, size - want);
  fs.closeSync(fd);
  return buf.toString('utf8').split(/\r?\n/).slice(-lines).join('\n');
};

// ── GET ──
export async function GET(request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;
  const url = new URL(request.url);
  const logs = url.searchParams.get('logs');
  if (logs) {
    const file = LOG_FILES[logs];
    if (!file) return json({ errorMessage: 'Unknown log.' }, 400);
    const lines = Math.min(1000, Math.max(20, Number.parseInt(url.searchParams.get('lines'), 10) || 200));
    const text = tail(file, lines);
    return json({ data: { log: logs, text, exists: text !== null, folder: LOGS } });
  }
  const [pm2, mode] = await Promise.all([pm2List(), autostartMode()]);
  const find = (name) => pm2.apps.find((a) => a.name === name) || null;
  return json({
    data: {
      platform: process.platform,
      pm2Installed: pm2.installed,
      server: find(SERVER),
      website: find(WEBSITE),
      websiteUnderPm2: process.env.pm_id !== undefined,
      autostart: mode === null ? null : mode !== 'off',
      autostartMode: mode,
    },
  });
}

// ── POST ──
export async function POST(request) {
  const auth = await requireAdmin(request);
  if (auth.error) return auth.error;
  const { action } = await request.json().catch(() => ({}));
  const who = auth.payload?.username || auth.payload?.sub || 'admin';
  const pm2 = await pm2List();
  if (!pm2.installed && action !== 'autostart-off') {
    return json({ errorMessage: 'PM2 is not installed yet. On the server PC, double-click "Start MX Monitor.bat" once.' }, 409);
  }
  const has = (name) => pm2.apps.some((a) => a.name === name);
  console.log(`[RUNTIME] ${who}: ${action}`);

  switch (action) {
    case 'start-server': {
      const r = has(SERVER) ? await run(`pm2 start ${SERVER}`) : await run(`pm2 start ecosystem.config.cjs --only ${SERVER}`);
      if (r.ok) await run('pm2 save');
      return r.ok ? json({ data: { done: action } }) : json({ errorMessage: r.error || 'Could not start the server.' }, 500);
    }
    case 'stop-server': {
      if (!has(SERVER)) return json({ errorMessage: 'The server is not running as a background service.' }, 409);
      const r = await run(`pm2 stop ${SERVER}`);
      if (r.ok) await run('pm2 save');
      return r.ok ? json({ data: { done: action } }) : json({ errorMessage: r.error || 'Could not stop the server.' }, 500);
    }
    case 'restart-server': {
      const r = await run(`pm2 restart ${SERVER} --update-env`);
      return r.ok ? json({ data: { done: action } }) : json({ errorMessage: r.error || 'Could not restart the server.' }, 500);
    }
    case 'restart-website':
    case 'restart-all': {
      if (!has(WEBSITE)) return json({ errorMessage: 'The website is not running as a background service.' }, 409);
      if (action === 'restart-all') await run(`pm2 restart ${SERVER} --update-env`);
      // Restarting the website stops this very process, so answer first and restart a moment later.
      setTimeout(() => run(`pm2 restart ${WEBSITE} --update-env`), 600);
      return json({ data: { done: action } }, 202);
    }
    case 'autostart-on': {
      if (!isWindows) return json({ errorMessage: 'Start with Windows only works on the Windows server PC.' }, 409);
      // Same as "Open at Sign-in.bat": a shortcut in the Startup folder that starts the app and opens the login page.
      const target = path.join(ROOT, 'scripts', 'on-signin.cmd');
      if (!fs.existsSync(target)) return json({ errorMessage: 'scripts\\on-signin.cmd is missing - copy it from the project, or run "Open at Sign-in.bat".' }, 409);
      await run('pm2 save');
      const ps = [
        `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${STARTUP_LINK.replace(/'/g, "''")}')`,
        `$s.TargetPath='${target.replace(/'/g, "''")}'`,
        `$s.WorkingDirectory='${ROOT.replace(/'/g, "''")}'`,
        '$s.WindowStyle=7',
        "$s.Description='Starts MX File Monitor and opens the login page'",
        '$s.Save()',
      ].join('; ');
      const r = await run(`powershell -NoProfile -Command "${ps}"`);
      return r.ok ? json({ data: { done: action } }) : json({ errorMessage: r.error || 'Could not create the Startup shortcut. Try "Open at Sign-in.bat".' }, 500);
    }
    case 'autostart-off': {
      if (!isWindows) return json({ errorMessage: 'Start with Windows only works on the Windows server PC.' }, 409);
      try {
        if (fs.existsSync(STARTUP_LINK)) fs.unlinkSync(STARTUP_LINK);
      } catch (_) {
        /* reported below if the tasks fail too */
      }
      const logon = await run(`schtasks /Delete /TN "${TASK}" /F`);
      const boot = await run(`schtasks /Delete /TN "${BOOT_TASK}" /F`);
      const gone = (r) => r.ok || /cannot find|does not exist/i.test(r.error || '');
      if (gone(logon) && gone(boot)) return json({ data: { done: action } });
      return json({ errorMessage: `${boot.error || logon.error || 'Could not remove the startup task'}. The start-at-boot task needs an administrator: open Command Prompt as administrator and run  schtasks /Delete /TN "MX File Monitor (boot)" /F` }, 500);
    }
    default:
      return json({ errorMessage: 'Unknown action.' }, 400);
  }
}
