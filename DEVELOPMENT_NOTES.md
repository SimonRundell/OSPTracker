# OSP Hours Tracker — Development Notes

Notes for future maintainers covering design decisions, known limitations,
and planned improvements.

Author: Simon Rundell, Exeter College 
Last updated: 2026-12-11

---

## Version History

### 0.4.4 (2026-12-11)

Added a filter box to the Admin screen's Staff, Students and Projects
tabs (`StaffManager`, `StudentManager`, `ProjectManager`), each matching
case-insensitively as you type against the fields that identify that
row: username/name/email for staff, surname/first name/candidate
number/CIS reference for students, name/year/centre number for
projects. Filtering is client-side over the already-loaded list — these
tables are small (tens to low hundreds of rows) so no server round-trip
is needed. Each table shows a "No X match "..."" empty state when the
filter narrows to zero rows; the Staff table had no empty-state row at
all before this, so one was added.

The filter input (`.filter-input`) is a new, separate style from the
existing `.form-group input:focus` pattern — it gets a real visible
`outline`, not just a border colour change, per this project's own
accessibility rule that every focusable element needs a visible focus
ring. Added a reusable `.sr-only` utility class so the filter's `<label>`
can stay in the accessibility tree without being shown visually next to
its placeholder text.

### 0.4.3 (2026-12-11)

Added a global loading overlay: a semi-opaque full-screen backdrop with a
rotating spinner (`GlobalLoadingOverlay`, mounted once in `App.jsx`),
shown whenever at least one API call is in flight. Previously the only
feedback during a slow request was per-page "Loading…" text or — on a
save inside a modal — nothing at all, which matters on the live Hostinger
host and was also visible locally once the dev PHP/Apache stack was under
any load.

Every request already funnels through the single `apiPost()` choke point
in `src/api/api.js`, so the hook-in is one `startRequest()`/`endRequest()`
pair wrapped around the `axios.post()` call there — no per-component
wiring needed. The in-flight count itself lives in a tiny framework-free
pub/sub module, `src/utils/loadingBus.js`, so `api.js` doesn't need to
import React; `GlobalLoadingOverlay` just subscribes to it.

The overlay waits 150ms before showing itself, so a fast local response
never flickers it on — confirmed with Playwright against a real (not
artificially delayed) request, where the dev Apache/PHP stack's own
latency was enough on its own to show it clearing correctly once the
request settles. Sits at `z-index: 2100`, above the existing
`.modal-overlay` (2000), so a save from inside a modal is still visibly
blocked. `role="status"` + `aria-live="polite"` for screen readers;
under `prefers-reduced-motion: reduce` the ring stops rotating and pulses
opacity instead, rather than removing the loading cue entirely.

### 0.4.2 (2026-12-10)

Fixed: the Rest Breaks checkbox in the "Edit Access Arrangements" modal
(`ProjectDetailPage`) looked unresponsive — clicking it never visibly
toggled — even though the correct value was being saved underneath.
Cause: `checked={!!parseInt(editingPs.rest_breaks)}` worked for the
initial `"0"`/`"1"` string loaded from the API, but `onChange` stored a
real boolean (`e.target.checked`); `parseInt(true)` is `NaN`, so every
render after the first click evaluated to unchecked regardless of state.
Fixed by normalising `rest_breaks` to a boolean once, when the edit
modal opens, instead of re-coercing it on every render.

### 0.4.1 (2026-12-10)

Moved `time_extension_percent`/`rest_breaks` so they're no longer held
only per-enrolment (`osp_project_students`). They're now also stored on
`osp_students` as a per-student default (migration
`data/migrations/002_add_student_access_defaults.sql`), editable from
the Students admin screen. Enrolling a student onto a project
(`enrol_student`/`bulk_enrol_students` in `api/projects.php`) copies the
student's stored defaults into the new `osp_project_students` row
whenever the caller doesn't explicitly send a value — an explicit value,
including `0`/`false`, still wins. `EnrolStudentsModal` now pre-fills
each student's row from their own defaults instead of always defaulting
to None/unchecked. The per-project value on `ProjectDetailPage`'s existing
"Edit Access Arrangements" modal is untouched and remains independently
editable, exactly as before — only the *default used when first
enrolling* changed.

