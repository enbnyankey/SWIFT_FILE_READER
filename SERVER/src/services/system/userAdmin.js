// Setup > Users (admins only): add, edit, reset password, delete.
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';
import { hashPassword } from '../../utilities/password.js';

const MIN_PASSWORD = 8;
const httpError = (status, message) => Object.assign(new Error(message), { status });

const clean = (v) => String(v ?? '').trim();
const validate = (input, { partial = false } = {}) => {
    const out = {};
    const has = (k) => input[k] !== undefined;
    if (!partial || has('username')) {
        const username = clean(input.username);
        if (!/^[A-Za-z0-9._@-]{3,50}$/.test(username)) throw httpError(400, 'Username: 3-50 characters, letters, numbers and . _ - @ only (no spaces).');
        out.username = username;
    }
    if (!partial || has('email')) {
        const email = clean(input.email).toLowerCase();
        if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, 'Enter a valid email address.');
        out.email = email;
    }
    for (const [key, label] of [['firstName', 'First name'], ['lastName', 'Last name']]) {
        if (!partial || has(key)) {
            const v = clean(input[key]);
            if (!v || v.length > 50) throw httpError(400, `${label} is required (up to 50 characters).`);
            out[key] = v;
        }
    }
    if (has('staffId')) {
        const v = clean(input.staffId);
        if (v.length > 20) throw httpError(400, 'Staff ID: up to 20 characters.');
        out.staffId = v || null;
    }
    return out;
};

const checkPassword = (password) => {
    const p = String(password ?? '');
    if (p.length < MIN_PASSWORD) throw httpError(400, `The password must be at least ${MIN_PASSWORD} characters.`);
    if (p.length > 128) throw httpError(400, 'The password is too long.');
    return p;
};

// Friendly messages for the unique columns.
const explainDb = (error) => {
    if (error?.code === '23505') {
        const c = String(error.constraint || '');
        if (c.includes('username')) return httpError(409, 'That username is already taken.');
        if (c.includes('email')) return httpError(409, 'Another user already has that email address.');
        if (c.includes('staff')) return httpError(409, 'Another user already has that staff ID.');
        return httpError(409, 'That user already exists.');
    }
    if (error?.code === '23514') return httpError(400, 'That role is not allowed.');
    return error;
};

const adminCount = async (client = pgConnectionConfig) =>
    (await client.query("SELECT count(*)::int AS n FROM tb_users WHERE upper(role) = 'ADMIN'")).rows[0].n;

export const createUser = async (input, allowedRoles) => {
    const v = validate(input);
    const password = checkPassword(input.password);
    const role = allowedRoles.find((r) => r.toUpperCase() === clean(input.role || 'REGULAR').toUpperCase());
    if (!role) throw httpError(400, `Role must be one of: ${allowedRoles.join(', ')}.`);
    try {
        const { rows } = await pgConnectionConfig.query(
            `INSERT INTO tb_users (username, password_hash, email, role, first_name, last_name, staff_id, full_name, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
             RETURNING user_id, username`,
            [v.username, await hashPassword(password), v.email, role, v.firstName, v.lastName, v.staffId ?? null, `${v.firstName} ${v.lastName}`],
        );
        return rows[0];
    } catch (error) {
        throw explainDb(error);
    }
};

export const updateUser = async (id, input) => {
    const v = validate(input, { partial: true });
    const sets = [];
    const values = [];
    const add = (col, val) => {
        values.push(val);
        sets.push(`${col} = $${values.length}`);
    };
    if (v.username !== undefined) add('username', v.username);
    if (v.email !== undefined) add('email', v.email);
    if (v.firstName !== undefined) add('first_name', v.firstName);
    if (v.lastName !== undefined) add('last_name', v.lastName);
    if (v.staffId !== undefined) add('staff_id', v.staffId);
    if (!sets.length) throw httpError(400, 'Nothing to change.');
    if (v.firstName !== undefined || v.lastName !== undefined) {
        values.push(v.firstName ?? null, v.lastName ?? null);
        const f = values.length - 1;
        const l = values.length;
        sets.push(`full_name = trim(concat_ws(' ', COALESCE($${f}, first_name), COALESCE($${l}, last_name)))`);
    }
    values.push(id);
    try {
        const { rows } = await pgConnectionConfig.query(
            `UPDATE tb_users SET ${sets.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE user_id = $${values.length} RETURNING user_id, username`,
            values,
        );
        if (!rows.length) throw httpError(404, 'User not found.');
        return rows[0];
    } catch (error) {
        throw explainDb(error);
    }
};

export const setPassword = async (id, password) => {
    const p = checkPassword(password);
    const { rows } = await pgConnectionConfig.query(
        'UPDATE tb_users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2 RETURNING user_id, username',
        [await hashPassword(p), id],
    );
    if (!rows.length) throw httpError(404, 'User not found.');
    // Any "forgot password" links still open for this user stop working.
    await pgConnectionConfig.query('UPDATE tb_password_resets SET used_at = now() WHERE user_id = $1 AND used_at IS NULL', [String(id)]).catch(() => {});
    return rows[0];
};

export const deleteUser = async (id, actingUserId) => {
    if (String(id) === String(actingUserId)) throw httpError(409, "You can't delete your own account. Ask another admin.");
    const client = await pgConnectionConfig.connect();
    try {
        await client.query('BEGIN');
        const { rows } = await client.query('SELECT user_id, username, role FROM tb_users WHERE user_id = $1 FOR UPDATE', [id]);
        if (!rows.length) throw httpError(404, 'User not found.');
        if (String(rows[0].role).toUpperCase() === 'ADMIN' && (await adminCount(client)) <= 1) {
            throw httpError(409, 'This is the last administrator. Make someone else an admin first.');
        }
        // Keep their history, just unlink it from the deleted account.
        await client.query('UPDATE tb_notifications SET user_id = NULL WHERE user_id = $1', [id]);
        await client.query('UPDATE tb_swift_conversions SET updated_by = NULL WHERE updated_by = $1', [id]);
        await client.query('UPDATE tb_user_audit_logs SET action_made_by = NULL WHERE action_made_by = $1', [id]);
        await client.query('DELETE FROM tb_password_resets WHERE user_id = $1', [String(id)]);
        await client.query('DELETE FROM tb_users WHERE user_id = $1', [id]);
        await client.query('COMMIT');
        return rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw explainDb(error);
    } finally {
        client.release();
    }
};
