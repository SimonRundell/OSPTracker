# OSP Hours Tracker — Development Notes

Notes for future maintainers covering design decisions, known limitations,
and planned improvements.

Author: Simon Rundell, Exeter College 
Last updated: 2026-12-08

---

## Version History

### 0.1.0 (2026-12-08)

- Multi-select student enrolment: `EnrolStudentsModal` rewritten as a
  checkbox table with per-row access arrangements (time extension, rest
  breaks, notes); backed by the new `bulk_enrol_students` action in
  `projects.php`.
- Fixed `attendance.php` `get_for_session` omitting `session_date` and
  `session_type` from its session query, leaving those fields blank on
  the Attendance Entry page.
- Fixed `public/.htaccess` carrying a stale `/osp-tracker/` subfolder
  `RewriteBase` left over from an earlier deployment layout; the app is
  deployed at the domain root (`vite.config.js` `base: '/'`), so the old
  rewrite target 404'd on every hard refresh of a deep route in
  production. Rewritten to the generic root-deploy fallback pattern.
- Fixed a foreign-key drop-order bug in `data/xfer.sql` (children must be
  dropped before parents regardless of `foreign_key_checks`), which
  blocked importing transfer data on live.
- Fixed a PHP 8.0-only `str_starts_with()` call and a stray `.env.local`
  leaking `localhost:8080` into the production bundle (see incidents
  below).

---

## Architecture Decisions

### No Composer (PHP)

The JWT implementation is hand-rolled HS256 in `jwt_helpers.php` — no
Composer dependency manager, no `vendor/` directory. This was a deliberate
choice for single-server deployments where Composer may not be available or
where keeping the deployment footprint minimal is preferred.

**Trade-off:** If more complex token handling is needed (e.g. RS256, JWKS,
token refresh), migrating to a library like `firebase/php-jwt` via Composer
would be the right move. The `jwt_helpers.php` functions can be replaced
with Composer equivalents without touching any endpoint files.

### Single `App.css`

All styles live in one file. This keeps the project simple and
print styles co-located with screen styles. If the project grows
significantly, consider CSS Modules per component, but the current
approach avoids build complexity and works well at this scale.

### No State Management Library

Global state is limited to auth (JWT + user object). React Context is
sufficient. If the app grows to require cross-component shared data
(e.g. a live session timer, multi-tab notifications), adding Zustand
or Jotai would be a lightweight upgrade path.

### Action-based API (Single Endpoint per Resource)

Each PHP file handles all actions for one resource via a `switch` on
`$data['action']`. This was chosen over RESTful routing to avoid the
complexity of an Apache routing layer or a PHP micro-framework. It
works well at this scale.

**Trade-off:** Not idiomatic REST. If you want to expose the API to
third-party consumers or build a mobile app, converting to a REST or
GraphQL API would be preferable.

### Frontend Config Fetch is Same-Origin by Default

`src/config.js` fetches `api/config.php` using a path relative to the
frontend's own origin (`import.meta.env.BASE_URL`), not an absolute URL.
This works with zero configuration once the built app and `api/` are
served from the same host:port, which is the case in production and on a
single-port local stack (e.g. Laragon on `localhost:80`).

It breaks on a dev machine that splits the frontend (`vite dev`, e.g.
`:5173`) and the PHP backend (e.g. Apache on `:8080`) across two ports:
Vite finds `api/config.php` on disk and serves it as a static file (raw
PHP source) instead of proxying it to PHP for execution, so `getConfig()`
fails to parse JSON and nothing past the login screen works — regardless
of whether the DB credentials or admin password are correct.

**Fix:** `VITE_API_BASE` in `.env.development.local` (see README →
Configuration) overrides the relative lookup with an absolute URL straight
to the PHP webserver. Unset on any machine where frontend and `api/` share
an origin.

### Incident: 500 from `auth.php` on live — `str_starts_with()` needs PHP 8.0+ (2026-12-08)

