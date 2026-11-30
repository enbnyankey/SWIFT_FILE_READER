// The roles this application defines, and the copy Staff 360 keeps of them.
// Staff 360 assigns these to staff; at XAuth login /decode returns the ones a user holds.
// roleId and roleCode must stay the same here and in Staff 360 (sync with: npm run xauth:roles).
// roleCode matches tb_users.role, so local and XAuth users share one set of roles.

export const APP_ROLES = [
  { roleId: '1', roleCode: 'ADMIN', roleName: 'Administrator' },
  { roleId: '2', roleCode: 'REGULAR', roleName: 'Operator' },
  { roleId: '3', roleCode: 'VIEWER', roleName: 'Viewer (read-only)' },
];

// When a user holds several roles, the one with the most permissions wins.
const PRECEDENCE = ['ADMIN', 'REGULAR', 'VIEWER'];

/**
 * The app role for the roles Staff 360 returned, or null when none of them is one of ours.
 * Matches on roleCode only (case-insensitive): it is what this app stores (tb_users.role), and
 * an id alone could grant a role whose code was changed in Staff 360.
 */
export function resolveAppRole(xauthRoles = []) {
  const held = new Set();
  for (const role of Array.isArray(xauthRoles) ? xauthRoles : []) {
    const code = String(role?.roleCode || '').trim().toUpperCase();
    const match = APP_ROLES.find((r) => r.roleCode === code);
    if (match) held.add(match.roleCode);
  }
  return PRECEDENCE.find((code) => held.has(code)) || null;
}
