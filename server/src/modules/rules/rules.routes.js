import { Router } from 'express';
import { z } from 'zod';
import { ROLES, SEVERITIES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { Rule } from '../../models/Rule.js';
import { HttpError, handle } from '../../utils/http.js';

const router = Router();
router.use(authenticate);

router.get('/', handle(async (req, res) => res.json(await Rule.find())));

// Only an admin can tune a rule
router.patch('/:id', authorize(ROLES.ADMIN), handle(async (req, res) => {
  const changes = z
    .object({ enabled: z.boolean(), severity: z.enum(SEVERITIES), params: z.record(z.number().positive()) })
    .partial()
    .parse(req.body);
  const rule = await Rule.findById(req.params.id);
  if (!rule) throw new HttpError(404, 'Rule not found');
  if (changes.params) changes.params = { ...rule.params, ...changes.params };
  rule.set(changes);
  res.json(await rule.save());
}));

export default router;
