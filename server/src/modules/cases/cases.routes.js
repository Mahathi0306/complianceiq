import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { Alert } from '../../models/Alert.js';
import { Case } from '../../models/Case.js';
import { Customer } from '../../models/Customer.js';
import { HttpError, handle } from '../../utils/http.js';
import { generate } from '../ai/ai.client.js';
import { buildCaseContext } from './caseContext.js';

const router = Router();
router.use(authenticate);

const investigator = authorize(ROLES.ANALYST, ROLES.ADMIN);
const officer = authorize(ROLES.REVIEWER, ROLES.ADMIN);
const FINAL = ['CLOSED', 'REPORT_FILED'];

async function openCase(id) {
  const found = await Case.findById(id);
  if (!found) throw new HttpError(404, 'Case not found');
  if (FINAL.includes(found.status)) throw new HttpError(409, 'This case is already final');
  return found;
}

function documentKind(req) {
  const { kind } = req.params;
  if (!['summary', 'report'].includes(kind)) throw new HttpError(404, 'Unknown document');
  return kind;
}

router.get('/', handle(async (req, res) => {
  res.json(await Case.find().sort({ createdAt: -1 }).limit(200).populate('assignee', 'name'));
}));

router.get('/:id', handle(async (req, res) => {
  const found = await Case.findById(req.params.id).populate('alerts').populate('notes.author', 'name').lean();
  if (!found) throw new HttpError(404, 'Case not found');
  const customer = await Customer.findOne({ accountId: found.accountId }).lean();
  res.json({ ...found, customer });
}));

router.post('/', investigator, handle(async (req, res) => {
  const { alertIds } = z.object({ alertIds: z.array(z.string()).min(1) }).parse(req.body);
  const alerts = await Alert.find({ _id: { $in: alertIds }, status: 'OPEN' });
  if (alerts.length !== alertIds.length) throw new HttpError(409, 'Some alerts are no longer open');
  if (new Set(alerts.map((a) => a.accountId)).size !== 1) {
    throw new HttpError(400, 'All alerts in a case must belong to the same account');
  }
  const created = await Case.create({
    reference: `CASE-${Date.now()}`,
    accountId: alerts[0].accountId,
    alerts: alertIds,
    assignee: req.user.id,
    createdBy: req.user.id,
  });
  await Alert.updateMany({ _id: { $in: alertIds } }, { status: 'IN_CASE', case: created._id });
  res.status(201).json(created);
}));

// Workflow: analyst investigates and escalates, reviewer makes the closing decision
router.patch('/:id/status', handle(async (req, res) => {
  const { status } = z.object({ status: z.enum(['INVESTIGATING', 'ESCALATED', 'CLOSED']) }).parse(req.body);
  const allowed = status === 'CLOSED' ? [ROLES.REVIEWER, ROLES.ADMIN] : [ROLES.ANALYST, ROLES.ADMIN];
  if (!allowed.includes(req.user.role)) throw new HttpError(403, 'Your role cannot make this change');
  const found = await openCase(req.params.id);
  found.status = status;
  if (status === 'CLOSED') found.closedAt = new Date();
  res.json(await found.save());
}));

router.post('/:id/notes', handle(async (req, res) => {
  const { text } = z.object({ text: z.string().trim().min(2) }).parse(req.body);
  const found = await openCase(req.params.id);
  found.notes.push({ author: req.user.id, text });
  res.status(201).json(await found.save());
}));

// AI draft: always saved as DRAFT
router.post('/:id/:kind', investigator, handle(async (req, res) => {
  const kind = documentKind(req);
  const found = await openCase(req.params.id);
  if (found[kind]?.status === 'APPROVED') throw new HttpError(409, 'Already approved');
  const result = await generate(kind, await buildCaseContext(found));
  found[kind] = { ...result, generatedAt: new Date(), status: 'DRAFT' };
  res.json(await found.save());
}));

router.put('/:id/:kind', handle(async (req, res) => {
  const kind = documentKind(req);
  const { text } = z.object({ text: z.string().trim().min(20) }).parse(req.body);
  const found = await openCase(req.params.id);
  if (found[kind]?.status !== 'DRAFT') throw new HttpError(409, 'There is no editable draft');
  found[kind].text = text;
  res.json(await found.save());
}));

// Mandatory officer approval. Approving the report files it and ends the case
router.post('/:id/:kind/approve', officer, handle(async (req, res) => {
  const kind = documentKind(req);
  const found = await openCase(req.params.id);
  if (found[kind]?.status !== 'DRAFT') throw new HttpError(409, 'There is no draft to approve');
  Object.assign(found[kind], { status: 'APPROVED', approvedBy: req.user.id, approvedAt: new Date() });
  if (kind === 'report') Object.assign(found, { status: 'REPORT_FILED', closedAt: new Date() });
  res.json(await found.save());
}));

export default router;
