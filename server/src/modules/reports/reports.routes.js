import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { Alert } from '../../models/Alert.js';
import { Case } from '../../models/Case.js';
import { Customer } from '../../models/Customer.js';
import { handle } from '../../utils/http.js';

const router = Router();

const countBy = async (Model, field, match = {}) => {
  const rows = await Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
};

router.get('/summary', authenticate, handle(async (req, res) => {
  res.json({
    openAlertsBySeverity: await countBy(Alert, 'severity', { status: 'OPEN' }),
    casesByStatus: await countBy(Case, 'status'),
    riskDistribution: await countBy(Customer, 'riskLevel'),
    pendingCustomers: await Customer.countDocuments({ status: 'PENDING' }),
  });
}));

export default router;
