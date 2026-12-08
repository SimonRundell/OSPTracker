/**
 * BulkImportStudentsModal - Import multiple students from a CSV/Excel file.
 * @module BulkImportStudentsModal
 */
import { useState } from 'react';
import * as XLSX from 'xlsx';
import * as api from '../../api/api.js';

/** Example CSV shown in the instructions and used for the downloadable template. */
const CSV_EXAMPLE = [
  'candidate_number,cis_ref,surname,first_name',
  'LL-000020681,9900596081,Adeyemi,Chidi',
  'LL-000020682,,Brennan,Saoirse',
].join('\n');

/** Column header text accepted for each student field, matched case-insensitively. */
const HEADER_ALIASES = {
  candidate_number: ['candidate_number', 'candidate number', 'candidate no', 'candidate no.'],
  cis_ref:          ['cis_ref', 'cis ref', 'cis reference'],
  surname:          ['surname', 'last name', 'last_name'],
  first_name:       ['first_name', 'first name', 'forename'],
};

/**
 * Map one parsed spreadsheet row (keyed by its original header text) onto
 * the four student fields, matching headers case-insensitively.
 * @param {object} raw
 * @returns {{ candidate_number: string, cis_ref: string, surname: string, first_name: string }}
 */
function normaliseRow(raw) {
  const lowerKeys = {};
  Object.keys(raw).forEach(k => { lowerKeys[k.trim().toLowerCase()] = raw[k]; });

  const row = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const alias = aliases.find(a => a in lowerKeys);
    row[field] = alias ? String(lowerKeys[alias] ?? '').trim() : '';
  }
  return row;
}

/**
 * Modal to parse a CSV/Excel file client-side, preview the rows, then submit
 * them to students.php's bulk_import action.
 * @param {{ token: string, onClose: Function, onImported: Function }} props
 */
export function BulkImportStudentsModal({ token, onClose, onImported }) {
  const [fileName, setFileName]     = useState('');
  const [rows, setRows]             = useState([]);
  const [parseError, setParseError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults]       = useState(null);
  const [error, setError]           = useState('');

  /**
   * Read and parse the chosen file into preview rows.
   * @param {React.ChangeEvent<HTMLInputElement>} e
   */
  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResults(null);
    setError('');
    setParseError('');
    try {
      const buffer     = await file.arrayBuffer();
      const workbook   = XLSX.read(buffer, { type: 'array' });
      const sheet      = workbook.Sheets[workbook.SheetNames[0]];
      const raw        = XLSX.utils.sheet_to_json(sheet, { defaultValue: '' });
      const normalised = raw.map(normaliseRow).filter(r => r.candidate_number || r.surname || r.first_name);
      if (normalised.length === 0) {
        setParseError('No rows found. Expected a header row with: candidate_number, cis_ref, surname, first_name.');
      }
      setRows(normalised);
    } catch {
      setParseError('Could not read that file. Use a CSV or Excel file with a header row.');
      setRows([]);
    }
  };

  /** Submit the parsed rows to the backend. */
  const handleImport = async () => {
    setSubmitting(true);
    setError('');
    try {
      const result = await api.bulkImportStudents(token, rows);
      setResults(result);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not import students.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDone = () => {
    onImported();
    onClose();
  };

  /** Download a blank template CSV with the expected header and two example rows. */
  const handleDownloadTemplate = () => {
    const blob = new Blob(['﻿' + CSV_EXAMPLE.replace(/\n/g, '\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = 'student_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-box">
        <div className="modal-header">
          <h3>Bulk Import Students</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {!results && (
            <>
              <p className="form-hint">
                CSV or Excel file with one student per row and a header row naming the
                columns. <code>candidate_number</code>, <code>surname</code> and{' '}
                <code>first_name</code> are required; <code>cis_ref</code> is optional.
                Column order doesn't matter and extra columns are ignored. Rows whose
                candidate number already exists are skipped, never overwritten.
              </p>
              <pre className="code-sample">{CSV_EXAMPLE}</pre>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadTemplate}>
                Download Template CSV
              </button>

              {error && <div className="alert alert-danger">{error}</div>}
              {parseError && <div className="alert alert-danger">{parseError}</div>}

              <div className="form-group">
                <label>File</label>
                <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} />
              </div>

              {rows.length > 0 && (
                <>
                  <p className="form-hint">{rows.length} row{rows.length === 1 ? '' : 's'} found in {fileName}. Preview:</p>
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr><th>Candidate #</th><th>CIS Ref</th><th>Surname</th><th>First Name</th></tr>
                      </thead>
                      <tbody>
                        {rows.slice(0, 10).map((r, i) => (
                          <tr key={i}>
                            <td>{r.candidate_number || <span className="text-danger">missing</span>}</td>
                            <td>{r.cis_ref || '—'}</td>
                            <td>{r.surname || <span className="text-danger">missing</span>}</td>
                            <td>{r.first_name || <span className="text-danger">missing</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {rows.length > 10 && <small className="form-hint">…and {rows.length - 10} more row(s).</small>}
                </>
              )}
            </>
          )}

          {results && (
            <>
              <div className={`alert ${results.failed > 0 ? 'alert-danger' : 'alert-success'}`}>
                {results.inserted} created, {results.skipped} skipped (already existed), {results.failed} failed.
              </div>
              {results.results.some(r => r.status !== 'created') && (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>Row</th><th>Candidate #</th><th>Status</th><th>Message</th></tr>
                    </thead>
                    <tbody>
                      {results.results.filter(r => r.status !== 'created').map(r => (
                        <tr key={r.row}>
                          <td>{r.row}</td>
                          <td>{r.candidate_number || '—'}</td>
                          <td><span className={`badge badge-${r.status === 'skipped' ? 'inactive' : 'danger'}`}>{r.status}</span></td>
                          <td>{r.message || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          {!results && (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={rows.length === 0 || submitting}
                onClick={handleImport}
              >
                {submitting ? 'Importing…' : `Import ${rows.length} Student${rows.length === 1 ? '' : 's'}`}
              </button>
            </>
          )}
          {results && (
            <button type="button" className="btn btn-primary" onClick={handleDone}>Done</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default BulkImportStudentsModal;
