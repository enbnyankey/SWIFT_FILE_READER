// Allow the request only for ADMIN users. Runs after authenticateToken (req.auth is the JWT).
// Local logins carry the role in the token; XAuth (Staff360) tokens don't, so the role is
// looked up in tb_users - always from the database, so a role change applies straight away.
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

export const ADMIN_ROLE = 'ADMIN';

export const roleOf = async (auth = {}) => {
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

/** Admin only for changes (POST/PUT/PATCH/DELETE); reading stays open to every signed-in user. */
export const adminForChanges = (req, res, next) => (req.method === 'GET' || req.method === 'HEAD' ? next() : requireAdmin(req, res, next));
