import { Alert } from '../../models/Alert.js';
import { Customer } from '../../models/Customer.js';
import { Transaction } from '../../models/Transaction.js';
import { scrubDeep } from '../../utils/mask.js';

// What the LLM is allowed to see: no name, PAN, date of birth or account number
export async function buildCaseContext(found) {
  const customer = await Customer.findOne({ accountId: found.accountId }).lean();
  const alerts = await Alert.find({ _id: { $in: found.alerts } }).lean();
  const transactions = await Transaction.find({ accountId: found.accountId }).sort({ occurredAt: -1 }).limit(50).lean();
  const total = (isDeposit) =>
    transactions.filter((t) => (t.type === 'DEPOSIT') === isDeposit).reduce((sum, t) => sum + t.amount, 0);

  return scrubDeep({
    caseRef: found.reference,
    customer: {
      alias: 'Customer-1',
      riskLevel: customer?.riskLevel,
      riskScore: customer?.riskScore,
      country: customer?.country,
      occupation: customer?.occupation,
      isPep: customer?.isPep,
    },
    alerts: alerts.map((a) => ({ rule: a.ruleName, ruleType: a.ruleType, severity: a.severity, details: a.details })),
    transactions: transactions.map((t) => ({ type: t.type, amount: t.amount, at: t.occurredAt.toISOString() })),
    totals: { count: transactions.length, inflow: total(true), outflow: total(false) },
  });
}
