import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, describeError } from '../api.js';
import { canInvestigate, isOfficer, useAuth } from '../auth.jsx';
import Badge from '../components/Badge.jsx';
import Notice from '../components/Notice.jsx';

const NEXT_STATUS = {
  OPEN: [['INVESTIGATING', 'Start investigation'], ['CLOSED', 'Close case']],
  INVESTIGATING: [['ESCALATED', 'Escalate'], ['CLOSED', 'Close case']],
  ESCALATED: [['INVESTIGATING', 'Return to investigation'], ['CLOSED', 'Close case']],
};

// AI output stays a draft until an officer approves it
function AiDocument({ kind, title, doc, user, closed, busy, run, caseId }) {
  const [text, setText] = useState(doc?.text || '');
  useEffect(() => setText(doc?.text || ''), [doc?.text]);
  const path = `/cases/${caseId}/${kind}`;
  const draft = doc?.status === 'DRAFT';

  return (
    <section className="panel">
      <div className="panel-head">
        <h3>{title} {doc && <Badge value={doc.status} />}</h3>
        {!closed && doc?.status !== 'APPROVED' && canInvestigate(user) && (
          <button disabled={Boolean(busy)} onClick={() => run(kind, () => api.post(path), 'Draft generated')}>
            {busy === kind ? 'Generating' : doc ? 'Regenerate' : 'Generate'}
          </button>
        )}
      </div>
      {doc ? (
        <>
          <textarea rows="12" value={text} onChange={(e) => setText(e.target.value)} disabled={!draft || closed} />
          <p className="muted small">By {doc.model}. {draft ? 'Not approved yet, do not use.' : 'Approved by an officer.'}</p>
          {draft && !closed && (
            <div className="row">
              <button disabled={Boolean(busy) || text === doc.text} onClick={() => run('save', () => api.put(path, { text }), 'Draft saved')}>Save edits</button>
              {isOfficer(user) && (
                <button className="primary" disabled={Boolean(busy) || text !== doc.text} onClick={() => run('approve', () => api.post(`${path}/approve`), 'Approved')}>Approve</button>
              )}
            </div>
          )}
        </>
      ) : <p className="muted">No draft yet.</p>}
    </section>
  );
}

export default function CaseDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [item, setItem] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/cases/${id}`);
      setItem(data);
    } catch (err) {
      setError(describeError(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(label, fn, success) {
    setBusy(label);
    setError('');
    setMessage('');
    try {
      await fn();
      if (success) setMessage(success);
      await load();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setBusy('');
    }
  }

  if (!item) return error ? <Notice error={error} /> : <p className="muted">Loading case</p>;

  const closed = item.status === 'CLOSED' || item.status === 'REPORT_FILED';
  // Analysts investigate, reviewers make the closing decision
  const actions = (NEXT_STATUS[item.status] || []).filter(([status]) =>
    status === 'CLOSED' ? isOfficer(user) : canInvestigate(user));

  return (
    <>
      <header className="page-head">
        <h2>{item.reference} <Badge value={item.status} /></h2>
        <p className="muted mono">{item.accountId}</p>
      </header>
      <Notice error={error} message={message} />

      <section className="grid two">
        <div className="panel">
          <h3>Customer</h3>
          {item.customer ? (
            <>
              <p>{item.customer.occupation}, {item.customer.country}{item.customer.isPep ? ', politically exposed' : ''}</p>
              <p>Risk <Badge value={item.customer.riskLevel} /> score {item.customer.riskScore}</p>
              <ul>{item.customer.riskBreakdown?.map((f) => <li key={f.factor}>{f.detail} (+{f.points})</li>)}</ul>
            </>
          ) : (
            <p className="muted">No customer record found for this account.</p>
          )}
        </div>
        <div className="panel">
          <h3>Actions</h3>
          <div className="row">
            {actions.map(([status, label]) => (
              <button key={status} disabled={Boolean(busy)} onClick={() => run(status, () => api.patch(`/cases/${id}/status`, { status }), 'Status updated')}>
                {label}
              </button>
            ))}
            {closed && <span className="muted">This case is final.</span>}
          </div>
        </div>
      </section>

      <section className="panel">
        <h3>Alerts in this case</h3>
        <table className="table compact">
          <thead><tr><th>Severity</th><th>Rule</th><th>Details</th><th>Raised</th></tr></thead>
          <tbody>
            {item.alerts.map((alert) => (
              <tr key={alert._id}>
                <td><Badge value={alert.severity} /></td>
                <td>{alert.ruleName}</td>
                <td className="mono small">{JSON.stringify(alert.details)}</td>
                <td>{new Date(alert.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {[['summary', 'Case summary'], ['report', 'Investigation report']].map(([kind, title]) => (
        <AiDocument key={kind} kind={kind} title={title} doc={item[kind]} user={user} closed={closed} busy={busy} run={run} caseId={id} />
      ))}

      <section className="panel">
        <h3>Notes</h3>
        <ul className="notes">
          {item.notes.map((entry, index) => (
            <li key={index}>
              <strong>{entry.author?.name || 'Unknown'}</strong> <span className="muted small">{new Date(entry.at).toLocaleString()}</span>
              <p>{entry.text}</p>
            </li>
          ))}
          {!item.notes.length && <li className="muted">No notes yet.</li>}
        </ul>
        <form className="toolbar" onSubmit={(e) => { e.preventDefault(); run('note', async () => { await api.post(`/cases/${id}/notes`, { text: note }); setNote(''); }); }}>
          <input className="wide" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note" minLength={2} required />
          <button disabled={Boolean(busy)}>Add note</button>
        </form>
      </section>
    </>
  );
}
