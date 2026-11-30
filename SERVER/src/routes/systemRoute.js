import express from "express";
import { exec } from "child_process";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { getSystemStatus } from "../controllers/systemController.js";
import requireAdmin, { ADMIN_ROLE, localUserIdOf, roleOf } from "../middleware/requireAdmin.js";
import { previewReset, resetData } from "../services/system/resetData.js";
import { readSettings, writeSettings } from "../services/system/settingsStore.js";
import { createUser, deleteUser, setPassword, updateUser } from "../services/system/userAdmin.js";
import { publishEvent } from "../utilities/liveEvents.js";

const systemRoute = express.Router();

systemRoute.get("/getSystemStatus", (req, res) => {
  getSystemStatus(req, res, pgConnectionConfig);
});

// ─────────── Runtime: run & restart the app without VS Code ───────────
// The app is meant to run under PM2 (see Start MX Monitor.bat). PM2 sets pm_id for each process
// and brings a process back automatically when it exits, which is what makes "Restart" possible.
const STARTED_AT = new Date().toISOString();
const CLIENT_PROCESS = process.env.PM2_CLIENT_NAME || "mxfm-client";
const underPm2 = () => process.env.pm_id !== undefined;

const run = (command) =>
  new Promise((resolve, reject) => {
    exec(command, { windowsHide: true, timeout: 30000 }, (error, stdout, stderr) => {
      if (error) reject(new Error((stderr || error.message).trim().split("\n").pop()));
      else resolve(stdout);
    });
  });

// GET /system/runtime - is the app running as a background service, and since when?
systemRoute.get("/runtime", (req, res) => {
  res.json({
    data: {
      managedByPm2: underPm2(),
      processName: process.env.name || null,
      pid: process.pid,
      startedAt: STARTED_AT,
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
    },
  });
});

