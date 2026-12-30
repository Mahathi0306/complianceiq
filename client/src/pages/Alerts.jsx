import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, describeError } from '../api.js';
import Badge from '../components/Badge.jsx';
import Notice from '../components/Notice.jsx';
import { canInvestigate, useAuth } from '../auth.jsx';

function summarise(alert) {
  const d = alert.details || {};
  switch (alert.ruleType) {
    case 'THRESHOLD': return `Amount ${Number(d.amount).toLocaleString('en-IN')} reached the limit`;
    case 'STRUCTURING': return `${d.count} deposits just under the limit in ${d.windowHours}h`;
    case 'VELOCITY': return `${d.count} transactions in ${d.windowSeconds}s`;
    case 'DORMANT': return `Active again after ${d.inactiveDays} idle days`;
    default: return '';
  }
}

export default function Alerts() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ status: 'OPEN', severity: '', assignedTo: '' });
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
      setItems(await api.get(`/alerts?${params}`));
      setError('');
    } catch (err) {
      setError(describeError(err));
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function act(fn, success) {
    try {
      await fn();
      setMessage(success);
      setSelected(new Set());
      await load();
    } catch (err) {
      setMessage('');
      setError(describeError(err));
    }
  }

  const openCase = async () => {
    try {
      const created = await api.post('/cases', { alertIds: [...selected] });
      navigate(`/cases/${created._id}`);
    } catch (err) {
      setError(describeError(err));
    }
  };

  const dismiss = (id) => {
    const reason = window.prompt('Reason for dismissing this alert');
    if (reason && reason.trim().length >= 5) act(() => api.post(`/alerts/${id}/dismiss`, { reason }), 'Alert dismissed');
  };

  return (
    <>
      <header className="page-head">
        <h2>Alerts</h2>
        <p className="muted">Highest severity first, oldest first within each level</p>
      </header>

      <div className="toolbar">
        {[
          ['status', 'Any status', ['OPEN', 'IN_CASE', 'DISMISSED']],
          ['severity', 'Any severity', ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']],
          ['assignedTo', 'Anyone', ['me']],
        ].map(([field, any, options]) => (
          <select key={field} value={filters[field]} onChange={(e) => setFilters({ ...filters, [field]: e.target.value })}>
            <option value="">{any}</option>
            {options.map((option) => <option key={option} value={option}>{option.replace('_', ' ').toLowerCase()}</option>)}
          </select>
        ))}
      </div>

      <Notice error={error} message={message} />

      <div className="bar">
        <span>{selected.size} selected</span>
        <button className="primary" disabled={!selected.size} onClick={openCase}>Open case from selection</button>
      </div>

      <table className="table">
        <thead>
          <tr>
            <th />
            <th>Severity</th>
            <th>Rule</th>
            <th>What happened</th>
            <th>Account</th>
            <th>Raised</th>
            <th>Owner</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((alert) => (
            <tr key={alert._id}>
              <td>
                {alert.status === 'OPEN' && canInvestigate(user) && (
                  <input type="checkbox" checked={selected.has(alert._id)} onChange={() => toggle(alert._id)} />
                )}
              </td>
              <td><Badge value={alert.severity} /></td>
              <td>{alert.ruleName}</td>
              <td>{summarise(alert)}</td>
              <td className="mono">{alert.accountId}</td>
              <td>{new Date(alert.createdAt).toLocaleString()}</td>
              <td>{alert.assignedTo?.name || '-'}</td>
              <td className="actions">
                {alert.status === 'OPEN' && canInvestigate(user) && (
                  <>
                    <button onClick={() => act(() => api.patch(`/alerts/${alert._id}/assign`, {}), 'Alert assigned to you')}>Take</button>
                    <button onClick={() => dismiss(alert._id)}>Dismiss</button>
                  </>
                )}
                {alert.status !== 'OPEN' && <Badge value={alert.status} />}
              </td>
            </tr>
          ))}
          {!items.length && (
            <tr><td colSpan="8" className="empty">No alerts match these filters.</td></tr>
          )}
        </tbody>
      </table>
    </>
  );
}
