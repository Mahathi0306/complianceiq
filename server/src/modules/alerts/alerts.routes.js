import { Router } from 'express';
import { z } from 'zod';
import { ROLES, SEVERITIES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { Alert } from '../../models/Alert.js';
import { HttpError, handle } from '../../utils/http.js';

const router = Router();
router.use(authenticate);

const filters = z.object({
  status: z.enum(['OPEN', 'IN_CASE', 'DISMISSED']).optional(),
  severity: z.enum(SEVERITIES).optional(),
  assignedTo: z.literal('me').optional(),
});

router.get('/', handle(async (req, res) => {
  const query = filters.parse(req.query);
  if (query.assignedTo) query.assignedTo = req.user.id;
  res.json(await Alert.find(query).sort({ priority: -1, createdAt: 1 }).limit(200).populate('assignedTo', 'name'));
}));

async function updateOpenAlert(id, changes) {
  const alert = await Alert.findOneAndUpdate({ _id: id, status: 'OPEN' }, changes, { new: true });
  if (!alert) throw new HttpError(409, 'Only open alerts can be changed');
  return alert;
}

const triage = authorize(ROLES.ANALYST, ROLES.ADMIN);

router.patch('/:id/assign', triage, handle(async (req, res) => {
  res.json(await updateOpenAlert(req.params.id, { assignedTo: req.user.id }));
}));

router.post('/:id/dismiss', triage, handle(async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5) }).parse(req.body);
  res.json(await updateOpenAlert(req.params.id, { status: 'DISMISSED', dismissReason: reason }));
}));

export default router;
