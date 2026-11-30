// Shows, and optionally fixes, the difference between this app's roles (src/config/appRoles.js)
// and the copy Staff 360 keeps of them.
//
//   npm run xauth:roles                                   compare only - changes nothing
//   npm run xauth:roles -- --apply --by P2003007          create / update roles in Staff 360
//
// --by is your own staff ID: Staff 360 records it as the person who made the change.
// Uses STAFF360_HOST, XAUTH_APP_KEY and XAUTH_APP_SECRET from SERVER\.env.
// Roles in Staff 360 that this app doesn't define are listed, never deleted.
import 'dotenv/config';
import { STAFF360_HOST } from '../../src/config/xauthConfig.js';
import { APP_ROLES } from '../../src/config/appRoles.js';
import { applyRoleSync, listXAuthRoles, planRoleSync } from '../../src/services/xauthRoles.js';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const byIndex = args.indexOf('--by');
const by = byIndex >= 0 ? args[byIndex + 1] : '';

const main = async () => {
  console.log(`Staff 360: ${STAFF360_HOST}`);
  console.log(`This app defines: ${APP_ROLES.map((r) => `${r.roleCode} (id ${r.roleId})`).join(', ')}\n`);

  const remote = await listXAuthRoles();
  console.log(remote.length ? 'Staff 360 holds:' : 'Staff 360 holds no roles for this app yet.');
  for (const r of remote) {
    console.log(`  id ${r.roleId}  ${r.roleCode}  "${r.roleName}"  active=${r.activeStatus}`);
  }

  const plan = planRoleSync(remote);
  const pending = plan.create.length + plan.update.length;
  console.log('');
  for (const r of plan.create) console.log(`  to create: ${r.roleCode} (id ${r.roleId}) "${r.roleName}"`);
  for (const { role, changes } of plan.update) console.log(`  to update: ${role.roleCode} (id ${role.roleId}) ${JSON.stringify(changes)}`);
  for (const r of plan.extra) console.log(`  not defined in this app (left as is): ${r.roleCode} (id ${r.roleId})`);
  if (!pending) {
    console.log('In sync - nothing to do.');
    return;
  }
  if (!apply) {
    console.log(`\n${pending} change(s) needed. Run again with --apply --by <your staff ID> to make them.`);
    return;
  }
  if (!by) throw new Error('--apply needs --by <your staff ID>');

  const done = await applyRoleSync(plan, by);
  done.forEach((line) => console.log(`  ${line}`));
  console.log('\nDone.');
};

main().catch((error) => {
  console.error(`\nFailed: ${error.message}`);
  process.exit(1);
});
