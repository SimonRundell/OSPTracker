/**
 * EnrolStudentsModal - select any number of not-yet-enrolled students and
 * enrol them onto a project in one go, each with their own access
 * arrangements (time extension, rest breaks, notes).
 * @module EnrolStudentsModal
 */
import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import * as api from '../../api/api.js';

const EXTENSION_OPTIONS = [0, 10, 20, 25];

/** Default per-student access arrangement row. */
const emptyRow = () => ({ checked: false, extension: 0, restBreaks: false, notes: '' });

/**
 * @param {{ projectId: number, onClose: Function, onEnrolled: Function }} props
 */
export function EnrolStudentsModal({ projectId, onClose, onEnrolled }) {
  const { token } = useAuth();
  const [allStudents, setAllStudents] = useState([]);
  const [enrolledIds, setEnrolledIds] = useState([]);
  const [rows, setRows]               = useState({}); // student_id -> { checked, extension, restBreaks, notes }
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [saving, setSaving]           = useState(false);
  const [results, setResults]         = useState(null);

  useEffect(() => {
    const load = async () => {
      const [all, enrolledData] = await Promise.all([
        api.getAllStudents(token),
        api.getStudentsForProject(token, projectId),
      ]);
      setAllStudents(all);
      setEnrolledIds(enrolledData.map(s => parseInt(s.student_id)));
      setLoading(false);
    };
    load().catch(() => { setError('Could not load students.'); setLoading(false); });
  }, [token, projectId]);

  const available = useMemo(
    () => allStudents.filter(s => !enrolledIds.includes(parseInt(s.id)))
      .sort((a, b) => a.surname.localeCompare(b.surname) || a.first_name.localeCompare(b.first_name)),
    [allStudents, enrolledIds]
  );

  const selectedCount = Object.values(rows).filter(r => r.checked).length;
  const allChecked    = available.length > 0 && selectedCount === available.length;

  /** Update one field of one student's row, creating it from defaults if new. */
  const updateRow = (studentId, patch) => {
    setRows(prev => ({ ...prev, [studentId]: { ...emptyRow(), ...prev[studentId], ...patch } }));
  };

  /** Toggle every available student's checkbox on or off together. */
  const toggleAll = (checked) => {
    setRows(prev => {
      const next = { ...prev };
      available.forEach(s => {
        const defaults = {
          ...emptyRow(),
          extension: parseInt(s.time_extension_percent) || 0,
          restBreaks: !!parseInt(s.rest_breaks),
        };
        next[s.id] = { ...defaults, ...next[s.id], checked };
      });
      return next;
    });
  };

  /**
   * Enrol every checked student with their own access arrangements.
   * @param {React.FormEvent} e
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    const students = available
      .filter(s => rows[s.id]?.checked)
      .map(s => ({
        student_id: parseInt(s.id),
        time_extension_percent: parseInt(rows[s.id].extension) || 0,
        rest_breaks: rows[s.id].restBreaks ? 1 : 0,
        notes: rows[s.id].notes,
      }));
    if (students.length === 0) { setError('Select at least one student.'); return; }
    setError('');
    setSaving(true);
    try {
      const result = await api.bulkEnrolStudents(token, projectId, students);
      setResults(result);
      onEnrolled();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not enrol students.');
    } finally {
      setSaving(false);
    }
  };

  const nameFor = (studentId) => {
    const s = available.find(s => parseInt(s.id) === parseInt(studentId));
    return s ? `${s.surname}, ${s.first_name} (${s.candidate_number})` : studentId;
  };

  return (
    <div className="modal-overlay">
      <div className="modal-box modal-box--wide">
        <div className="modal-header">
          <h3>Enrol Students</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        {!results ? (
          <form onSubmit={handleSubmit}>
            <div className="modal-body">
              {error && <div className="alert alert-danger">{error}</div>}
              {loading && <p>Loading students…</p>}

              {!loading && available.length === 0 && (
                <p className="form-hint">All active students are already enrolled on this project.</p>
              )}

              {!loading && available.length > 0 && (
                <>
                  <p className="form-hint">
                    Tick each student to enrol. Access arrangements are pre-filled from the
                    student's own record and can be adjusted here just for this project.
                    Everyone else on the project keeps theirs unchanged.
                  </p>
                  <div className="table-wrapper">
                    <table className="enrol-table">
                      <thead>
                        <tr>
                          <th>
                            <label className="enrol-table-select-all">
                              <input
                                type="checkbox"
                                checked={allChecked}
                                onChange={e => toggleAll(e.target.checked)}
                                aria-label="Select all students"
                              />
                            </label>
                          </th>
                          <th>Student</th>
                          <th>Time Extension</th>
                          <th>Rest Breaks</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {available.map(s => {
                          const row = rows[s.id] || {
                            ...emptyRow(),
                            extension: parseInt(s.time_extension_percent) || 0,
                            restBreaks: !!parseInt(s.rest_breaks),
                          };
                          return (
                            <tr
                              key={s.id}
                              className={row.checked ? 'enrol-table-row enrol-table-row--selected' : 'enrol-table-row'}
                              onClick={() => updateRow(s.id, { checked: !row.checked })}
                            >
                              <td onClick={e => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={row.checked}
                                  onChange={e => updateRow(s.id, { checked: e.target.checked })}
                                  aria-label={`Enrol ${s.surname}, ${s.first_name}`}
                                />
                              </td>
                              <td>{s.surname}, {s.first_name} <span className="form-hint">({s.candidate_number})</span></td>
                              <td onClick={e => e.stopPropagation()}>
                                <select
                                  value={row.extension}
                                  onChange={e => updateRow(s.id, { extension: parseInt(e.target.value), checked: true })}
                                  aria-label={`Time extension for ${s.surname}, ${s.first_name}`}
                                >
                                  {EXTENSION_OPTIONS.map(pct => (
                                    <option key={pct} value={pct}>{pct === 0 ? 'None' : `${pct}%`}</option>
                                  ))}
                                </select>
                              </td>
                              <td onClick={e => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={row.restBreaks}
                                  onChange={e => updateRow(s.id, { restBreaks: e.target.checked, checked: true })}
                                  aria-label={`Rest breaks for ${s.surname}, ${s.first_name}`}
                                />
                              </td>
                              <td onClick={e => e.stopPropagation()}>
                                <input
                                  type="text"
                                  value={row.notes}
                                  onChange={e => updateRow(s.id, { notes: e.target.value, checked: true })}
                                  placeholder="Optional"
                                  aria-label={`Notes for ${s.surname}, ${s.first_name}`}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving || selectedCount === 0}>
                {saving ? 'Enrolling…' : `Enrol ${selectedCount} Student${selectedCount === 1 ? '' : 's'}`}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="modal-body">
              <div className={`alert ${results.failed > 0 ? 'alert-danger' : 'alert-success'}`}>
                {results.inserted} enrolled, {results.skipped} skipped (already enrolled), {results.failed} failed.
              </div>
              {results.results.some(r => r.status !== 'enrolled') && (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>Student</th><th>Status</th><th>Message</th></tr>
                    </thead>
                    <tbody>
                      {results.results.filter(r => r.status !== 'enrolled').map(r => (
                        <tr key={r.student_id}>
                          <td>{nameFor(r.student_id)}</td>
                          <td><span className={`badge badge-${r.status === 'skipped' ? 'inactive' : 'danger'}`}>{r.status}</span></td>
                          <td>{r.message || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default EnrolStudentsModal;
