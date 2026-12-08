# OSP Hours Tracker

A web application for recording and reporting student time spent on
Open-Supervised Projects (OSPs) — timed examination tasks typically
30 hours in total.

Replaces a manual Excel spreadsheet used by teaching staff at
Exeter College. Built by Simon Rundell, Exeter College.

Released under [Creative Commons Attribution-NonCommercial-ShareAlike 4.0
International](https://creativecommons.org/licenses/by-nc-sa/4.0/) — share
and adapt with credit, non-commercial use only, adaptations carry the same
licence.

**Version:** 0.1.0

---

## Table of Contents

1. [Overview](#overview)
2. [Technology Stack](#technology-stack)
3. [Directory Structure](#directory-structure)
4. [Database](#database)
5. [Configuration](#configuration)
6. [Installation](#installation)
7. [First Login](#first-login)
8. [User Roles](#user-roles)
9. [Key Workflows](#key-workflows)
10. [Authentication](#authentication)
11. [API Reference](#api-reference)
12. [Frontend Architecture](#frontend-architecture)
13. [Reporting & Export](#reporting--export)
14. [Styling](#styling)
15. [Deployment](#deployment)
16. [Logging](#logging)

---

## Overview

The OSP Hours Tracker allows teaching staff to:

- Create and manage OSP projects (each representing a distinct exam task)
- Enrol students onto projects with individual access arrangements
  (extra time: +10%, +20%, or +25%; separate rest-breaks flag)
- Record supervised sessions (whole-class or individual catch-up)
- Enter per-student attendance in minutes for each session
- View running totals — minutes used, minutes remaining, percentage consumed
- Generate professional reports; export to CSV and Excel; print to PDF

Access is login-only. No public registration. An admin account manages
all configuration; staff accounts are restricted to session and
attendance entry.

---

## Technology Stack

| Layer        | Technology                          |
|--------------|-------------------------------------|
| Frontend     | React 18, Vite, JavaScript (ES2022) |
| Routing      | React Router v6                     |
| HTTP client  | Axios                               |
| Excel export | SheetJS (xlsx)                      |
| Backend      | PHP 8.x (no Composer dependencies)  |
| Database     | MySQL 8.x                           |
| Auth         | Hand-rolled HS256 JWT               |
| Web server   | Apache (with mod_rewrite)           |

---

## Directory Structure

```
osp-tracker/
├── index.html                  SPA entry point
├── vite.config.js              Vite config
├── package.json
├── .env.development.local      Dev-only VITE_API_BASE override — gitignored
├── .env.example                Template for .env.development.local — no secrets
│
├── data/
│   └── osp_tracker.sql         Full DB schema (tables + views) — gitignored folder
│
├── public/
│   ├── favicon.png
│   ├── CC_BY_NC_SA.png         Creative Commons licence badge
│   └── .htaccess               Apache SPA rewrite rules + denies .config.json
│
├── src/
│   ├── main.jsx                React entry point
│   ├── App.jsx                 Router + AuthProvider layout + Footer + CMFloatAd
│   ├── App.css                 All styles (single file, light theme)
│   ├── config.js               Loads config from api/config.php (or VITE_API_BASE override)
│   ├── cmFloatAd.jsx           Self-contained branding banner (shared across projects)
│   │
│   ├── context/
│   │   └── AuthContext.jsx     JWT auth state + login/logout
│   │
│   ├── api/
│   │   └── api.js              All Axios calls (one export per action)
│   │
│   └── components/
│       ├── shared/             NavBar, Footer, ProtectedRoute, LoadingSpinner, ConfirmDialog
│       ├── auth/                LoginPage, ChangePasswordPage
│       ├── dashboard/          DashboardPage
│       ├── admin/              AdminPage, StaffManager, StudentManager, BulkImportStudentsModal, ProjectManager
│       ├── projects/           ProjectListPage, ProjectDetailPage, EnrolStudentsModal
│       ├── sessions/           SessionListPage, SessionFormModal, AttendanceEntryPage
│       └── reports/            ReportPage, ExportButtons
│
└── api/                        PHP backend (served by Apache)
    ├── .config.json            DB credentials & JWT secret — DO NOT COMMIT
    ├── .config.example.json    Template for .config.json — no secrets
    ├── config.php              Frontend config endpoint (safe subset)
    ├── cors.php                CORS headers + OPTIONS preflight — required first
    ├── db.php                  Config load, DB connection, send_response()/log_info() — required second
    ├── jwt_helpers.php         JWT encode/decode (no Composer)
    ├── setup_admin.php         One-time admin seed — DELETE after use
    ├── auth.php
    ├── staff.php
    ├── students.php
    ├── projects.php
    ├── sessions.php
    ├── attendance.php
    └── reports.php
```

---

## Database

The full schema lives in [`data/osp_tracker.sql`](data/osp_tracker.sql)
(the `data/` folder is gitignored — keep your own copy outside version
control). Create the database and load it with:

```bash
mysql -u root -p -e "CREATE DATABASE osp_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p osp_tracker < data/osp_tracker.sql
```

All tables and views use an `osp_` prefix so the database can be shared
with other projects on the same host without name collisions.

### Tables

| Table                    | Purpose                                              |
|--------------------------|-------------------------------------------------------|
| `osp_staff`              | Login accounts (admin / staff roles)                 |
| `osp_projects`           | OSP tasks — base hours, centre number, year          |
| `osp_students`           | Student records with candidate number (mandatory)    |
| `osp_project_students`   | Enrolment junction; stores per-student access flags  |
| `osp_sessions`           | Supervised working periods (class or individual)     |
| `osp_session_attendance` | Minutes present per student per session              |

### Views

| View                           | Purpose                                              |
|--------------------------------|-------------------------------------------------------|
| `osp_student_project_summary`  | Running totals (allowed / used / remaining) per student per project |
| `osp_session_summary`          | Sessions with calculated available_minutes and supervisor name |

### Key Derived Values

These are **never stored** — always calculated at query time:

```
total_minutes_allowed = base_hours x 60 x (1 + time_extension_percent / 100)
total_minutes_used    = SUM(session_attendance.minutes_present)
minutes_remaining     = total_minutes_allowed - total_minutes_used
available_minutes     = TIME_TO_SEC(TIMEDIFF(end_time, start_time)) / 60
```

---

## Configuration

### Unified config: `api/.config.json`

```json
{
  "apiBase"       : "https://YOUR_DOMAIN/api",
  "servername"    : "localhost",
  "dbport"        : 3306,
  "username"      : "YOUR_DB_USER",
  "password"      : "YOUR_DB_PASSWORD",
  "dbname"        : "osp_tracker",
  "jwt_secret"    : "REPLACE_WITH_LONG_RANDOM_STRING_MIN_32_CHARS",
  "centre_number" : "54221",
  "log_enabled"   : true
}
```

Copy `api/.config.example.json` to `api/.config.json` and fill in real values.
**Never commit `api/.config.json`.** It is listed in `.gitignore`.

`dbport` is optional and defaults to `3306` — only set it if your local
MySQL/MariaDB instance runs on a non-default port.

The frontend reads the safe settings (`apiBase`) via `api/config.php`.

Generate a strong JWT secret:

```bash
openssl rand -base64 48
```

### Dev-only frontend override: `.env.development.local`

`config.js` fetches `api/config.php` using a path relative to the frontend's
own origin. That only resolves correctly when the frontend and `api/` are
served from the same host:port — true in production, but **not** when
running `vite dev` on its own port (e.g. `:5173`) against a separate PHP
webserver (e.g. Apache on `:8080`): Vite would serve `config.php` as a
static file instead of executing it.

If your local stack splits those two ports, copy `.env.example` to
**`.env.development.local`** (not `.env.local`) and point it at your PHP
webserver:

```
VITE_API_BASE=http://localhost:8080/api
```

The `.development.` part matters: Vite loads `.env.local` in *every* mode,
including `vite build`, which would bake this dev-only URL straight into
the production bundle. `.env.development.local` only loads for `vite dev`,
never for a production build. Both are gitignored via the `*.local`
pattern. Leave it unset (or delete it) when the frontend and `api/` are
served from the same origin.

---

## Installation

### Prerequisites

- Node.js 18+
- PHP 8.1+
- MySQL 8.x
- Apache with `mod_rewrite` enabled

### Steps

1. **Install Node dependencies:**
   ```bash
   cd osp-tracker
   npm install
   ```

2. **Create the database:**
   ```bash
   mysql -u root -p -e "CREATE DATABASE osp_tracker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   mysql -u root -p osp_tracker < data/osp_tracker.sql
   ```

3. **Configure the app** — create and edit `api/.config.json`
  with your database credentials, API base URL, and a strong JWT secret.

4. **Create the admin user** — browse to:
   ```
   https://yourdomain.example/api/setup_admin.php
   ```
   (adjust the path if deployed in a subfolder). Then **immediately
   delete** `api/setup_admin.php` from the server.

6. **Build the frontend:**
   ```bash
   npm run build
   ```

7. **Deploy** the contents of `dist/` to your web server document root
   (adjust `vite.config.js` base if using a different subfolder).

8. Ensure Apache serves `api/` at the URL in `api/.config.json` `apiBase`.
   Copy `public/.htaccess` into the deployment folder for SPA routing.

---

## First Login

Default admin credentials (created by `setup_admin.php`):

| Field    | Value        |
|----------|--------------|
| Username | `admin`      |
| Password | `Admin@OSP1` |

You will be **forced to change this password on first login** before
accessing any other part of the application.

**Password policy** (enforced server-side and client-side):
- Minimum 8 characters
- At least one uppercase letter [A-Z]
- At least one digit [0-9]

---

## User Roles

| Role    | Capabilities                                                          |
|---------|-----------------------------------------------------------------------|
| `admin` | Full CRUD on all entities. Staff/student/project management. Reports. |
| `staff` | Create sessions. Enter attendance. View reports. Read-only on students/projects. |

Role is embedded in the JWT payload and verified server-side on every
write action. `ProtectedRoute` also enforces role-based redirects
client-side as a UX safeguard.

---

## Key Workflows

### Set Up a New Project

1. **Admin > Admin panel > Projects tab** — create project, set base hours.
2. **Projects > [Project] > Detail** — click **Enrol Students** to open a
   checkbox list of all unenrolled students; tick as many as needed and
   set each one's access arrangements (time extension, rest breaks,
   notes) inline before submitting them all in one call.

### Bulk Import Students

1. **Admin > Admin panel > Students tab > Bulk Import**.
2. Click **Download Template CSV** for a correctly-headed example, or use
   your own CSV/Excel file with a header row naming the columns
   `candidate_number`, `cis_ref` (optional), `surname`, `first_name`.
   Column order doesn't matter and extra columns are ignored.
3. Choose the file — the first 10 parsed rows are previewed, with missing
   required fields flagged, before anything is sent to the server.
4. Click **Import**. Each row is created independently: a candidate number
   that already exists is skipped (never overwritten), and the result
   screen lists every skipped or failed row with a reason.

### Record a Class Session

1. **Projects > [Project] > Sessions > Add Session**
   Date, start/end time, supervisor, Type = **Class**.
2. Click **Attendance** on the session row.
3. Enter minutes present per student. Warnings show if an entry exceeds
   the session duration or the student's total allowed time.
4. Click **Save All**.

### Record an Individual Catch-Up

Same as above with **Type = Individual**, selecting a specific student.
Only that student appears on the attendance form.

### Generate a Report

1. **Projects > [Project] > Report** (or dashboard Report link).
2. A print-ready three-section layout is rendered.
3. Use the toolbar: **Print / Save PDF**, **Export CSV**, **Export Excel**.

---

## Authentication

- JWT (HS256), hand-rolled — no Composer or third-party library.
- Token lifetime: **8 hours**. Stored in `localStorage`.
- JWT payload: `{ sub: staff_id, role, must_change_password, exp }`. The
  client-side `user` object merges this with the staff record returned at
  login (`id, username, first_name, last_name`), persisted in `localStorage`
  as `osp_staff` so profile fields survive a page refresh.
- All API calls attach `Authorization: Bearer <token>`.
- HTTP 401 response: client clears localStorage and redirects to `/login`.
- `must_change_password === 1` forces redirect to `/change-password`
  before any other route is accessible.

---

## API Reference

All endpoints accept `POST` with JSON body `{ "action": "...", ...params }`.
Errors return `{ "message": "..." }` with an appropriate HTTP status code.

### `auth.php`

| Action            | Auth     | Description                              |
|-------------------|----------|------------------------------------------|
| `login`           | None     | Authenticate; returns JWT + staff object |
| `change_password` | Any role | Change current user's password           |

### `staff.php`

| Action           | Auth  | Description                           |
|------------------|-------|---------------------------------------|
| `get_all`        | Any   | List all staff                        |
| `get_one`        | Any   | Get one staff member by id            |
| `create`         | Admin | Create account; returns temp password. Email is optional and not unique — allows the same address on both an admin and a staff account. |
| `update`         | Admin | Update editable fields                |
| `reset_password` | Admin | Generate new temp password            |
| `delete`         | Admin | Soft-deactivate (is_active = 0)       |

### `students.php`

| Action            | Auth  | Description                       |
|-------------------|-------|-----------------------------------|
| `get_all`         | Any   | List active students              |
| `get_one`         | Any   | Get one student by id             |
| `get_for_project` | Any   | Enrolled students + time totals   |
| `create`          | Any   | Create student record             |
| `update`          | Any   | Update student details            |
| `bulk_import`     | Any   | Create up to 1000 students in one call (from a parsed CSV/Excel file); existing candidate numbers are skipped, not overwritten |
| `deactivate`      | Admin | Soft-deactivate                   |

### `projects.php`

| Action             | Auth  | Description                           |
|--------------------|-------|---------------------------------------|
| `get_all`          | Any   | List all projects                     |
| `get_one`          | Any   | Project + student/session counts      |
| `create`           | Admin | Create project                        |
| `update`           | Admin | Update including is_active toggle     |
| `enrol_student`    | Admin | Enrol student with access arrangements|
| `bulk_enrol_students` | Admin | Enrol multiple students in one call, each with their own access arrangements |
| `unenrol_student`  | Admin | Remove student (confirm if data)      |
| `update_enrolment` | Admin | Change access arrangements            |

### `sessions.php`

| Action                    | Auth  | Description                         |
|---------------------------|-------|-------------------------------------|
| `get_for_project`         | Any   | List sessions for a project         |
| `get_one`                 | Any   | Session + attendance records        |
| `create`                  | Any   | Create session (atomic numbering)   |
| `update`                  | Admin | Update mutable session fields       |
| `delete`                  | Admin | Delete (confirm if attendance data) |
| `get_next_session_number` | Any   | Preview next session number         |

### `attendance.php`

| Action                    | Auth | Description                           |
|---------------------------|------|---------------------------------------|
| `get_for_session`         | Any  | Students + current minutes_present; also returns session date/type/times |
| `save_session_attendance` | Any  | Upsert all attendance for a session   |
| `get_student_summary`     | Any  | Per-session breakdown for one student |

### `reports.php`

| Action                 | Auth  | Description                              |
|------------------------|-------|------------------------------------------|
| `project_overview`     | Any   | Full report dataset                      |
| `all_projects_summary` | Admin | Aggregated stats for all active projects |

---

## Frontend Architecture

### State

Global auth state lives in `AuthContext`. All other state is component-local,
loaded on mount via the functions exported from `src/api/api.js`.

### Routes

```
/login                                         Public
/change-password                               Auth (forced if must_change_password)
/dashboard                                     Auth
/projects                                      Auth
/projects/:id                                  Auth
/projects/:id/sessions                         Auth
/projects/:id/sessions/:sessionId/attendance   Auth
/reports/:projectId                            Auth
/admin                                         Admin only
/                                              -> redirect to /dashboard
```

### Component Summary

| Component             | Responsibility                                             |
|-----------------------|------------------------------------------------------------|
| `AuthContext`         | JWT lifecycle: login, logout, restore session on mount     |
| `ProtectedRoute`      | Redirect to /login or /dashboard based on auth and role    |
| `NavBar`              | Fixed top bar with nav links and logout                    |
| `DashboardPage`       | Project cards                                              |
| `AdminPage`           | Tabbed shell: Staff / Students / Projects                  |
| `StaffManager`        | Staff CRUD + password reset                                |
| `StudentManager`      | Student CRUD + deactivate                                  |
| `BulkImportStudentsModal` | Parse a CSV/Excel file (SheetJS) client-side, preview rows, submit to `bulk_import` |
| `ProjectManager`      | Project CRUD + activate/deactivate toggle                  |
| `ProjectDetailPage`   | Project info + enrolled students + enrolment management    |
| `SessionListPage`     | Session table; footer shows scheduled and remaining unscheduled time |
| `SessionFormModal`    | Create or edit a session (type/student locked after creation) |
| `AttendanceEntryPage` | Per-student minutes entry with live over-time warnings     |
| `ReportPage`          | Print-ready report: Summary / Session Log / Student Table  |
| `ExportButtons`       | CSV download, Excel workbook (SheetJS), print trigger      |

---

## Reporting & Export

### Print / PDF

Clicking **Print / Save PDF** calls `window.print()`. The `@media print`
block in `App.css` hides the navbar, toolbar, and modals, inserts a page
break before the Student Summary section, and sets tables to 10pt.
The `@page` rule forces **A4 landscape** orientation automatically — no
manual selection needed in the browser print dialog.

### CSV Export

Sessions and Students are written to a single `.csv` file separated by
a blank row and section label. Student columns include one column per
session for per-session minutes. A UTF-8 BOM is prepended for
compatibility with Excel on Windows.

### Excel Export

Two worksheets: **Sessions** and **Students**, built with SheetJS.
Time values are written as `HH:MM` strings (not Excel time serials).
Column widths are set manually for readability.

---

## Styling

A single `src/App.css`. No utility framework, no CSS-in-JS, no
component-level CSS files, no inline styles in components.

### Colour Palette

| Token                 | Value     | Usage                             |
|-----------------------|-----------|-----------------------------------|
| `--colour-primary`    | `#1a5276` | Navbar, headings, primary buttons |
| `--colour-secondary`  | `#2980b9` | Secondary buttons, links          |
| `--colour-accent`     | `#e67e22` | Warnings, highlights              |
| `--colour-success`    | `#27ae60` | On-track progress (< 80%)         |
| `--colour-danger`     | `#c0392b` | Over-time, errors (>= 100%)       |
| `--colour-bg`         | `#f4f6f9` | Page background                   |
| `--colour-surface`    | `#ffffff` | Cards, panels, tables             |

### Progress Bar Thresholds

| % Used  | Colour |
|---------|--------|
| < 80%   | Green  |
| 80-99%  | Amber  |
| >= 100% | Red    |

---

## Deployment

### Build

```bash
npm run build
```

Output is in `dist/`. Deploy its contents to your web server's document
root (the app is configured for a root deployment — `vite.config.js`
`base: '/'`; adjust it, and the `.htaccess` rewrite target below, if
deploying into a subfolder instead).

### Apache

Enable `mod_rewrite`. `public/.htaccess` (copied into `dist/` by the build)
handles the SPA rewrite and denies browser access to `.config.json`:

```apache
<IfModule mod_rewrite.c>
  RewriteEngine On

  # Let real files/directories (including /api/*) resolve normally.
  RewriteCond %{REQUEST_FILENAME} -f [OR]
  RewriteCond %{REQUEST_FILENAME} -d
  RewriteRule ^ - [L]

  # Everything else falls back to index.html so React Router can handle
  # client-side routes (e.g. a hard refresh on /projects/5).
  RewriteRule ^ index.html [L]
</IfModule>

<FilesMatch "\.config\.json$">
  Require all denied
</FilesMatch>
```

`api/.htaccess` additionally denies `.json` and `.log` files inside `api/`
(so `.config.json` and `server.log` are never served there either), and
forwards the `Authorization` header to PHP.

The `api/` directory must be accessible at the URL in `api/.config.json` `apiBase`.
HTTPS is strongly recommended — JWTs are transmitted on every request.

---

## Logging

Log entries are written to `api/server.log`.
Format: `YYYY-MM-DD HH:MM:SS : message`

Events logged:

- Successful and failed login attempts (username + IP address)
- Password changes (staff_id)
- Session creation and deletion (session_id, project_id, staff_id)
- Attendance saves (session_id, record count, staff_id)
- Database errors

The log file is excluded from `.gitignore`. Rotate or monitor it
periodically in production to prevent unbounded file growth.
