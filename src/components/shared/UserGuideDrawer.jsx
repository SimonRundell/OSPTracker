/**
 * UserGuideDrawer - persistent "User Guide" button and slide-in help drawer.
 * @module UserGuideDrawer
 */
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Guide content. Each section is one topic in the walkthrough; `images`
 * point at screenshots captured from a real running instance of the app
 * and stored under public/guide/.
 */
const SECTIONS = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    intro: 'After logging in you land on the Dashboard, which lists every project you can access.',
    steps: [
      'Each project card shows its base hours, how many students are enrolled, and how many minutes are still unscheduled.',
      'Use the Sessions, Report and Detail buttons on a card to jump straight into that project.',
      'Admins also see a Manage System button, which opens the Admin area.',
    ],
    images: [{ src: '/guide/dashboard.png', alt: 'Dashboard showing project cards with Sessions, Report and Detail buttons' }],
  },
  {
    id: 'creating-a-project',
    title: 'Creating a Project',
    intro: 'Projects are created from the Admin area, not from the Projects list itself. Admin accounts only.',
    steps: [
      'Open Admin from the top navigation bar, then select the Projects tab.',
      'Click + New Project.',
      'Fill in the name, year, centre number, base hours and start/end dates, then click Create Project.',
    ],
    images: [
      { src: '/guide/admin-projects.png', alt: 'Admin Projects tab listing existing projects with a + New Project button' },
      { src: '/guide/new-project-modal.png', alt: 'New Project dialog with name, year, centre number, base hours and dates' },
    ],
  },
  {
    id: 'enrolling-students',
    title: 'Enrolling Students',
    intro: 'Students are enrolled per project, with their own access arrangements.',
    steps: [
      "Open a project's Detail page (Projects → a project name, or the Detail button on its dashboard card).",
      'Click + Enrol Student.',
      'Tick each student to add, set any time extension or rest breaks they need, then click Enrol Students.',
      'Enrolled students appear in the table below, where an admin can Edit their access arrangements or Remove them.',
    ],
    images: [
      { src: '/guide/project-detail.png', alt: 'Project detail page with the Enrolled Students table' },
      { src: '/guide/enrol-modal.png', alt: 'Enrol Students dialog with a checklist of students and access arrangements' },
    ],
  },
  {
    id: 'sessions',
    title: 'Adding & Managing Sessions',
    intro: 'Sessions are the individual dated blocks of time a project runs attendance against.',
    steps: [
      "From a project's Detail page click Sessions, or use the Sessions button on its dashboard card.",
      'Click + Add Session, choose the date, type (Class or Individual), start/end time and supervisor, then click Create Session.',
      "The table footer shows how much of the project's base hours are still unscheduled — it turns red if sessions overrun the total.",
      'Admins can Edit or Delete a session from the same row.',
    ],
    images: [
      { src: '/guide/sessions.png', alt: 'Sessions list for a project with Add Session button and scheduled-time footer' },
      { src: '/guide/add-session-modal.png', alt: 'Add Session dialog with date, type, times, supervisor and notes fields' },
    ],
  },
  {
    id: 'attendance-notes',
    title: 'Entering Attendance & Notes',
    intro: "Attendance is entered per session, one row per enrolled student.",
    steps: [
      "Click Attendance on a session's row to open its Attendance Entry page.",
      'Enter minutes present for each student under "Mins This Session" — plain numbers or HH:MM both work.',
      "Click into a student's Notes cell to expand it into a full-width box for longer notes; it collapses again when you click away.",
      "The Warnings column flags a student automatically if the minutes entered exceed the session's available time, or would take them over their total allowed hours.",
      "Click Save All. If any student still has 0 minutes entered you'll be asked to confirm before saving — useful if a supervisor forgot to enter someone's time.",
    ],
    images: [
      { src: '/guide/attendance.png', alt: 'Attendance Entry page with minutes, notes and warnings columns' },
      { src: '/guide/attendance-notes-expanded.png', alt: 'A notes cell expanded into a full-width text box' },
      { src: '/guide/attendance-zero-confirm.png', alt: 'Confirmation dialog warning that some students have 0 minutes entered' },
    ],
  },
  {
    id: 'reports',
    title: 'Reports',
    intro: 'Each project has a printable report summarising its progress.',
    steps: [
      "Open a project's Report from its dashboard card, Detail page or Sessions page.",
      'The report lists base hours, sessions completed, scheduled/unscheduled time, and every student’s allowance, usage and remaining time.',
      'Use Print / Save PDF, Export CSV or Export Excel to share it outside the system.',
    ],
    images: [{ src: '/guide/report.png', alt: 'Project report with summary panel and per-student table' }],
  },
  {
    id: 'admin-tasks',
    title: 'Admin Tasks',
    intro: 'The Admin area is only visible to admin accounts, and covers the whole system rather than one project.',
    steps: [
      'Staff tab — add, edit, reset the password for, or deactivate staff accounts.',
      'Students tab — manage student records shared across projects.',
      'Projects tab — create and edit projects (see "Creating a Project" above).',
      'Audit Log tab — search recent server activity, useful when checking who did what and when.',
    ],
    images: [
      { src: '/guide/admin-staff.png', alt: 'Admin Staff tab listing staff accounts with role, status and actions' },
      { src: '/guide/admin-audit.png', alt: 'Admin Audit Log tab listing recent timestamped server activity' },
    ],
  },
];

/**
 * Fixed bottom-left "User Guide" button that opens a slide-in drawer
 * containing a screenshot walkthrough of the system's core workflows.
 * Renders nothing when not logged in, matching NavBar's own behaviour.
 */
export function UserGuideDrawer() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const contentRef = useRef(null);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();

    /**
     * Keep Tab/Shift+Tab cycling within the open drawer rather than
     * leaking focus into the (visually covered) page behind it.
     */
    const onKeyDown = (e) => {
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const focusable = drawerRef.current.querySelectorAll(
        'button, a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const jumpTo = (id) => {
    const el = contentRef.current?.querySelector(`#guide-${id}`);
    el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  if (!user) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="user-guide-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M4 4.5A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 0-2.5 2.5V4.5Zm2.5-.5a.5.5 0 0 0-.5.5V17.6c.313-.065.645-.1 1-.1H18V4H6.5Z" />
        </svg>
        User Guide
      </button>

      {open && (
        <div className="user-guide-overlay" onClick={handleClose}>
          <div
            ref={drawerRef}
            className="user-guide-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-guide-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="user-guide-header">
              <h2 id="user-guide-title">User Guide</h2>
              <button ref={closeRef} type="button" className="modal-close" aria-label="Close user guide" onClick={handleClose}>×</button>
            </div>

            <nav className="user-guide-topics" aria-label="User guide topics">
              {SECTIONS.map(s => (
                <button key={s.id} type="button" className="user-guide-topic-chip" onClick={() => jumpTo(s.id)}>
                  {s.title}
                </button>
              ))}
            </nav>

            <div className="user-guide-content" ref={contentRef}>
              {SECTIONS.map(s => (
                <section key={s.id} id={`guide-${s.id}`} className="user-guide-section">
                  <h3>{s.title}</h3>
                  <p>{s.intro}</p>
                  <ol className="user-guide-steps">
                    {s.steps.map((step, i) => <li key={i}>{step}</li>)}
                  </ol>
                  {s.images.map(img => (
                    <img key={img.src} src={img.src} alt={img.alt} className="user-guide-image" loading="lazy" />
                  ))}
                </section>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default UserGuideDrawer;
