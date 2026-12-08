/**
 * StudentDetailModal - session-by-session attendance history for one enrolled student.
 * @module StudentDetailModal
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { LoadingSpinner } from '../shared/LoadingSpinner.jsx';
import * as api from '../../api/api.js';

/**
 * Modal showing a single enrolled student's full session-by-session
 * attendance history and running totals, via the get_student_summary action.
 *
 * @param {object}   props
 * @param {object}   props.student  Enrolled-student row — needs
 *                                  project_student_id, student_id, surname,
 *                                  first_name, candidate_number.
 * @param {Function} props.onClose  Called to dismiss the modal.
 */
export function StudentDetailModal({ student, onClose }) {
  const { token } = useAuth();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    api.getStudentSummary(token, student.project_student_id)
      .then(setData)
      .catch(() => setError('Could not load student history.'))
      .finally(() => setLoading(false));
  }, [token, student.project_student_id]);

  /**
   * Format a time string HH:MM:SS → HH:MM.
   * @param {string} t
   * @returns {string}
   */
  const fmt = (t) => (t || '').substring(0, 5);

  return (
    <div className="modal-overlay">
      <div className="modal-box modal-box--wide">
        <div className="modal-header">
          <h3>{student.surname}, {student.first_name} ({student.candidate_number})</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="modal-body">
          {loading && <LoadingSpinner />}
          {error && <div className="alert alert-danger">{error}</div>}
          {data && (
            <>
              <div className="table-wrapper" style={{ marginBottom: '16px', padding: '16px' }}>
                <table style={{ width: 'auto' }}>
                  <tbody>
                    <tr><td style={{ fontWeight: 600, paddingRight: '24px' }}>Allowed</td><td>{data.totals?.total_minutes_allowed ?? 0} mins</td></tr>
                    <tr><td style={{ fontWeight: 600 }}>Used</td><td>{data.totals?.total_minutes_used ?? 0} mins</td></tr>
                    <tr>
                      <td style={{ fontWeight: 600 }}>Remaining</td>
                      <td className={data.totals?.minutes_remaining < 0 ? 'text-danger' : ''}>
                        {data.totals?.minutes_remaining ?? 0} mins
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Date</th>
                      <th>Start</th>
                      <th>End</th>
                      <th>Minutes Present</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sessions.map(s => (
                      <tr key={s.id}>
                        <td>{s.session_number}</td>
                        <td>{s.session_date}</td>
                        <td>{fmt(s.start_time)}</td>
                        <td>{fmt(s.end_time)}</td>
                        <td>{s.minutes_present}</td>
                        <td>{s.notes || '—'}</td>
                      </tr>
                    ))}
                    {data.sessions.length === 0 && (
                      <tr><td colSpan={6} className="text-center text-muted">No sessions recorded yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          {student.student_id && (
            <Link to={`/students/${student.student_id}`} className="btn btn-outline">
              View Full Profile (All Projects)
            </Link>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default StudentDetailModal;
