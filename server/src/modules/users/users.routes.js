import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ROLES } from '../../config/constants.js';
import { authenticate, authorize } from '../../middleware/auth.js';
import { User } from '../../models/User.js';
import { handle } from '../../utils/http.js';

const router = Router();
router.use(authenticate, authorize(ROLES.ADMIN));

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(Object.values(ROLES)),
});

router.get('/', handle(async (req, res) => res.json(await User.find())));

router.post('/', handle(async (req, res) => {
  const { password, ...data } = schema.parse(req.body);
  const user = await User.create({ ...data, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ id: user.id, email: user.email, role: user.role });
}));

export default router;
