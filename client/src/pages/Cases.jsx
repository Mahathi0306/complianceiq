import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, describeError } from '../api.js';
import Badge from '../components/Badge.jsx';
import Notice from '../components/Notice.jsx';

export default function Cases() {
  const [status, setStatus] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/cases').then(setItems).catch((err) => setError(describeError(err)));
  }, []);

  return (
    <>
      <header className="page-head">
        <h2>Cases</h2>
      </header>
      <div className="toolbar">
        <select value={status} onChange={(e) => { setStatus(e.target.value); }}>
          <option value="">Any status</option>
          <option value="OPEN">Open</option>
          <option value="INVESTIGATING">Investigating</option>
          <option value="ESCALATED">Escalated</option>
          <option value="CLOSED">Closed</option>
          <option value="REPORT_FILED">Report filed</option>
        </select>
      </div>
      <Notice error={error} />
      <table className="table">
        <thead>
          <tr><th>Reference</th><th>Status</th><th>Account</th><th>Alerts</th><th>Owner</th><th>Opened</th></tr>
        </thead>
        <tbody>
          {items.filter((item) => !status || item.status === status).map((item) => (
            <tr key={item._id}>
              <td><Link to={`/cases/${item._id}`}>{item.reference}</Link></td>
              <td><Badge value={item.status} /></td>
              <td className="mono">{item.accountId}</td>
              <td>{item.alerts.length}</td>
              <td>{item.assignee?.name || '-'}</td>
              <td>{new Date(item.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
          {!items.length && <tr><td colSpan="6" className="empty">No cases yet. Select alerts to open one.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
