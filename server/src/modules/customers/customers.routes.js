import { Router } from 'express';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { ROLES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { Customer } from '../../models/Customer.js';
import { HttpError, handle } from '../../utils/http.js';
import { screenName } from '../screening/screening.js';
import { computeRisk } from '../risk/risk.engine.js';

const router = Router();
router.use(authenticate);

const schema = z.object({
  fullName: z.string().trim().min(3),
  dob: z.coerce.date().refine((d) => Date.now() - d.getTime() >= 18 * 365.25 * 86400000, 'Must be at least 18'),
  pan: z.string().trim().toUpperCase().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format'),
  country: z.string().trim().length(2).toUpperCase(),
  occupation: z.string().trim().min(2),
  annualIncome: z.coerce.number().nonnegative(),
  expectedMonthlyVolume: z.coerce.number().nonnegative(),
  isPep: z.boolean().default(false),
});

const newAccountId = () => `ACC${randomInt(1_000_000_000, 9_999_999_999)}`;

// Onboarding: validate, screen against the watchlist, score risk, then approve or send for review
export async function onboardCustomer(input) {
  const data = schema.parse(input);
  const screening = await screenName(data.fullName);
  const risk = computeRisk(data, { screeningScore: screening.topScore });
  const needsReview = risk.level === 'HIGH' || screening.topScore >= 0.85;
  return Customer.create({
    ...data,
    screening,
    riskScore: risk.score,
    riskLevel: risk.level,
    riskBreakdown: risk.breakdown,
    status: needsReview ? 'PENDING' : 'ACTIVE',
    accountId: needsReview ? undefined : newAccountId(),
  });
}

router.get('/', handle(async (req, res) => res.json(await Customer.find().sort({ createdAt: -1 }).limit(200))));

router.post('/', authorize(ROLES.ANALYST, ROLES.ADMIN), handle(async (req, res) => {
  res.status(201).json(await onboardCustomer(req.body));
}));

router.post('/:id/decision', authorize(ROLES.REVIEWER, ROLES.ADMIN), handle(async (req, res) => {
  const { decision, note } = z
    .object({ decision: z.enum(['APPROVED', 'REJECTED']), note: z.string().trim().min(3) })
    .parse(req.body);
  const update = decision === 'APPROVED'
    ? { status: 'ACTIVE', accountId: newAccountId(), reviewNote: note }
    : { status: 'REJECTED', reviewNote: note };
  const customer = await Customer.findOneAndUpdate({ _id: req.params.id, status: 'PENDING' }, update, { new: true });
  if (!customer) throw new HttpError(409, 'This customer is not waiting for review');
  res.json(customer);
}));

export default router;
