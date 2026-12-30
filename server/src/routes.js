import { Router } from 'express';
import auth from './modules/auth/auth.routes.js';
import users from './modules/users/users.routes.js';
import customers from './modules/customers/customers.routes.js';
import transactions from './modules/transactions/transactions.routes.js';
import alerts from './modules/alerts/alerts.routes.js';
import cases from './modules/cases/cases.routes.js';
import rules from './modules/rules/rules.routes.js';
import reports from './modules/reports/reports.routes.js';

const router = Router();
router.use('/auth', auth);
router.use('/users', users);
router.use('/customers', customers);
router.use('/transactions', transactions);
router.use('/alerts', alerts);
router.use('/cases', cases);
router.use('/rules', rules);
router.use('/reports', reports);

export default router;
