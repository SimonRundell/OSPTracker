/**
 * AuditLogManager - filterable, paginated view of api/server.log (admin only).
 * @module AuditLogManager
 */
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import * as api from '../../api/api.js';

const PAGE_SIZE = 50;

/**
 * Admin view of recent audit log entries, with a substring search filter
 * and offset-based pagination. Reads from the logs.php get_recent action.
 */
export function AuditLogManager() {
  const { token } = useAuth();
  const [entries, setEntries]     = useState([]);
  const [total, setTotal]         = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [search, setSearch]       = useState('');
  const [offset, setOffset]       = useState(0);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getRecentLogs(token, { search, limit: PAGE_SIZE, offset });
      setEntries(data.entries);
      setTotal(data.total);
      setTruncated(data.truncated);
    } catch {
      setError('Could not load the audit log.');
    } finally {
      setLoading(false);
    }
  }, [token, search, offset]);

  useEffect(() => { load(); }, [load]);

  /**
   * Update the search filter and reset to the first page.
   * @param {string} val
   */
  const handleSearch = (val) => {
    setSearch(val);
    setOffset(0);
  };

  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const pageCount = Math.max(Math.ceil(total / PAGE_SIZE), 1);

  return (
    <div>
      <div className="page-header">
        <h3>Audit Log</h3>
      </div>

      {truncated && (
        <div className="alert alert-accent">
          server.log is large — only the most recent portion is searchable
          here. Read the file directly on the server for full history.
        </div>
      )}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="form-group" style={{ maxWidth: '360px' }}>
        <label htmlFor="log-search">Search</label>
        <input
          id="log-search"
          type="text"
          value={search}
          onChange={e => handleSearch(e.target.value)}
          placeholder="Filter by username, action, staff_id…"
        />
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th style={{ width: '180px' }}>Timestamp</th>
              <th>Message</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={2} className="text-center text-muted">Loading…</td></tr>
            )}
            {!loading && entries.map((e, i) => (
              <tr key={`${e.timestamp}-${i}`}>
                <td>{e.timestamp || '—'}</td>
                <td>{e.message}</td>
              </tr>
            ))}
            {!loading && entries.length === 0 && (
              <tr><td colSpan={2} className="text-center text-muted">No matching log entries.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '12px' }}>
        <button
          className="btn btn-outline btn-sm"
          disabled={offset === 0}
          onClick={() => setOffset(o => Math.max(o - PAGE_SIZE, 0))}
        >
          ← Previous
        </button>
        <span className="text-muted">Page {page} of {pageCount} ({total} entries)</span>
        <button
          className="btn btn-outline btn-sm"
          disabled={offset + PAGE_SIZE >= total}
          onClick={() => setOffset(o => o + PAGE_SIZE)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

export default AuditLogManager;
