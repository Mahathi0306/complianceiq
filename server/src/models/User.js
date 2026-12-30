import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: Object.values(ROLES), required: true },
});

export const User = mongoose.model('User', schema);
