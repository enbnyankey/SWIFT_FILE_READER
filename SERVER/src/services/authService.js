import jwt from 'jsonwebtoken';
import { STAFF360_HOST, XAUTH_APP_KEY, XAUTH_APP_SECRET } from '../config/xauthConfig.js';
import { resolveAppRole } from '../config/appRoles.js';
import { verifyPassword } from '../utilities/password.js';

const JWT_SECRET = process.env.JWT_SECRET || process.env.ENCRYPTION_KEY || 'dev-secret-change-me';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

const createError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const toUserResponse = (row, role = null) => ({
  id: row.id,
  staffId: row.staff_id,
  username: row.username,
  fullName: row.full_name,
  email: row.email,
  role,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const NO_ACCESS_CODE = 'XAUTH_NO_ACCESS';

/**
 * The app role this XAuth user may sign in with, from /decode's currentApplicationAccess.
 * Throws 403 (code XAUTH_NO_ACCESS) when Staff 360 grants no access to this app, or only
 * roles this app doesn't define - in that case no local user or session is created.
 */
const requireApplicationAccess = (decodedUser) => {
  const roles = decodedUser?.currentApplicationAccess?.roles;
  const role = decodedUser?.hasApplicationAccess === true && Array.isArray(roles) ? resolveAppRole(roles) : null;
  if (role) return role;

  console.log('[XAUTH] Sign-in refused: no access to this application', {
    staffId: decodedUser?.staffId,
    hasApplicationAccess: decodedUser?.hasApplicationAccess,
    roleCodes: Array.isArray(roles) ? roles.map((r) => r?.roleCode) : null,
  });
  const appName = String(decodedUser?.appName || '').trim() || 'this application';
  const error = createError(403, `You do not have access to ${appName}. Please contact your administrator.`);
  error.code = NO_ACCESS_CODE;
  throw error;
};

const toLocalUserResponse = (row) => ({
  id: row.user_id,
  staffId: null,
  username: row.username,
  fullName: [row.first_name, row.last_name].filter(Boolean).join(' ') || null,
  email: row.email,
  role: row.role,
  createdAt: row.created_at,
  updatedAt: row.last_login_at || row.created_at,
});

const buildToken = (claims) => jwt.sign(claims, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

const normalizeHost = (host) => String(host || '').replace(/\/$/, '');

const normalizeXAuthUserPayload = (payload) => {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const directCandidate = payload.data || payload.user || payload.userInfo || payload.profile || payload.decoded || payload.result || payload.payload;
  if (directCandidate && typeof directCandidate === 'object') {
    if (
      directCandidate.staffId || directCandidate.staff_id || directCandidate.userId || directCandidate.username || directCandidate.email || directCandidate.fullName || directCandidate.full_name
    ) {
      return directCandidate;
    }
  }

  if (
    payload.staffId || payload.staff_id || payload.userId || payload.username || payload.email || payload.fullName || payload.full_name
  ) {
    return payload;
  }

  return null;
};

export const getXAuthLoginUrl = () => {
  if (!XAUTH_APP_KEY) {
    throw createError(500, 'XAUTH_APP_KEY is not configured on the server');
  }

  console.log('[XAUTH] Building signin redirect URL', {
    host: normalizeHost(STAFF360_HOST),
    appKeyPrefix: XAUTH_APP_KEY.slice(0, 4),
  });

  return `${normalizeHost(STAFF360_HOST)}/api/v1/xauth/signin/initiate?app_key=${encodeURIComponent(XAUTH_APP_KEY)}`;
};

const decodeXAuthToken = async (token) => {
  if (!token) {
    throw createError(400, 'Missing token in callback query parameter');
  }

  if (!XAUTH_APP_KEY || !XAUTH_APP_SECRET) {
    console.log('XAuth credentials are not fully configured on the server');
    throw createError(500, 'XAuth credentials are not fully configured on the server');
  }

  console.log('[XAUTH] Starting token decode request', {
    host: normalizeHost(STAFF360_HOST),
    tokenLength: token.length,
    tokenPrefix: token.slice(0, 8),
    appKeyPrefix: XAUTH_APP_KEY.slice(0, 4),
  });

  let response;

  try {
    response = await fetch(`${normalizeHost(STAFF360_HOST)}/api/v1/xauth/decode`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token,
        appKey: XAUTH_APP_KEY,
        appSecret: XAUTH_APP_SECRET,
      }),
    });
  } catch (error) {
    console.log('Error during fetch to XAuth decode endpoint:', error);
    throw createError(403, 'Failed to reach XAuth decode endpoint');
  }

  let payload = null;
  let responseText = '';
  try {
    responseText = await response.text();
    payload = responseText ? JSON.parse(responseText) : null;
  } catch (_) {
    payload = null;
  }

  const normalizedUserPayload = normalizeXAuthUserPayload(payload);
  console.log('[XAUTH] Decode response received', {
    status: response.status,
    ok: response.ok,
    success: payload?.success,
    hasData: Boolean(normalizedUserPayload),
    responseKeys: payload ? Object.keys(payload) : [],
    responseText: responseText ? responseText.slice(0, 1000) : '',
  });

  if (!response.ok) {
    console.log('[XAUTH] Decode request failed', {
      status: response.status,
      payload,
      responseText,
    });

    if (response.status === 401) {
      throw createError(401, payload?.message || payload?.error || 'Invalid or expired XAuth token');
    }

    if (response.status === 403) {
      throw createError(403, payload?.message || payload?.error || 'XAuth decode request was forbidden');
    }

    throw createError(403, payload?.message || payload?.error || payload?.detail || payload?.title || 'XAuth token decode failed');
  }

  if (!normalizedUserPayload) {
    throw createError(403, payload?.message || payload?.error || 'Unexpected decode response from XAuth server');
  }

  const user = normalizedUserPayload;
  const staffId = user.staffId || user.staff_id || user.userId || user.id || user.sub || null;
  if (!staffId) {
    console.log('[XAUTH] Decoded payload missing staffId', { payload, normalizedUserPayload });
    throw createError(403, 'Decoded XAuth payload is missing staffId');
  }

  console.log('[XAUTH] Token decoded successfully', {
    staffId,
    username: user.username,
    email: user.email,
  });

  return {
    ...user,
    staffId,
  };
};

