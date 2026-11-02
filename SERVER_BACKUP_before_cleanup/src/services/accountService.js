// Self-service account endpoints: registration and password reset for local (tb_users) accounts.
import crypto from 'crypto';
import { hashPassword } from '../utilities/password.js';
import { emailTransporter } from '../utilities/emailTransporter.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const RESET_TOKEN_TTL_MINUTES = Number(process.env.RESET_TOKEN_TTL_MINUTES || 30);
const CONFIGURED_SIGNUP_ROLE = String(process.env.SIGNUP_DEFAULT_ROLE || '').trim();

// Least-privileged first. Admin-like roles are never picked automatically.
const PREFERRED_SIGNUP_ROLES = ['viewer', 'read_only', 'readonly', 'user', 'staff', 'member', 'operator', 'officer', 'analyst'];
const ADMIN_LIKE = /admin|super|root|owner|manager|approver|authori[sz]er/i;

const GENERIC_RESET_MESSAGE = 'If an account exists for this email, a password reset link has been sent.';

const createError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const text = (value) => String(value ?? '').trim();

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Where reset links should point. CLIENT_APP_URL wins; otherwise reuse the
// origin of the XAuth client callback, which is already the client's address.
const getClientBaseUrl = () => {
  const explicit = text(process.env.CLIENT_APP_URL);
  if (explicit) return explicit.replace(/\/$/, '');

  const callback = text(process.env.XAUTH_CLIENT_CALLBACK_URL);
  if (callback) {
    try {
      return new URL(callback).origin;
    } catch (_) {
      // fall through
    }
  }

  return 'http://localhost:6402';
};

const toAccountResponse = (row) => ({
  id: row.user_id,
  username: row.username,
  email: row.email,
  role: row.role,
  fullName: [row.first_name, row.last_name].filter(Boolean).join(' ') || null,
  createdAt: row.created_at,
});

// ─────────── Signup role ───────────

let cachedRoleInfo = null;

// tb_users has a CHECK constraint on role. Read the allowed values from the
// database so sign-up always uses a role the table accepts.
async function getAllowedRoles(pg) {
  const result = await pg.query(`
    SELECT pg_get_constraintdef(c.oid) AS definition
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    WHERE t.relname = 'tb_users' AND c.contype = 'c' AND pg_get_constraintdef(c.oid) ILIKE '%role%'
  `);
  const values = new Set();
  for (const row of result.rows) {
    for (const match of String(row.definition).matchAll(/'([^']+)'/g)) {
      values.add(match[1]);
    }
  }
  return [...values];
}

async function resolveSignupRole(pg) {
  if (cachedRoleInfo) return cachedRoleInfo;

  let allowed = [];
  try {
    allowed = await getAllowedRoles(pg);
  } catch (error) {
    console.warn('[AUTH] Could not read tb_users role constraint', error.message);
  }

  const findAllowed = (role) => allowed.find((value) => value.toLowerCase() === role.toLowerCase());
  let role = null;

  if (CONFIGURED_SIGNUP_ROLE) {
    role = allowed.length === 0 ? CONFIGURED_SIGNUP_ROLE : findAllowed(CONFIGURED_SIGNUP_ROLE) || null;
    if (!role) {
      throw createError(
        500,
        `SIGNUP_DEFAULT_ROLE "${CONFIGURED_SIGNUP_ROLE}" isn't allowed by tb_users. Allowed roles: ${allowed.join(', ')}.`,
      );
    }
  } else if (allowed.length === 0) {
    role = 'user'; // no constraint found — keep the old default
  } else {
    role =
      PREFERRED_SIGNUP_ROLES.map(findAllowed).find(Boolean) ||
      allowed.find((value) => !ADMIN_LIKE.test(value)) ||
      null;
    if (!role) {
      throw createError(
        500,
        `Self sign-up is blocked: every role tb_users allows looks like an admin role (${allowed.join(', ')}). Set SIGNUP_DEFAULT_ROLE in SERVER/.env to choose one deliberately.`,
      );
    }
  }

  cachedRoleInfo = { role, allowed };
  console.log('[AUTH] Sign-up role resolved', cachedRoleInfo);
  return cachedRoleInfo;
}

