/**
 * StudentManager - CRUD table for students (admin only).
 * @module StudentManager
 */
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { ConfirmDialog } from '../shared/ConfirmDialog.jsx';
import { BulkImportStudentsModal } from './BulkImportStudentsModal.jsx';
import * as api from '../../api/api.js';

/**
 * Student management table with create, edit and deactivate.
 */
export function StudentManager() {
  const { token } = useAuth();
  const [students, setStudents]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [showForm, setShowForm]   = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [editing, setEditing]     = useState(null);
  const [confirmDeact, setConfirmDeact] = useState(null);
  const [filter, setFilter]       = useState('');

  const blankForm = { candidate_number: '', cis_ref: '', surname: '', first_name: '', time_extension_percent: 0, rest_breaks: false };
  const [form, setForm] = useState(blankForm);

  const loadStudents = useCallback(async () => {
    try {
      const data = await api.getAllStudents(token);
      setStudents(data);
    } catch {
      setError('Could not load students.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadStudents(); }, [loadStudents]);

  const openCreate = () => { setEditing(null); setForm(blankForm); setError(''); setShowForm(true); };
  const openEdit   = (s) => { setEditing(s); setForm({
    id: s.id, candidate_number: s.candidate_number, cis_ref: s.cis_ref || '',
    surname: s.surname, first_name: s.first_name,
    time_extension_percent: parseInt(s.time_extension_percent) || 0,
    rest_breaks: !!parseInt(s.rest_breaks),
  }); setError(''); setShowForm(true); };

  /**
   * Validate and submit create/update.
   * @param {React.FormEvent} e
   */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.candidate_number || form.candidate_number.length > 30) {
      setError('Candidate number is required and must be 30 characters or fewer.');
      return;
    }
    const payload = {
      ...form,
      time_extension_percent: parseInt(form.time_extension_percent) || 0,
      rest_breaks: form.rest_breaks ? 1 : 0,
    };
    try {
      if (editing) {
        await api.updateStudent(token, payload);
      } else {
        await api.createStudent(token, payload);
      }
      setShowForm(false);
      loadStudents();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save student.');
    }
  };

  /**
   * Deactivate a student record.
   * @param {number} id
   */
  const handleDeactivate = async (id) => {
    try {
      await api.deactivateStudent(token, id);
      setConfirmDeact(null);
      loadStudents();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not deactivate student.');
    }
  };

  if (loading) return <p>Loading students…</p>;

  const needle = filter.trim().toLowerCase();
  const filteredStudents = needle
    ? students.filter(s => `${s.surname} ${s.first_name} ${s.candidate_number} ${s.cis_ref || ''}`.toLowerCase().includes(needle))
    : students;

  return (
    <div>
      <div className="page-header">
        <h3>Students</h3>
        <div className="td-actions">
          <button className="btn btn-outline" onClick={() => setShowBulkImport(true)}>Bulk Import</button>
          <button className="btn btn-primary" onClick={openCreate}>+ Add Student</button>
        </div>
      </div>

      <div className="filter-bar">
        <label htmlFor="student-filter" className="sr-only">Filter students</label>
        <input
          id="student-filter"
          type="search"
          className="filter-input"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Filter by name, candidate number or CIS ref…"
        />
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Candidate #</th>
              <th>CIS Ref</th>
              <th>Surname</th>
              <th>First Name</th>
              <th>Time Ext.</th>
              <th>Rest Breaks</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredStudents.map(s => (
              <tr key={s.id}>
                <td>{s.candidate_number}</td>
                <td>{s.cis_ref || '—'}</td>
                <td>{s.surname}</td>
                <td>{s.first_name}</td>
                <td>{parseInt(s.time_extension_percent) ? `${s.time_extension_percent}%` : 'None'}</td>
                <td>{parseInt(s.rest_breaks) ? 'Yes' : 'No'}</td>
                <td><span className={`badge badge-${parseInt(s.is_active) ? 'active' : 'inactive'}`}>{parseInt(s.is_active) ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <div className="td-actions">
                    <Link to={`/students/${s.id}`} className="btn btn-outline btn-sm">Profile</Link>
                    <button className="btn btn-outline btn-sm" onClick={() => openEdit(s)}>Edit</button>
                    {parseInt(s.is_active) && (
                      <button className="btn btn-danger btn-sm" onClick={() => setConfirmDeact(s)}>Deactivate</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filteredStudents.length === 0 && (
              <tr><td colSpan={8} className="text-center text-muted">
                {needle ? `No students match "${filter.trim()}".` : 'No students found.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">
              <h3>{editing ? 'Edit Student' : 'Add Student'}</h3>
              <button className="modal-close" onClick={() => setShowForm(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {error && <div className="alert alert-danger">{error}</div>}
                <div className="form-group">
                  <label>Candidate Number <span className="text-danger">*</span></label>
                  <input
                    type="text"
                    value={form.candidate_number}
                    onChange={e => setForm({...form, candidate_number: e.target.value})}
                    maxLength={30}
                    required
                    placeholder="e.g. LL-000020681"
                  />
                  <small className="form-hint">Required. Max 30 characters.</small>
                </div>
                <div className="form-group">
                  <label>CIS Reference (optional)</label>
                  <input type="text" value={form.cis_ref} onChange={e => setForm({...form, cis_ref: e.target.value})} placeholder="e.g. 9900596081" />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Surname <span className="text-danger">*</span></label>
                    <input type="text" value={form.surname} onChange={e => setForm({...form, surname: e.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label>First Name <span className="text-danger">*</span></label>
                    <input type="text" value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})} required />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Time Extension</label>
                    <select
                      value={form.time_extension_percent}
                      onChange={e => setForm({...form, time_extension_percent: parseInt(e.target.value)})}
                    >
                      <option value={0}>None (0%)</option>
                      <option value={10}>10% extra time</option>
                      <option value={20}>20% extra time</option>
                      <option value={25}>25% extra time</option>
                    </select>
                    <small className="form-hint">Default used when enrolling this student on a new project.</small>
                  </div>
                  <div className="form-group">
                    <label>
                      <input
                        type="checkbox"
                        checked={form.rest_breaks}
                        onChange={e => setForm({...form, rest_breaks: e.target.checked})}
                      />
                      {' '}Rest breaks
                    </label>
                    <small className="form-hint">Default used when enrolling this student on a new project.</small>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Save Changes' : 'Create Student'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDeact && (
        <ConfirmDialog
          message={`Deactivate ${confirmDeact.first_name} ${confirmDeact.last_name}? They will be removed from student lists.`}
          confirmLabel="Deactivate"
          onConfirm={() => handleDeactivate(confirmDeact.id)}
          onCancel={() => setConfirmDeact(null)}
        />
      )}

      {showBulkImport && (
        <BulkImportStudentsModal
          token={token}
          onClose={() => setShowBulkImport(false)}
          onImported={loadStudents}
        />
      )}
    </div>
  );
}

export default StudentManager;