// POST /system/restart  { target: "server" | "website" | "all" }
systemRoute.post("/restart", requireAdmin, async (req, res) => {
  const target = ["server", "website", "all"].includes(req.body?.target) ? req.body.target : "all";
  try {
    if (!underPm2()) {
      return res.status(409).json({
        errorMessage:
          "The app isn't running as a background service, so it can't restart itself. Close the npm windows and double-click \"Start MX Monitor.bat\" once - after that, Restart works from here.",
      });
    }
    console.log(`[RUNTIME] Restart requested by ${req.auth?.username || req.auth?.sub || "unknown"} (target: ${target})`);
    if (target === "website" || target === "all") {
      // Restart the website a moment later so this reply gets back to the browser first.
      setTimeout(() => {
        run(`pm2 restart ${CLIENT_PROCESS} --update-env`).catch((error) => console.error("[RUNTIME] Website restart failed:", error.message));
      }, target === "all" ? 300 : 800);
    }
    res.status(202).json({ data: { target, serverStartedAt: STARTED_AT } });
    if (target === "server" || target === "all") {
      // Exit cleanly; PM2 starts the server again within a few seconds.
      // process.emit runs server.js's clean shutdown (stop watchers, close DB) - works on Windows too.
      setTimeout(() => process.emit("SIGTERM"), target === "all" ? 2500 : 500);
    }
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

// ─────────── Who am I (role decides what the website shows) ───────────
systemRoute.get("/me", async (req, res) => {
  try {
    const role = await roleOf(req.auth);
    res.json({ data: { userId: req.auth?.sub ?? null, username: req.auth?.username ?? null, role: role || null, isAdmin: role === ADMIN_ROLE } });
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

// ─────────── Reset application data (admins) ───────────
// GET: what would be kept / cleared, with row counts.  POST { confirm: "RESET" }: do it.
systemRoute.get("/reset-data", requireAdmin, async (req, res) => {
  try {
    res.json({ data: await previewReset() });
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

systemRoute.post("/reset-data", requireAdmin, async (req, res) => {
  if (String(req.body?.confirm || "").trim().toUpperCase() !== "RESET") {
    return res.status(400).json({ errorMessage: 'Type RESET to confirm.' });
  }
  try {
    const by = req.auth?.username || `user ${req.auth?.sub ?? "?"}`;
    const result = await resetData({ by });
    publishEvent({ level: "warning", system: null, title: "Application data reset", message: `${by} cleared ${result.cleared.length} tables (${result.deletedRows} rows). Folder paths, users, printers and schedules were kept.` });
    res.json({ data: { ...result, canRestart: underPm2() } });
  } catch (error) {
    res.status(500).json({ errorMessage: `Nothing was deleted: ${error.message}` });
  }
});

// ─────────── Users and roles (admins) ───────────
const allowedRoles = async () => {
  const { rows } = await pgConnectionConfig.query(
    `SELECT pg_get_constraintdef(c.oid) AS def FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
      WHERE t.relname = 'tb_users' AND c.contype = 'c' AND pg_get_constraintdef(c.oid) ILIKE '%role%'`,
  );
  const found = rows.flatMap((r) => [...r.def.matchAll(/'([^']+)'/g)].map((m) => m[1]));
  return found.length ? [...new Set(found)] : ["ADMIN", "REGULAR", "VIEWER"];
};

systemRoute.get("/users", requireAdmin, async (req, res) => {
  try {
    const [{ rows }, roles] = await Promise.all([
      pgConnectionConfig.query(
        `SELECT user_id, username, email, role, first_name, last_name, staff_id, created_at, last_login_at FROM tb_users ORDER BY lower(username)`,
      ),
      allowedRoles(),
    ]);
    res.json({
      data: {
        roles,
        users: rows.map((u) => ({
          id: u.user_id,
          username: u.username,
          name: [u.first_name, u.last_name].filter(Boolean).join(" "),
          firstName: u.first_name || "",
          lastName: u.last_name || "",
          email: u.email,
          staffId: u.staff_id,
          role: u.role,
          createdAt: u.created_at,
          lastLoginAt: u.last_login_at,
          isYou: String(u.user_id) === String(localUserIdOf(req.auth)),
        })),
      },
    });
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

systemRoute.put("/users/:id/role", requireAdmin, async (req, res) => {
  try {
    const roles = await allowedRoles();
    const role = roles.find((r) => r.toUpperCase() === String(req.body?.role || "").toUpperCase());
    if (!role) return res.status(400).json({ errorMessage: `Role must be one of: ${roles.join(", ")}.` });
    const id = Number.parseInt(req.params.id, 10);
    const { rows: target } = await pgConnectionConfig.query("SELECT user_id, username, role FROM tb_users WHERE user_id = $1", [id]);
    if (!target.length) return res.status(404).json({ errorMessage: "User not found." });
    if (String(target[0].role).toUpperCase() === ADMIN_ROLE && role.toUpperCase() !== ADMIN_ROLE) {
      const { rows } = await pgConnectionConfig.query("SELECT count(*)::int AS n FROM tb_users WHERE upper(role) = $1", [ADMIN_ROLE]);
      if (rows[0].n <= 1) return res.status(409).json({ errorMessage: "This is the last administrator. Make someone else an admin first." });
    }
    await pgConnectionConfig.query("UPDATE tb_users SET role = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2", [role, id]);
    console.log(`[USERS] ${req.auth?.username || req.auth?.sub} set ${target[0].username} to ${role}`);
    res.json({ data: { id, username: target[0].username, role } });
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

// ─────────── Add / edit / reset password / delete users (admins) ───────────
const who = (req) => req.auth?.username || `user ${req.auth?.sub ?? "?"}`;
const userId = (req) => Number.parseInt(req.params.id, 10);
const sendUserError = (res, error) => res.status(error.status || 500).json({ errorMessage: error.message });

systemRoute.post("/users", requireAdmin, async (req, res) => {
  try {
    const user = await createUser(req.body || {}, await allowedRoles());
    console.log(`[USERS] ${who(req)} added ${user.username}`);
    res.status(201).json({ data: user });
  } catch (error) {
    sendUserError(res, error);
  }
});

systemRoute.put("/users/:id", requireAdmin, async (req, res) => {
  try {
    const user = await updateUser(userId(req), req.body || {});
    console.log(`[USERS] ${who(req)} edited ${user.username}`);
    res.json({ data: user });
  } catch (error) {
    sendUserError(res, error);
  }
});

systemRoute.put("/users/:id/password", requireAdmin, async (req, res) => {
  try {
    const user = await setPassword(userId(req), req.body?.password);
    console.log(`[USERS] ${who(req)} reset the password of ${user.username}`);
    res.json({ data: user });
  } catch (error) {
    sendUserError(res, error);
  }
});

systemRoute.delete("/users/:id", requireAdmin, async (req, res) => {
  try {
    const user = await deleteUser(userId(req), localUserIdOf(req.auth));
    console.log(`[USERS] ${who(req)} deleted ${user.username}`);
    res.json({ data: user });
  } catch (error) {
    sendUserError(res, error);
  }
});

// ─────────── Automation settings in .env (admins) ───────────
systemRoute.get("/settings", requireAdmin, (req, res) => {
  try {
    res.json({ data: { settings: readSettings(), canRestart: underPm2() } });
  } catch (error) {
    res.status(500).json({ errorMessage: error.message });
  }
});

systemRoute.put("/settings", requireAdmin, (req, res) => {
  try {
    const result = writeSettings(req.body?.values || {}, req.auth?.username || `user ${req.auth?.sub ?? "?"}`);
    res.json({ data: { ...result, settings: readSettings(), canRestart: underPm2() } });
  } catch (error) {
    res.status(error.status || 500).json({ errorMessage: error.message });
  }
});

export default systemRoute;