### 0.4.0 (2026-12-09)

Added an in-app User Guide: a button fixed bottom-left on every page
(`UserGuideDrawer`, mounted in `App.jsx` alongside `Footer`/`CMFloatAd`,
only rendered when logged in) that slides a drawer in from the left.
Seven topics — Getting Started, Creating a Project, Enrolling Students,
Adding & Managing Sessions, Entering Attendance & Notes, Reports, Admin
Tasks — each with written steps and a real screenshot.

Screenshots live under `public/guide/*.png` and were captured against a
real running local dev instance with Playwright (installed temporarily
with `--no-save`, used once, then removed — it is not a project
dependency), authenticated by minting a short-lived admin JWT locally
rather than touching real login credentials. The Admin → Staff and
Admin → Audit Log screenshots have their usernames/emails redacted
client-side (DOM text swapped for placeholders before the screenshot,
never written back to the database) since those tables show real
colleagues' accounts rather than the anonymised student data. To refresh
a screenshot later: start the dev server, mint a local JWT the same way
(see `jwt_encode()` in `api/jwt_helpers.php` and the `jwt_secret` in
`api/.config.json`), inject it into `localStorage` under `osp_token` /
`osp_staff`, and re-capture — there's no committed script for this, it
was written to a scratch file and discarded.

Accessibility pass on the new drawer: `role="dialog"` + `aria-modal`,
initial focus on the close button, Escape to close, a Tab/Shift+Tab trap
that cycles focus within the drawer while open, and a 44×44 touch target
on its close button (the shared `.modal-close` class used by every other
modal in the app has no minimum size — out of scope to change everywhere
here, flagged below). Background content (`NavBar`/`main`/`Footer`) is
not `aria-hidden` while the drawer is open — also true of every existing
modal in this app (`ConfirmDialog`, `EnrolStudentsModal`,
`SessionFormModal`, `StudentDetailModal`); worth an app-wide pass if
screen-reader use becomes a priority, but not done here to keep this
change scoped to the new feature.

### 0.3.0 (2026-12-08)

Implemented the remaining four suggested enhancements (skipped Academic
Year Rollover for now):

- **Email Notifications** — PHPMailer vendored under `api/lib/PHPMailer/`
  (no Composer), new `api/mailer.php` helper, wired into `staff.php`
  create/reset_password. New `mail_enabled` + `smtp_*` keys in
  `api/.config.json` (see Configuration in README).
- **Audit Log UI** — new `logs.php` `get_recent` action (admin only) +
  `AuditLogManager` (Admin → Audit Log tab): search, pagination, 2MB
  read cap to bound memory on the unrotated log file.
- **Multi-Project Enrolment View** — new `get_profile` action in
  `students.php` + `StudentProfilePage` (route `/students/:id`): one
  student's enrolment across every project they're on.
- **Password Strength Meter** — new `passwordStrength.js` heuristic +
  live meter on `ChangePasswordPage`. Also added a reusable
  `PasswordInput` component (show/hide eye toggle) used on that page's
  three password fields, per the CLAUDE.md password-field convention
  that wasn't implemented anywhere yet — `LoginPage` still needs it,
  not done here to keep this change scoped.

**Security incident found and fixed during this work:** `api/config.live.json`
(live DB password + JWT secret) had been committed to git in `b6a0ec4` —
`.gitignore`'s `.config.json` pattern didn't match the no-leading-dot
filename. The repo is public. Untracked the file (`da918fc`) and pushed
immediately, but **the credentials remain in git history and must be
treated as compromised** — rotate the live DB password and JWT secret on
Hostinger regardless of any further history-scrubbing.

### 0.2.0 (2026-12-08)

