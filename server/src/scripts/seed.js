import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Rule } from '../models/Rule.js';
import { Watchlist } from '../models/Watchlist.js';
import { Customer } from '../models/Customer.js';
import { Transaction } from '../models/Transaction.js';
import { Alert } from '../models/Alert.js';
import { Case } from '../models/Case.js';
import { onboardCustomer } from '../modules/customers/customers.routes.js';
import { monitor } from '../modules/transactions/monitoring.js';

// Resets the database and fills it with demo data
await mongoose.connect(env.mongoUri);
await mongoose.connection.dropDatabase();
await Promise.all([User, Customer, Watchlist].map((model) => model.syncIndexes()));

const passwordHash = await bcrypt.hash('Passw0rd!2024', 10);
await User.create(
  ['admin', 'analyst', 'reviewer'].map((role) => ({
    name: `Demo ${role}`,
    email: `${role}@complianceiq.dev`,
    role: role.toUpperCase(),
    passwordHash,
  }))
);

await Rule.create([
  { name: 'High-value transaction', type: 'THRESHOLD', severity: 'MEDIUM', params: { amount: 1000000 } },
  { name: 'Structuring', type: 'STRUCTURING', severity: 'HIGH', params: { limit: 1000000, margin: 0.1, windowHours: 72, minCount: 3 } },
  { name: 'Unusual frequency', type: 'VELOCITY', severity: 'MEDIUM', params: { windowSeconds: 600, maxCount: 5 } },
  { name: 'Dormant account activity', type: 'DORMANT', severity: 'HIGH', params: { inactiveDays: 90, minAmount: 200000 } },
]);

await Watchlist.create([
  { name: 'Viktor Petrov', aliases: ['V D Petrov'], source: 'SANCTIONS' },
  { name: 'Muhammad Al Rashid', source: 'SANCTIONS' },
  { name: 'Ananya Deshpande', source: 'PEP' },
]);

const person = (fullName, pan, occupation, extra = {}) => ({
  fullName, pan, occupation, dob: '1990-05-14', country: 'IN',
  annualIncome: 1200000, expectedMonthlyVolume: 90000, ...extra,
});

const [meera, sanjay, imran, pooja] = [
  await onboardCustomer(person('Meera Krishnan', 'ABCDE1001A', 'Teacher')),
  await onboardCustomer(person('Sanjay Rao', 'ABCDE1002B', 'Trader')),
  await onboardCustomer(person('Imran Qureshi', 'ABCDE1003C', 'Jeweller')),
  await onboardCustomer(person('Pooja Nambiar', 'ABCDE1004D', 'Engineer')),
];
await onboardCustomer(person('Victor Petrov', 'ABCDE1005E', 'Consultant')); // waits for review

async function send(customer, type, amount, daysAgo = 0) {
  const occurredAt = new Date(Date.now() - daysAgo * 86400000);
  await monitor(await Transaction.create({ accountId: customer.accountId, type, amount, occurredAt }));
}

await send(meera, 'TRANSFER', 1500000); // high value
for (const amount of [980000, 960000, 990000]) await send(sanjay, 'DEPOSIT', amount); // structuring
for (let i = 0; i < 7; i += 1) await send(imran, 'WITHDRAWAL', 5000); // frequency
await send(pooja, 'DEPOSIT', 10000, 200);
await send(pooja, 'WITHDRAWAL', 300000); // dormant

console.log(`Seeded. ${await Alert.countDocuments()} alerts, ${await Case.countDocuments()} cases.`);
console.log('Login: admin@ / analyst@ / reviewer@complianceiq.dev, password Passw0rd!2024');
await mongoose.disconnect();
