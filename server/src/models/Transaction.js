import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    accountId: { type: String, required: true },
    counterpartyAccountId: { type: String, default: null },
    type: { type: String, enum: ['DEPOSIT', 'WITHDRAWAL', 'TRANSFER'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, default: 'INR' },
    country: { type: String, uppercase: true },
    channel: { type: String, default: 'ONLINE' },
    occurredAt: { type: Date, required: true },
    alertCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

transactionSchema.index({ accountId: 1, occurredAt: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
