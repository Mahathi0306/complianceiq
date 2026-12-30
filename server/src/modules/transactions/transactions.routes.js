import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { Customer } from '../../models/Customer.js';
import { Transaction } from '../../models/Transaction.js';
import { HttpError, handle } from '../../utils/http.js';
import { monitor } from './monitoring.js';

const router = Router();
router.use(authenticate);

const schema = z.object({
  accountId: z.string().trim().min(6),
  type: z.enum(['DEPOSIT', 'WITHDRAWAL', 'TRANSFER']),
  amount: z.coerce.number().positive(),
  occurredAt: z.coerce.date().default(() => new Date()),
});

router.get('/', handle(async (req, res) => {
  res.json(await Transaction.find().sort({ occurredAt: -1 }).limit(200));
}));

router.post('/', authorize(ROLES.ANALYST, ROLES.ADMIN), handle(async (req, res) => {
  const data = schema.parse(req.body);
  if (!(await Customer.exists({ accountId: data.accountId, status: 'ACTIVE' }))) {
    throw new HttpError(404, 'Unknown or inactive account');
  }
  const transaction = await Transaction.create(data);
  res.status(201).json({ transaction, alerts: await monitor(transaction) });
}));

export default router;
