import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import { HttpError, handle } from '../../utils/http.js';

const router = Router();

router.post('/login', handle(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(String(password), user.passwordHash))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  const accessToken = jwt.sign({ role: user.role }, env.jwtSecret, { subject: user.id, expiresIn: '8h' });
  res.json({ accessToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

export default router;