Implemented four of the enhancements suggested below:

- **JWT token refresh.** New `refresh_token` action in `auth.php` reissues
  a fresh 8-hour token for the same staff member. `AuthContext` schedules
  a refresh 30 minutes before the current token's expiry (both on login
  and on session restore from `localStorage`), so a long supervised
  session no longer logs staff out mid-entry. If a refresh call fails,
  the old token is simply left to expire naturally — no change to
  existing error handling elsewhere.
- **Per-session notes.** New `notes` column on `osp_session_attendance`
  (migration `data/migrations/001_add_attendance_notes.sql`) lets a
  supervisor record a reason for absence/partial attendance against one
  student's one session. Wired through `get_for_session`,
  `save_session_attendance` and `get_student_summary` in `attendance.php`,
  and a new Notes column on `AttendanceEntryPage`.
- **Student detail drilldown.** New `StudentDetailModal` (Project Detail →
  History button per student) shows the full session-by-session breakdown
  and running totals, using the `get_student_summary` action that already
  existed but had no UI calling it.
- **Session Edit UI** turned out to already be fully implemented
  (`SessionFormModal` dual-mode create/edit, Edit button on
  `SessionListPage`) — the "not yet done" note below was stale; corrected.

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

### PHPMailer Vendored, Not Composer-Installed

Same reasoning as above, applied to email: `api/lib/PHPMailer/src/` holds
only the three files PHPMailer needs when used without Composer
(`PHPMailer.php`, `SMTP.php`, `Exception.php`), downloaded directly from
the GitHub release tag `v7.5.0`, with its `LICENSE` alongside. No
`composer.json`, no autoloader, no `vendor/`.

**Trade-off:** Upgrading means manually re-downloading those three files
at a newer tag and re-checking `api/mailer.php` still matches PHPMailer's
current API (it's a small, stable surface — `isSMTP()`, `addAddress()`,
`send()` — unlikely to break across minor versions). If the project ever
does adopt Composer for something else, switching this to
`composer require phpmailer/phpmailer` and dropping `api/lib/PHPMailer/`
is a clean one-file swap in `mailer.php`'s `require_once` lines.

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

### No CSRF Protection

The API uses JWT Bearer tokens (not cookies), so traditional CSRF attacks
do not apply. However, if `api/.config.json` CORS is ever loosened to
allow external origins, review this.

### Passwords in Temporary State

When a staff account is created or a password is reset, the plain
temporary password is returned in the API response JSON and displayed
in the UI, and (if `mail_enabled` is on and the account has an email
address) emailed directly via `send_temp_password_email()`. Either way
it is not logged or stored anywhere after hashing; if email sending
fails or is disabled, the UI display is the admin's only way to
communicate it securely.

### `server.log` Growth

`api/server.log` has no automatic rotation. On a busy server, it will
grow indefinitely. Use `logrotate` (Linux) or schedule a cleanup task.
`logs.php`'s `get_recent` action (the Audit Log UI) copes with this by
reading only the last 2MB per request rather than the whole file, but
that's a mitigation for one endpoint, not a fix for the underlying
growth — rotation is still worth doing.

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

### 1. JWT Token Refresh — DONE (2026-12-08)

Implemented as the `refresh_token` action in `auth.php` plus a scheduled
refresh timer in `AuthContext` (30 minutes before the current token's
expiry). See Version History above.

### 2. Email Notifications — DONE (2026-12-08)

Implemented via PHPMailer, vendored directly under `api/lib/PHPMailer/`
(no Composer, matching the project's hand-rolled-dependencies convention
— only the three required source files, pinned at v7.5.0). New
`api/mailer.php` helper `send_temp_password_email()` is called from
`staff.php`'s `create` and `reset_password` actions. Controlled by the
`mail_enabled` config flag (false by default) so a dev machine with no
SMTP configured never attempts to send. The temp password is still
always returned in the API response and shown in the UI as a fallback —
email sending failing must never block account creation. See Version
History above for the full config key list.

