import { Alert } from '../../models/Alert.js';
import { Rule } from '../../models/Rule.js';
import { SEVERITIES } from '../../config/constants.js';
import { evaluators } from '../rules/evaluators.js';

// Runs every enabled rule on a saved transaction and raises alerts
export async function monitor(transaction) {
  let raised = 0;
  for (const rule of await Rule.find({ enabled: true }).lean()) {
    const details = await evaluators[rule.type]?.(rule, transaction);
    if (!details) continue;
    await Alert.create({
      transaction: transaction._id,
      rule: rule._id,
      ruleName: rule.name,
      ruleType: rule.type,
      accountId: transaction.accountId,
      severity: rule.severity,
      priority: SEVERITIES.indexOf(rule.severity) + 1,
      details,
    });
    raised += 1;
  }
  transaction.alertCount = raised;
  await transaction.save();
  return raised;
}
