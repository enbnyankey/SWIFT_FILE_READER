# SWIFT_FILE_READER

## Running the app without VS Code

The server and the website run in the background with **PM2**, which restarts them if they stop.

| Double-click | What it does |
| --- | --- |
| `Start MX Monitor.bat` | First time: installs PM2. Every time: rebuilds the website and starts both parts. Use it after copying new files. |
| `Restart MX Monitor.bat` | Restarts both parts (no rebuild). |
| `Stop MX Monitor.bat` | Stops both parts. |
| `Reset MX Monitor.bat` | Clears all file records, logs and notifications (keeps folder paths, users, printers, schedules). Asks you to type YES; saves a safety copy in `SERVER\backups` first. |
| `View Logs.bat` | Shows the live log. Saved logs are in the `logs` folder. |
| `Open at Sign-in.bat` | Run once: each time you sign in to Windows, the app starts (if needed) and the login page opens. No admin rights needed. Log: `logs\signin.log`. |
| `Remove Open at Sign-in.bat` | Undoes Open at Sign-in. |
| `SERVER\setup-database.bat` / `SERVER\export-schema.bat` | Only when moving to a new database: create the tables / copy the table structure. |

Before the first start, stop any `npm run dev` / `npm start` windows - the start script refuses to run
while ports 5050 or 6402 are in use, so two copies never process the same files.

Inside the app: your name (top right) -> **Restart app** restarts the server, the website, or both.
Set `RESTART_ROLES=ADMIN` in `SERVER\.env` to allow only admins to do this.

Live notifications: when a file dropped in a source folder is moved / printed / fails, a pop-up
appears at the top right of every open browser, and the bell keeps the last 50.

## Staff360 (XAuth) sign-in and roles

Staff360 decides who may use this app. At each XAuth sign-in the server reads the user's roles
for this app from Staff360's `/decode` response:

- No access, or none of this app's roles: sign-in is refused ("You do not have access to MX File
  Monitor. Please contact your administrator.") and no account or session is created.
- Roles: `ADMIN` (administrator: setup, users, settings, restart, data reset), `REGULAR`
  (operator: day-to-day work - print, reprint, conversions, notifications) and `VIEWER`
  (read-only: dashboards, enquiry, reports, audit logs; no print, reprint or other actions).
  A user with several roles gets the one with the most permissions.

VIEWER is enforced by the server (`viewerReadOnly` in `SERVER\src\middleware\requireAdmin.js`):
anything other than reading is refused, except a short list of POSTs that only fetch data. The
website also hides Print / Reprint for viewers. Local (username/password) accounts can be given
VIEWER too; an existing database needs `SERVER\database\add_viewer_role.sql` (or run
`setup-database.bat` again) before that role can be saved.

The roles are defined in `SERVER\src\config\appRoles.js`. Staff360 must hold the same roles, so
it can assign them to staff. From `SERVER`, with `STAFF360_HOST`, `XAUTH_APP_KEY` and
`XAUTH_APP_SECRET` set in `SERVER\.env`:

    npm run xauth:roles                              (compare only - changes nothing)
    npm run xauth:roles -- --apply --by <staff ID>   (create / update the roles in Staff360)

`--by` is your own staff ID; Staff360 records it as the person who made the change. Roles that
Staff360 holds but this app doesn't define are listed, never deleted.