// ─────────── Registration ───────────

export async function registerUser(pg, payload) {
  const userName = text(payload?.userName || payload?.username);
  const email = text(payload?.email);
  const firstName = text(payload?.firstName);
  const lastName = text(payload?.lastName);
  const password = String(payload?.password ?? '');

  const missing = [
    !firstName && 'first name',
    !lastName && 'last name',
    !email && 'email',
    !userName && 'username',
    !password && 'password',
  ].filter(Boolean);
  if (missing.length) {
    throw createError(400, `Please provide your ${missing.join(', ')}.`);
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw createError(400, 'Please enter a valid email address.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw createError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  const existing = await pg.query(
    `
      SELECT
        BOOL_OR(LOWER(username) = LOWER($1)) AS username_taken,
        BOOL_OR(LOWER(email) = LOWER($2)) AS email_taken
      FROM tb_users
      WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2)
    `,
    [userName, email],
  );
  const { username_taken: usernameTaken, email_taken: emailTaken } = existing.rows[0] || {};
  if (usernameTaken && emailTaken) {
    throw createError(409, 'An account with this username and email already exists. Try signing in instead.');
  }
  if (emailTaken) {
    throw createError(409, 'An account with this email already exists. Try signing in, or reset your password.');
  }
  if (usernameTaken) {
    throw createError(409, `The username "${userName}" is already taken. Please choose another.`);
  }

  const { role, allowed } = await resolveSignupRole(pg);
  const passwordHash = await hashPassword(password);

  let result;
  try {
    result = await pg.query(
      `
        INSERT INTO tb_users (username, password_hash, email, role, first_name, last_name, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        RETURNING user_id, username, email, role, first_name, last_name, created_at
      `,
      [userName, passwordHash, email, role, firstName, lastName],
    );
  } catch (dbError) {
    if (dbError.code === '23505') {
      throw createError(409, 'An account with this username or email already exists.');
    }
    if (dbError.code === '23514') {
      cachedRoleInfo = null;
      throw createError(
        500,
        `Couldn't create the account: tb_users rejected the role "${role}" (${dbError.constraint || 'check constraint'}).` +
          (allowed.length ? ` Allowed roles: ${allowed.join(', ')}. Set SIGNUP_DEFAULT_ROLE in SERVER/.env.` : ''),
      );
    }
    console.error('[AUTH] Registration insert failed', { code: dbError.code, message: dbError.message });
    throw createError(500, `Couldn't create the account: ${dbError.message}`);
  }

  console.log('[AUTH] New local account registered', { userId: result.rows[0].user_id, username: userName });
  return toAccountResponse(result.rows[0]);
}

// ─────────── Password reset ───────────

let resetTableReady = false;

async function ensureResetTable(pg) {
  if (resetTableReady) return;
  await pg.query(`
    CREATE TABLE IF NOT EXISTS tb_password_resets (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  resetTableReady = true;
}

function buildResetEmail({ name, link }) {
  const greeting = name ? `Hi ${name},` : 'Hi,';
  const textBody = [
    greeting,
    '',
    'We received a request to reset the password for your MX File Monitor account.',
    `Use this link to choose a new password (it expires in ${RESET_TOKEN_TTL_MINUTES} minutes):`,
    link,
    '',
    "If you didn't request this, you can ignore this email. Your password won't change.",
  ].join('\n');

  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;background:#f4f6fc;padding:32px 16px;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #e6e9f2;">
      <p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#000083;">MX File Monitor</p>
      <h1 style="margin:0 0 16px;font-size:22px;color:#0b1435;">Reset your password</h1>
      <p style="margin:0 0 12px;font-size:14px;line-height:22px;color:#475467;">${greeting}</p>
      <p style="margin:0 0 24px;font-size:14px;line-height:22px;color:#475467;">
        We received a request to reset your password. This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes.
      </p>
      <a href="${link}" style="display:inline-block;background:#000083;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px;">Choose a new password</a>
      <p style="margin:24px 0 0;font-size:12px;line-height:18px;color:#98a2b3;">
        If the button doesn't work, paste this link into your browser:<br />
        <span style="word-break:break-all;color:#667085;">${link}</span>
      </p>
      <p style="margin:16px 0 0;font-size:12px;line-height:18px;color:#98a2b3;">
        Didn't request this? You can safely ignore this email.
      </p>
    </div>
  </div>`;

  return { text: textBody, html };
}

export async function requestPasswordReset(pg, payload) {
  const email = text(payload?.email);
  if (!email || !EMAIL_PATTERN.test(email)) {
    throw createError(400, 'Please enter a valid email address.');
  }

  await ensureResetTable(pg);

  const userResult = await pg.query(
    `SELECT user_id, username, email, first_name FROM tb_users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
    [email],
  );

  // Same response whether or not the account exists, so emails can't be probed.
  if (userResult.rowCount === 0) {
    console.log('[AUTH] Password reset requested for unknown email', { email });
    return { message: GENERIC_RESET_MESSAGE };
  }

  const user = userResult.rows[0];
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

  // Only the newest link should work.
  await pg.query(
    `UPDATE tb_password_resets SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL`,
    [String(user.user_id)],
  );
  await pg.query(
    `INSERT INTO tb_password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [String(user.user_id), hashToken(token), expiresAt],
  );

  const link = `${getClientBaseUrl()}/reset-password?token=${token}`;
  const { text: textBody, html } = buildResetEmail({ name: user.first_name || user.username, link });

  try {
    await emailTransporter.sendMail({
      from: process.env.MAIL_FROM || process.env.MAIL_USERNAME || process.env.MAIL_USER,
      to: user.email,
      subject: 'Reset your MX File Monitor password',
      text: textBody,
      html,
    });
  } catch (mailError) {
    console.error('[AUTH] Password reset email failed to send', { email: user.email, error: mailError.message });
    throw createError(502, `Couldn't send the reset email: ${mailError.message}`);
  }

  console.log('[AUTH] Password reset email sent', { userId: user.user_id, expiresAt: expiresAt.toISOString() });
  return { message: GENERIC_RESET_MESSAGE };
}

export async function resetPassword(pg, payload) {
  const token = text(payload?.token);
  const newPassword = String(payload?.newPassword ?? payload?.password ?? '');
  const confirmPassword = payload?.confirmPassword;

  if (!token) {
    throw createError(400, 'Reset token is missing. Use the link from your email.');
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    throw createError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  if (confirmPassword !== undefined && confirmPassword !== newPassword) {
    throw createError(400, 'Passwords do not match.');
  }

  await ensureResetTable(pg);

  const client = await pg.connect();
  try {
    await client.query('BEGIN');

    const resetResult = await client.query(
      `
        SELECT id, user_id
        FROM tb_password_resets
        WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
        LIMIT 1
        FOR UPDATE
      `,
      [hashToken(token)],
    );

    if (resetResult.rowCount === 0) {
      throw createError(400, 'This reset link is invalid or has expired. Request a new one.');
    }

    const { id, user_id: userId } = resetResult.rows[0];
    const passwordHash = await hashPassword(newPassword);

    const update = await client.query(
      `UPDATE tb_users SET password_hash = $1 WHERE user_id::text = $2`,
      [passwordHash, userId],
    );
    if (update.rowCount === 0) {
      throw createError(404, 'The account for this reset link no longer exists.');
    }

    await client.query(`UPDATE tb_password_resets SET used_at = NOW() WHERE id = $1`, [id]);
    await client.query('COMMIT');

    console.log('[AUTH] Password reset completed', { userId });
    return { message: 'Your password has been updated. You can now sign in.' };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
