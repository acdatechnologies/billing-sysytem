import mongoose from 'mongoose';

const businessSchema = new mongoose.Schema(
  {
    businessId: { type: String, required: true, unique: true, index: true },
    domainName: { type: String, default: '', index: true },
    schemaName: { type: String, default: '' },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, required: true },
    panNumber: { type: String, default: '' },
    gstin: { type: String },
    address: { type: String },
    businessType: { type: String, default: '' },
    businessCategory: { type: String, default: '' },
    pincode: { type: String, default: '' },
    logoData: { type: String, default: '' },
    signatureData: { type: String, default: '' },
    userGroupId: { type: String, default: '' },
    country: { type: String, default: '' },
    state: { type: String, default: 'Tamil Nadu' },
    city: { type: String, default: '' },
    stateCode: { type: String, default: '33' },
    website: { type: String, default: 'vndtech.in' },
    isActive: { type: Boolean, default: true },
    role: { type: String, enum: ['BUSINESS', 'SUPER_ADMIN'], default: 'BUSINESS' },
    plan: { type: String, enum: ['TRIAL', 'MONTHLY', 'YEARLY', 'LIFETIME'], default: 'TRIAL' },
    planStatus: { type: String, enum: ['ACTIVE', 'EXPIRED', 'SUSPENDED'], default: 'ACTIVE' },
    subscriptionEndsAt: {
      type: Date,
      default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    lastSyncAt: { type: Date },
  },
  { timestamps: true }
);

export const Business = mongoose.model('Business', businessSchema);
