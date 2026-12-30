import { Transaction } from '../../models/Transaction.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

// Each rule returns details when it is broken, otherwise null
export const evaluators = {
  // High-value transaction
  THRESHOLD: async ({ params }, tx) =>
    tx.amount >= params.amount ? { amount: tx.amount, limit: params.amount } : null,

  // Structuring: several deposits kept just below the limit
  STRUCTURING: async ({ params }, tx) => {
    const { limit, margin, windowHours, minCount } = params;
    const lower = limit * (1 - margin);
    if (tx.type !== 'DEPOSIT' || tx.amount < lower || tx.amount >= limit) return null;
    const count = await Transaction.countDocuments({
      accountId: tx.accountId,
      type: 'DEPOSIT',
      amount: { $gte: lower, $lt: limit },
      occurredAt: { $gte: new Date(tx.occurredAt - windowHours * HOUR), $lte: tx.occurredAt },
    });
    return count >= minCount ? { count, windowHours } : null;
  },

  // Unusual frequency: too many transactions in a short time
  VELOCITY: async ({ params }, tx) => {
    const { windowSeconds, maxCount } = params;
    const count = await Transaction.countDocuments({
      accountId: tx.accountId,
      occurredAt: { $gte: new Date(tx.occurredAt - windowSeconds * 1000), $lte: tx.occurredAt },
    });
    return count > maxCount ? { count, maxCount, windowSeconds } : null;
  },

  // Dormant account: a large amount after a long quiet period
  DORMANT: async ({ params }, tx) => {
    const previous = await Transaction.findOne({ accountId: tx.accountId, occurredAt: { $lt: tx.occurredAt } })
      .sort({ occurredAt: -1 });
    if (!previous || tx.amount < params.minAmount) return null;
    const inactiveDays = Math.floor((tx.occurredAt - previous.occurredAt) / DAY);
    return inactiveDays >= params.inactiveDays ? { inactiveDays, amount: tx.amount } : null;
  },
};
