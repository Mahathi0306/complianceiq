import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/complianceiq',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8000',
};
