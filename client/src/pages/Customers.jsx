import { useCallback, useEffect, useState } from 'react';
import { api, describeError } from '../api.js';
import { canInvestigate, isOfficer, useAuth } from '../auth.jsx';
import Badge from '../components/Badge.jsx';
import Notice from '../components/Notice.jsx';

const FIELDS = [
  ['fullName', 'Full name'], ['dob', 'Date of birth', 'date'], ['pan', 'PAN'], ['country', 'Country code'],
  ['occupation', 'Occupation'], ['annualIncome', 'Annual income', 'number'], ['expectedMonthlyVolume', 'Expected monthly volume', 'number'],
];
const blank = { ...Object.fromEntries(FIELDS.map(([name]) => [name, ''])), country: 'IN', isPep: false };

export default function Customers() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(blank);
  const [tx, setTx] = useState({ accountId: '', type: 'DEPOSIT', amount: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(() => api.get('/customers').then(setCustomers).catch((err) => setError(describeError(err))), []);
  useEffect(() => { load(); }, [load]);

  async function run(fn) {
    setError('');
    setMessage('');
    try {
      setMessage(await fn());
      await load();
    } catch (err) {
      setError(describeError(err));
    }
  }

  const onboard = (event) => {
    event.preventDefault();
    run(async () => {
      const created = await api.post('/customers', form);
      setForm(blank);
      return `${created.fullName}: ${created.riskLevel} risk, ${created.status}`;
    });
  };

  const record = (event) => {
    event.preventDefault();
    run(async () => {
      const result = await api.post('/transactions', tx);
      setTx({ ...tx, amount: '' });
      return `Transaction saved, ${result.alerts} alert(s) raised`;
    });
  };

  const decide = (id, decision) => {
    const note = window.prompt('Reason for this decision');
    if (note) run(async () => {
      await api.post(`/customers/${id}/decision`, { decision, note });
      return `Customer ${decision.toLowerCase()}`;
    });
  };

  return (
    <>
      <header className="page-head"><h2>Customers</h2></header>
      <Notice error={error} message={message} />

      {canInvestigate(user) && (
        <>
          <section className="panel">
            <h3>Onboard a customer</h3>
            <form className="form-grid" onSubmit={onboard}>
              {FIELDS.map(([name, label, type = 'text']) => (
                <label key={name}>{label}
                  <input type={type} required value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
                </label>
              ))}
              <label className="check">
                <input type="checkbox" checked={form.isPep} onChange={(e) => setForm({ ...form, isPep: e.target.checked })} />
                Politically exposed person
              </label>
              <button className="primary">Onboard</button>
            </form>
          </section>

          <section className="panel">
            <h3>Record a transaction</h3>
            <form className="toolbar" onSubmit={record}>
              <select required value={tx.accountId} onChange={(e) => setTx({ ...tx, accountId: e.target.value })}>
                <option value="">Choose account</option>
                {customers.filter((c) => c.accountId).map((c) => <option key={c._id} value={c.accountId}>{c.fullName}</option>)}
              </select>
              <select value={tx.type} onChange={(e) => setTx({ ...tx, type: e.target.value })}>
                {['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'].map((type) => <option key={type}>{type}</option>)}
              </select>
              <input type="number" min="1" required placeholder="Amount" value={tx.amount} onChange={(e) => setTx({ ...tx, amount: e.target.value })} />
              <button>Save</button>
            </form>
          </section>
        </>
      )}

      <table className="table">
        <thead><tr><th>Name</th><th>Status</th><th>Risk</th><th>Why</th><th>Account</th><th /></tr></thead>
        <tbody>
          {customers.map((c) => (
            <tr key={c._id}>
              <td>{c.fullName}</td>
              <td><Badge value={c.status} /></td>
              <td><Badge value={c.riskLevel} /> {c.riskScore}</td>
              <td className="small">{c.riskBreakdown.map((f) => f.detail).join('; ') || '-'}</td>
              <td className="mono">{c.accountId || '-'}</td>
              <td className="actions">
                {c.status === 'PENDING' && isOfficer(user) && (
                  <>
                    <button onClick={() => decide(c._id, 'APPROVED')}>Approve</button>
                    <button onClick={() => decide(c._id, 'REJECTED')}>Reject</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
