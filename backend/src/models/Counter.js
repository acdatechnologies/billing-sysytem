import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true },
    key: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

counterSchema.index({ businessId: 1, key: 1 }, { unique: true });

export const Counter = mongoose.model('Counter', counterSchema);
