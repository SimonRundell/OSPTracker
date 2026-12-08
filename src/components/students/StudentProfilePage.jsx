/**
 * StudentProfilePage - one student's enrolment across all projects.
 * @module StudentProfilePage
 */
import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingSpinner } from '../shared/LoadingSpinner.jsx';
import * as api from '../../api/api.js';

/**
 * Cross-project view of a single student: their own record plus every
 * project they're enrolled on, each with its own access arrangements and
 * running totals. Lets an exam officer see a student's full picture without
 * navigating project by project.
 */
export function StudentProfilePage() {
  const { id } = useParams();
  const { token } = useAuth();
  const [student, setStudent]   = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  const loadData = useCallback(async () => {
    try {
      const data = await api.getStudentProfile(token, id);
      setStudent(data.student);
      setProjects(data.projects);
    } catch {
      setError('Could not load student profile.');
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => { loadData(); }, [loadData]);

  /**
   * Return progress bar class based on percentage used.
   * @param {number} pct
   * @returns {string}
   */
  const progressClass = (pct) => {
    if (pct >= 100) return 'danger';
    if (pct >= 80)  return 'accent';
    return 'success';
  };

  if (loading) return <LoadingSpinner />;
  if (!student) return <div className="page-container"><div className="alert alert-danger">{error || 'Student not found.'}</div></div>;

  return (
    <div className="page-container">
      <div className="breadcrumb">
        <Link to="/admin">Admin</Link><span>›</span>
        {student.surname}, {student.first_name}
      </div>

      <div className="page-header">
        <h2>{student.surname}, {student.first_name}</h2>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="table-wrapper" style={{ marginBottom: '20px', padding: '16px' }}>
        <table style={{ width: 'auto' }}>
          <tbody>
            <tr><td style={{ fontWeight: 600, paddingRight: '24px' }}>Candidate #</td><td>{student.candidate_number}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>CIS Reference</td><td>{student.cis_ref || '—'}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Status</td><td>{parseInt(student.is_active) ? 'Active' : 'Inactive'}</td></tr>
            <tr><td style={{ fontWeight: 600 }}>Projects Enrolled</td><td>{projects.length}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="page-header">
        <h3>Projects</h3>
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th>Year</th>
              <th>Extension</th>
              <th>Rest Breaks</th>
              <th>Allowed (mins)</th>
              <th>Used (mins)</th>
              <th>Remaining</th>
              <th>% Used</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {projects.map(p => {
              const pct = p.total_minutes_allowed > 0
                ? Math.round((p.total_minutes_used / p.total_minutes_allowed) * 100)
                : 0;
              return (
                <tr key={p.project_student_id}>
                  <td><Link to={`/projects/${p.project_id}`}>{p.project_name}</Link></td>
                  <td>{p.year}</td>
                  <td>{p.time_extension_percent > 0 ? `+${p.time_extension_percent}%` : '—'}</td>
                  <td>{parseInt(p.rest_breaks) ? 'Yes' : '—'}</td>
                  <td>{p.total_minutes_allowed}</td>
                  <td>{p.total_minutes_used}</td>
                  <td className={p.minutes_remaining < 0 ? 'text-danger' : ''}>{p.minutes_remaining}</td>
                  <td>
                    <div className="progress-track">
                      <div className={`progress-bar ${progressClass(pct)}`} style={{ width: `${Math.min(pct, 100)}%` }}></div>
                    </div>
                    {pct}%
                  </td>
                  <td>
                    <span className={`badge badge-${parseInt(p.project_is_active) ? 'active' : 'inactive'}`}>
                      {parseInt(p.project_is_active) ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              );
            })}
            {projects.length === 0 && (
              <tr><td colSpan={9} className="text-center text-muted">Not enrolled on any project.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default StudentProfilePage;
