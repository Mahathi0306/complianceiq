import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';

await mongoose.connect(env.mongoUri);
app.listen(env.port, () => console.log(`API running on port ${env.port}`));
