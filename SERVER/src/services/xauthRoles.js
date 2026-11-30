// Keeps Staff 360's copy of this app's roles in step with APP_ROLES (XAuth Roles API).
// Server-side only: the app key and secret go in headers and must never reach the browser.
import { STAFF360_HOST, XAUTH_APP_KEY, XAUTH_APP_SECRET } from '../config/xauthConfig.js';
import { APP_ROLES } from '../config/appRoles.js';

const base = () => `${String(STAFF360_HOST).replace(/\/$/, '')}/api/v1/xauth/roles`;

const call = async (method, path = '', body) => {
  if (!XAUTH_APP_KEY || !XAUTH_APP_SECRET) {
    throw new Error('XAUTH_APP_KEY and XAUTH_APP_SECRET must be set in SERVER/.env');
  }
  const response = await fetch(`${base()}${path}`, {
    method,
    headers: {
      'X-API-Key': XAUTH_APP_KEY,
      'X-API-Secret': XAUTH_APP_SECRET,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch (_) {
    payload = null;
  }
  // A write can answer 200 with success:false; treat that as a failure too.
  if (!response.ok || payload?.success === false) {
    const reason = payload?.message || payload?.data?.respMessage || text.slice(0, 200) || response.statusText;
    const error = new Error(`${method} ${base()}${path} -> ${response.status}: ${reason}`);
    error.status = response.status;
    throw error;
  }
  return payload;
};

/** Every role Staff 360 holds for this app. */
export const listXAuthRoles = async () => {
  const payload = await call('GET');
  return Array.isArray(payload?.data) ? payload.data : [];
};

/**
 * What has to change in Staff 360 so it matches APP_ROLES.
 * create: missing there. update: there, but with another name/code or deactivated.
 * extra: there but not defined here - reported only; never deleted automatically.
 */
export const planRoleSync = (remoteRoles) => {
  const byId = new Map(remoteRoles.map((r) => [String(r.roleId), r]));
  const create = [];
  const update = [];
  for (const role of APP_ROLES) {
    const remote = byId.get(role.roleId);
    if (!remote) {
      create.push(role);
      continue;
    }
    const changes = {};
    if (remote.roleName !== role.roleName) changes.roleName = role.roleName;
    if (String(remote.roleCode || '').toUpperCase() !== role.roleCode) changes.roleCode = role.roleCode;
    if (String(remote.activeStatus || 'Y').toUpperCase() !== 'Y') changes.activeStatus = 'Y';
    if (Object.keys(changes).length) update.push({ role, changes });
  }
  const ours = new Set(APP_ROLES.map((r) => r.roleId));
  const extra = remoteRoles.filter((r) => !ours.has(String(r.roleId)));
  return { create, update, extra };
};

/** Applies a plan from planRoleSync. `userName` is the staff ID recorded by Staff 360 for audit. */
export const applyRoleSync = async (plan, userName) => {
  const who = String(userName || '').trim();
  if (!who) throw new Error('userName (the staff ID making the change) is required');
  const done = [];
  for (const role of plan.create) {
    await call('POST', '', { ...role, activeStatus: 'Y', userName: who });
    done.push(`created ${role.roleCode} (id ${role.roleId})`);
  }
  for (const { role, changes } of plan.update) {
    await call('PUT', `/${encodeURIComponent(role.roleId)}`, { ...changes, userName: who });
    done.push(`updated ${role.roleCode} (id ${role.roleId}): ${Object.keys(changes).join(', ')}`);
  }
  return done;
};
