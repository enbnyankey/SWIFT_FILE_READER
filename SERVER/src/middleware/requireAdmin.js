// Allow the request only for ADMIN users. Runs after authenticateToken (req.auth is the JWT).
// Local logins: the role is looked up in tb_users - always from the database, so a role change
// applies straight away. XAuth (Staff 360) logins: the role comes from the user's Staff 360
// assignment, checked at every login and carried in the token. Their `sub` is an id in the
// separate `users` table, so it must never be looked up in tb_users.
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

export const ADMIN_ROLE = 'ADMIN';

/** The signed-in user's tb_users id, or null for an XAuth user (their id is in `users`). */
export const localUserIdOf = (auth = {}) => (auth.authType === 'xauth' ? null : auth.sub ?? null);

export const roleOf = async (auth = {}) => {
    if (auth.authType === 'xauth') return String(auth.role || '').toUpperCase();
    if (auth.sub !== undefined && auth.sub !== null) {
        const { rows } = await pgConnectionConfig
            .query('SELECT role FROM tb_users WHERE user_id = $1', [auth.sub])
            .catch(() => ({ rows: [] }));
        if (rows[0]?.role) return String(rows[0].role).toUpperCase();
    }
    return String(auth.role || '').toUpperCase();
};

export default async function requireAdmin(req, res, next) {
    try {
        const role = await roleOf(req.auth);
        if (role === ADMIN_ROLE) return next();
        return res.status(403).json({ errorMessage: 'Only administrators can do this. Ask an admin to change it, or to make you an admin.' });
    } catch (error) {
        return res.status(500).json({ errorMessage: error.message });
    }
}

export const VIEWER_ROLE = 'VIEWER';

// POSTs that only read data (the old API fetches some records with POST). Viewers may use these.
const VIEWER_READ_POSTS = new Set([
    '/reports/table-pdf',
    '/tbNotifications/getNotificationsByUserId',
    '/tbSwiftAuditLogs/getSwiftAuditLogByLogType',
    '/tbSwiftAuditLogs/getSwiftAuditLogByConversionId',
    '/tbSwiftAuditLogs/getSwiftAuditLogById',
    '/tbSwiftConversions/getSwiftConversionByType',
    '/tbSwiftConversions/getSwiftConversionById',
    '/tbUserAuditLogs/getUserAuditLogById',
    '/tbUserAuditLogs/getUserAuditLogByUserName',
]);

/**
 * VIEWER is read-only: it may read anything a signed-in user can (GET), plus the read-only POSTs
 * above. Every other change - print, reprint, convert, send email, mark printed - is refused.
 * Deny by default, so a new action route is closed to viewers without anyone remembering to.
 * Runs after authenticateToken. Other roles pass straight through.
 */
export async function viewerReadOnly(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
    const path = String(req.originalUrl || '').split('?')[0].replace(/\/+$/, '');
    try {
        if ((await roleOf(req.auth)) !== VIEWER_ROLE || VIEWER_READ_POSTS.has(path)) return next();
        return res.status(403).json({ errorMessage: 'Your role is read-only. Ask an administrator if you need to print, convert or send files.' });
    } catch (error) {
        return res.status(500).json({ errorMessage: error.message });
    }
}

/** Admin only for changes (POST/PUT/PATCH/DELETE); reading stays open to every signed-in user. */
export const adminForChanges = (req, res, next) => (req.method === 'GET' || req.method === 'HEAD' ? next() : requireAdmin(req, res, next));