### 3. Session Edit UI — ALREADY DONE (found implemented 2026-12-08)

`SessionFormModal` is dual-mode (create/edit) and `SessionListPage` already
has an Edit button per row for admins. This note was stale.

### 4. Student Detail Drilldown — DONE (2026-12-08)

Implemented as `StudentDetailModal` (Project Detail → History button per
enrolled student), using the existing `get_student_summary` action.

### 5. Multi-Project Enrolment View — DONE (2026-12-08)

Implemented as `StudentProfilePage` (route `/students/:id`, linked from
`StudentManager` → Profile and from `StudentDetailModal`'s footer), backed
by the new `get_profile` action in `students.php` — a student's own
record plus every project they're enrolled on, each with its own access
arrangements and running totals.

### 6. Audit Log UI — DONE (2026-12-08)

Implemented as a new `logs.php` endpoint (`get_recent` action, admin only)
plus `AuditLogManager` (Admin → Audit Log tab): substring search,
offset-based pagination, most-recent-first. To bound memory on the
still-unrotated `server.log` (see Known Limitations), at most the last
2MB of the file is read per request — `truncated: true` in the response
signals when older entries were cut off by that cap.

### 7. Password Strength Meter — DONE (2026-12-08)

Implemented as `src/utils/passwordStrength.js` — a simple length/variety
heuristic (0-5 score), not a real entropy estimate (e.g. zxcvbn), chosen
to avoid a ~800KB+ dependency in a small internal tool. Live meter shown
under the new-password field on `ChangePasswordPage`, reusing the
existing `.progress-track`/`.progress-bar` classes. While in this file,
also added `PasswordInput` (`src/components/shared/PasswordInput.jsx`) —
a reusable show/hide toggle (inline SVG eye icon, not emoji, per
CLAUDE.md) — used for all three password fields on that page, and (as of
2026-12-08, requested as a follow-up) `LoginPage`'s password field too.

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

### 11. Per-Session Notes for Students — DONE (2026-12-08)

Implemented as a `notes` column on `osp_session_attendance` (migration
`data/migrations/001_add_attendance_notes.sql`), wired through
`attendance.php` and a new Notes field on `AttendanceEntryPage`.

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
- [ ] If enabling email: `mail_enabled: true` and real `smtp_*` values are set,
      and a test staff create/reset confirms `email_sent: true`
- [ ] `data/migrations/001_add_attendance_notes.sql` has been applied to the
      live DB (it's self-guarding, safe to run even if already applied)
- [ ] **Live DB password and `jwt_secret` have been rotated** — both were
      exposed in git history on a public repo (`api/config.live.json`,
      commit `b6a0ec4`); untracking the file (commit `da918fc`) does not
      undo that exposure

`server.log` and `api/.config.json` are already denied to the browser by
the `<FilesMatch "\.(json|log)$">` block in `api/.htaccess` — confirm it
made it to the live server (some hosts ignore `.htaccess` unless
`AllowOverride` is enabled for that directory).

---

## Database Migration Notes

If the schema needs to change in future versions:

1. Write a migration SQL file (e.g. `data/migrations/002_add_foo.sql`).
2. Apply it with `mysql -u root -p osp_tracker < data/migrations/002_...sql`.
3. Update the view definitions in `data/osp_tracker.sql` if views are affected.
4. Update the corresponding PHP endpoint and React component.

There is no migration framework — migrations are applied manually.
Keep a numbered sequence and document what each one does.

`001_add_attendance_notes.sql` is the first real example of this pattern —
it's self-guarding (checks `information_schema` before altering, so it's
safe to re-run) and was applied to the local dev DB directly; it still
needs applying to live manually the same way (Adminer/phpMyAdmin import,
or `mysql` if remote access is ever whitelisted).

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
| PHPMailer        | v7.5.0 (vendored under `api/lib/PHPMailer/`, not in `package.json`) |

Check `package.json` for exact pinned versions.