const upsertUserByStaffId = async (pg, user) => {
  const fullName = user.fullName || user.full_name || null;
  console.log('[XAUTH] Upserting local user by staffId', {
    staffId: user.staffId,
    username: user.username,
  });
  let result;
  try {
    result = await pg.query(
    `
      INSERT INTO users (staff_id, username, full_name, email, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      ON CONFLICT (staff_id)
      DO UPDATE SET
        username = EXCLUDED.username,
        full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        updated_at = NOW()
      RETURNING id, staff_id, username, full_name, email, created_at, updated_at
    `,
    [
      String(user.staffId).trim(),
      user.username || null,
      fullName,
      user.email || null,
    ]);
  } catch (dbError) {
    console.error('[XAUTH] DB upsert failed — users table may not exist. Run database/add_users_table_and_staff_id.sql migration.', {
      error: dbError.message,
      code: dbError.code,
      table: dbError.table,
    });
    throw dbError;
  }

  return result.rows[0];
};

export async function processXAuthCallback(pg, token) {
  console.log('[XAUTH] Processing callback token');
  const decodedUser = await decodeXAuthToken(token);
  // Access can change in Staff 360 at any time, so it is checked on every login.
  const role = requireApplicationAccess(decodedUser);
  const localUser = await upsertUserByStaffId(pg, decodedUser);
  console.log('[XAUTH] Local user upsert complete', {
    id: localUser.id,
    staffId: localUser.staff_id,
    username: localUser.username,
  });
  const tokenValue = buildToken({
    sub: localUser.id,
    staffId: localUser.staff_id,
    username: localUser.username,
    role,
    authType: 'xauth',
  });

  console.log('[XAUTH] Session token created for callback user', {
    userId: localUser.id,
    staffId: localUser.staff_id,
    role,
  });

  return {
    token: tokenValue,
    user: toUserResponse(localUser, role),
  };
}

export async function loginUser(pg, payload) {
  const usernameOrEmail = String(payload?.usernameOrEmail || payload?.userName || payload?.email || '').trim();
  const password = String(payload?.password || '').trim();

  console.log('[AUTH] Local login attempt', {
    usernameOrEmail,
    hasPassword: Boolean(password),
  });

  if (!usernameOrEmail || !password) {
    throw createError(400, 'usernameOrEmail and password are required');
  }

  const result = await pg.query(
    `
      SELECT user_id, username, email, role, first_name, last_name, password_hash, created_at, last_login_at
      FROM tb_users
      WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
      LIMIT 1
    `,
    [usernameOrEmail],
  );

  if (result.rowCount === 0) {
    console.log('[AUTH] Local login failed - user not found', { usernameOrEmail });
    throw createError(401, 'Invalid credentials');
  }

  const row = result.rows[0];
  const validPassword = await verifyPassword(password, row.password_hash);
  if (!validPassword) {
    console.log('[AUTH] Local login failed - invalid password', { usernameOrEmail });
    throw createError(401, 'Invalid credentials');
  }

  await pg.query(
    `UPDATE tb_users SET last_login_at = NOW() WHERE user_id = $1`,
    [row.user_id],
  );

  const user = toLocalUserResponse({
    ...row,
    last_login_at: new Date().toISOString(),
  });

  const token = buildToken({
    sub: row.user_id,
    username: row.username,
    role: row.role,
    authType: 'local',
  });

  console.log('[AUTH] Local login successful', {
    userId: row.user_id,
    username: row.username,
  });

  return {
    token,
    user,
  };
}

export async function getCurrentUser(pg, auth) {
  const userId = auth?.sub;
  if (!userId) {
    throw createError(401, 'Invalid or expired token');
  }

  if (auth?.authType === 'local') {
    const localResult = await pg.query(
      `
        SELECT user_id, username, email, role, first_name, last_name, created_at, last_login_at
        FROM tb_users
        WHERE user_id = $1
        LIMIT 1
      `,
      [userId],
    );

    if (localResult.rowCount === 0) {
      throw createError(404, 'User not found');
    }

    return toLocalUserResponse(localResult.rows[0]);
  }

  const result = await pg.query(
    `
      SELECT id, staff_id, username, full_name, email, created_at, updated_at
      FROM users
      WHERE id = $1
      LIMIT 1
    `,
    [userId],
  );

  if (result.rowCount === 0) {
    // Backward compatibility for old local tokens without authType.
    const fallbackLocalResult = await pg.query(
      `
        SELECT user_id, username, email, role, first_name, last_name, created_at, last_login_at
        FROM tb_users
        WHERE user_id = $1
        LIMIT 1
      `,
      [userId],
    );

    if (fallbackLocalResult.rowCount === 0) {
      throw createError(404, 'User not found');
    }

    return toLocalUserResponse(fallbackLocalResult.rows[0]);
  }

  return toUserResponse(result.rows[0], auth?.role || null);
}
