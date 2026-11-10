// PM2 runs the MX File Monitor in the background: no VS Code or npm windows needed.
// Started by "Start MX Monitor.bat". PM2 restarts either part automatically if it stops.
const path = require('path');

const ROOT = __dirname;
const LOGS = path.join(ROOT, 'logs');
// "start" = built website (fast, stable). "dev" = development mode (used if the build fails).
const CLIENT_MODE = process.env.MXFM_CLIENT_MODE === 'dev' ? 'dev' : 'start';
const CLIENT_PORT = process.env.MXFM_CLIENT_PORT || '6402';

const common = {
  interpreter: 'node',
  autorestart: true,
  watch: false,
  windowsHide: true,
  min_uptime: '20s',
  max_restarts: 30,
  exp_backoff_restart_delay: 2000, // waits longer between restarts if something keeps failing
  kill_timeout: 10000,
  time: true,
  merge_logs: true,
};

module.exports = {
  apps: [
    {
      ...common,
      name: 'mxfm-server',
      cwd: path.join(ROOT, 'SERVER'),
      script: 'src/server.js',
      max_memory_restart: '1G',
      out_file: path.join(LOGS, 'server.log'),
      error_file: path.join(LOGS, 'server-error.log'),
    },
    {
      ...common,
      name: 'mxfm-client',
      cwd: path.join(ROOT, 'CLIENT'),
      script: path.join(ROOT, 'CLIENT', 'node_modules', 'next', 'dist', 'bin', 'next'),
      args: CLIENT_MODE === 'dev' ? `dev --webpack -p ${CLIENT_PORT}` : `start -p ${CLIENT_PORT}`,
      max_memory_restart: CLIENT_MODE === 'dev' ? '2G' : '1G',
      env: { NODE_ENV: CLIENT_MODE === 'dev' ? 'development' : 'production' },
      out_file: path.join(LOGS, 'website.log'),
      error_file: path.join(LOGS, 'website-error.log'),
    },
  ],
};