`jwt_helpers.php`'s `require_auth()` used `str_starts_with($auth, 'Bearer ')`,
a PHP 8.0+ function. The public `login` action never calls `require_auth()`
so login worked fine, but every other action (including `change_password`,
hit immediately after a forced-password-change login) called it and fatally
errored with a blank HTTP 500 on any host running PHP < 8.0 — Hostinger's
shared hosting lets you pick the PHP version per site, and this one wasn't
set to 8.0+.

**Fix:** replaced it with `substr($auth, 0, 7) !== 'Bearer '`, which works
on PHP 7.x and 8.x alike. Keep `/api` PHP 7.4-compatible going forward
unless the live site's PHP version is confirmed 8.0+ — grep for
`str_starts_with|str_contains|str_ends_with|\?->|readonly |enum |match\(`
before relying on newer syntax.

### Incident: `localhost:8080` leaked into the live production bundle (2026-12-08)

The dev override above was originally placed in a file named `.env.local`,
not `.env.development.local`. Vite loads `.env.local` in **every** mode,
including `vite build` for production — only `.env.development.local` is
scoped to dev. A production build run on this dev machine while
`.env.local` was present baked `http://localhost:8080/api` straight into
`dist/assets/index-*.js`, and that build was deployed to Hostinger,
breaking the live site (it was calling back to a dev machine's localhost).

**Fix:** renamed `.env.local` → `.env.development.local`, confirmed via
`grep -rl "localhost:8080" dist` that a fresh `npm run build` no longer
contains it, and redeployed. **Always grep a production `dist/` build for
`localhost` before deploying it**, as a cheap safety net against this
exact class of mistake recurring (any future stray `.env.local`,
`.config.json` override, etc.).

### Incident: hard refresh 404'd on live — stale `/osp-tracker/` subfolder path in `.htaccess` (2026-12-08)

`public/.htaccess` still had `RewriteBase /osp-tracker/` and rewrote
unmatched requests to `/osp-tracker/index.html`, left over from an earlier
deployment layout. The app has been deployed at the domain root since
(`vite.config.js` `base: '/'`, `apiBase` with no subfolder), so on live
Hostinger, refreshing any client-side route (e.g. `/projects/5`) hit the
old rewrite target, which didn't exist at the root, and 404'd instead of
falling back to `index.html`.

**Fix:** rewritten to the generic pattern — resolve real files/directories
as-is, fall back everything else to `index.html` with no hardcoded path
prefix. Matches the root `.htaccess` pattern used across other Exeter
College projects. `dist/` must be rebuilt (`npm run build`) and
re-uploaded whole for the fix to take effect; the old `dist/.htaccess` on
disk doesn't update itself.

### Incident: Attendance Entry page showed blank Date/Type (2026-12-08)

`attendance.php`'s `get_for_session` query only selected `project_id,
start_time, end_time` from `osp_sessions`, omitting `session_date` and
`session_type`. The frontend (`AttendanceEntryPage.jsx`) reads both to
populate the info panel, so they rendered as empty.

**Fix:** added both columns to the `SELECT`. No frontend change needed —
it was already reading the right field names, just never receiving them.

### Licence Footer and `CMFloatAd`

`src/components/shared/Footer.jsx` renders the CC BY-NC-SA 4.0 precis and
badge (`public/CC_BY_NC_SA.png`); `src/cmFloatAd.jsx` is a self-contained
branding banner dropped in unmodified from other Exeter College projects
(it injects its own `<style>` tag — see the comment in that file before
editing it). Both are mounted once in `App.jsx`, outside `<Routes>`, so
they show on every page including the login screen.

### `dbport` in `api/.config.json`

`api/db.php` passes `$config['dbport'] ?? 3306` as mysqli's 5th
constructor argument. Added because a local dev stack may run MySQL/MariaDB
on a non-default port (Hostinger and Dreamhost both use the standard 3306,
so this is a no-op there). Optional — omit it to get the old default
behaviour.

---

## Known Limitations

### No Token Refresh

JWTs are issued with an 8-hour lifetime and there is no refresh mechanism.
A user active near the expiry boundary will be logged out mid-session.

**Fix:** Add a `refresh_token` action to `auth.php` that issues a new
token if the existing one is valid but within (say) 30 minutes of expiry.
In `AuthContext`, set a `setTimeout` to call refresh before expiry.

### No CSRF Protection

The API uses JWT Bearer tokens (not cookies), so traditional CSRF attacks
do not apply. However, if `api/.config.json` CORS is ever loosened to
allow external origins, review this.

### Passwords in Temporary State

When a staff account is created or a password is reset, the plain
temporary password is returned in the API response JSON and displayed
in the UI. It is the admin's responsibility to communicate it securely.
The password is not logged or stored after hashing.

### `server.log` Growth

`api/server.log` has no automatic rotation. On a busy server, it will
grow indefinitely. Use `logrotate` (Linux) or schedule a cleanup task.

### Excel Time Columns

Session start/end times are exported as `HH:MM` strings rather than
Excel time values. This means Excel arithmetic on time columns (e.g.
summing durations) will not work natively. This was intentional to
avoid Excel's date-serial format complexity.

### Session Type is Immutable After Creation

`session_type` ('class' or 'individual') cannot be changed after a session
is created. This prevents data inconsistency (individual sessions have a
pre-created attendance record for one student). If this is needed, the
fix involves deleting and recreating the session.

### `students.php` create/update Accessible to All Staff

The instructions specified staff can create and update student records
(not admin-only). If this should be admin-only, add `require_admin($jwtPayload)`
at the top of those two cases in `students.php`.

---

## Suggested Future Enhancements

### 1. JWT Token Refresh

As noted above — implement `refresh_token` action in `auth.php` and a
client-side auto-refresh timer in `AuthContext`.

### 2. Email Notifications

When a staff account is created or a password is reset, email the
temporary password directly rather than displaying it in the UI.
PHP's `mail()` function or a library like PHPMailer would work.
Store SMTP config in `api/.config.json`.

### 3. Session Edit UI

Currently, sessions can only be deleted and re-created by admins.
The `sessions.php` `update` action is implemented server-side but there
is no edit button in the UI. Add an edit button to the session row in
`SessionListPage` that opens a pre-populated `SessionFormModal`.

### 4. Student Detail Drilldown

The `attendance.php` `get_student_summary` action and the API function
`getStudentSummary` are implemented but not wired to any UI component.
A student-detail modal or page on `ProjectDetailPage` would let supervisors
see an individual student's full session-by-session history.

### 5. Multi-Project Enrolment View

Currently, a student's involvement across multiple projects is only visible
project-by-project. A "Student Profile" page showing all projects and
running totals for a student would be useful for exam officers.

### 6. Audit Log UI

Events are written to `server.log` as plain text. An admin page showing
a filterable, paginated view of recent log entries would improve
auditability. This could be a simple PHP script reading the log file.

### 7. Password Strength Meter

The change-password form validates on submit. A real-time strength meter
(e.g. using `zxcvbn`) would improve the user experience.

### 8. Bulk Student Import — DONE (2026-12-08)

Implemented as the `bulk_import` action in `students.php` plus
`BulkImportStudentsModal` (Admin → Students → Bulk Import). Takes a
CSV/Excel file (parsed client-side with SheetJS — candidate_number,
cis_ref, surname, first_name, header names matched case-insensitively),
previews rows before submitting, and reports per-row results. Existing
candidate numbers are skipped, never overwritten; capped at 1000 rows per
call.

### 9. Multi-Select Student Enrolment — DONE (2026-12-08)

Implemented as the `bulk_enrol_students` action in `projects.php` plus a
rewritten `EnrolStudentsModal` (Project Detail → Enrol Students). Shows a
checkbox table of all unenrolled students with per-row access arrangements
(time extension, rest breaks, notes) set inline, select-all, and a results
screen after submission.

### 10. Academic Year Rollover

At the start of each year, admins need to create new projects and
re-enrol students. A "Copy Project" feature that creates a new project
with the same students (but no sessions or attendance) would streamline
this.

### 11. Per-Session Notes for Students

Currently, the `session_attendance` table stores only `minutes_present`.
Adding an optional `notes` column would allow supervisors to record
reasons for absences or partial attendance.

### 12. TypeScript Migration

The project is plain JavaScript. If the team grows or the codebase
expands significantly, migrating to TypeScript would improve IDE support,
catch type errors at compile time, and make the API layer's data shapes
self-documenting. The migration path with Vite is straightforward.

### 13. Automated Testing

No tests currently exist. Priorities for test coverage:

- **Backend (PHPUnit):** `jwt_helpers.php` functions; attendance upsert
  transaction; the 409-then-confirm pattern for unenrol/delete.
- **Frontend (Vitest + React Testing Library):** `AuthContext` token
  expiry and restoration; `AttendanceEntryPage` warning logic; export
  functions in `ExportButtons`.

### 14. Nginx Support

The application ships with an Apache `.htaccess` rewrite rule. An Nginx
equivalent config block would be:

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

### 15. Dark Mode

The CSS custom properties in `:root` make adding a dark theme
straightforward. Add a `[data-theme="dark"]` attribute variant to
`App.css` and a theme toggle in `NavBar`. User preference could be
persisted to `localStorage`.

---

## Code Conventions

### PHP

- All queries use `mysqli` prepared statements. Never concatenate
  user-supplied data into SQL.
- All inputs are sanitised with `trim()` and `strip_tags()` before use.
- Every endpoint file calls `require_auth($config)` at the top (except
  the `login` action in `auth.php` which handles it case-by-case).
- `send_response()` exits — do not put code after it expecting it to run.
- Every endpoint starts with `require_once __DIR__ . '/cors.php';` then
  `require_once __DIR__ . '/db.php';` (CORS headers, then config/DB/helpers).
  This replaces the old `setup.php` bootstrap so the CORS layer is reusable
  and matches the shared `cors.php` convention used across other projects.
  Nothing requires `api/setup.php` any more — it's dead code kept on disk
  only because this assistant's tooling was blocked from deleting it;
  delete it by hand along with `api/test.php` (a stray debug script with a
  hardcoded password hash, unrelated to the app).
- Tables and views are prefixed `osp_` (e.g. `osp_staff`, `osp_sessions`)
  so the database can be shared with other projects without name clashes.

### JavaScript / JSX

- All API calls go through `src/api/api.js`. No `fetch()` or `axios`
  imports in components.
- Use `async/await` with `try/catch`. Set an error state string and
  display it in an `.alert-danger` div.
- No inline styles. All classes come from `App.css`.
- Named exports for components; default export for the file.

### CSS

- Use CSS custom properties (`var(--colour-*)`) for all colours.
- Class names use kebab-case. BEM-lite naming (e.g. `.modal-header`,
  `.modal-body`, `.modal-footer`).
- Add all new styles to `App.css`. Do not create component-level CSS files.

---

## Deployment Checklist

Before going live:

- [ ] `api/.config.json` has real credentials, a strong `jwt_secret`, and the correct `apiBase` HTTPS URL
- [ ] `setup_admin.php` has been deleted from the server
- [ ] Default admin password has been changed
- [ ] HTTPS is configured on the web server
- [ ] `npm run build` produces no errors

`server.log` and `api/.config.json` are already denied to the browser by
the `<FilesMatch "\.(json|log)$">` block in `api/.htaccess` — confirm it
made it to the live server (some hosts ignore `.htaccess` unless
`AllowOverride` is enabled for that directory).

---

## Database Migration Notes

If the schema needs to change in future versions:

1. Write a migration SQL file (e.g. `data/migrations/002_add_student_notes.sql`).
2. Apply it with `mysql -u root -p osp_tracker < data/migrations/002_...sql`.
3. Update the view definitions in `data/osp_tracker.sql` if views are affected.
4. Update the corresponding PHP endpoint and React component.

There is no migration framework — migrations are applied manually.
Keep a numbered sequence and document what each one does.

---

## Dependency Versions (at build time)

| Package          | Version  |
|------------------|----------|
| react            | 18.x     |
| react-dom        | 18.x     |
| react-router-dom | 6.x      |
| axios            | 1.x      |
| xlsx (SheetJS)   | 0.18.x   |
| vite             | 8.x      |

Check `package.json` for exact pinned versions.
