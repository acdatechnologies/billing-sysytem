import mongoose from 'mongoose';

export const ALL_SCREEN_KEYS = [
  'dashboard',
  'billing',
  'products',
  'inventory',
  'customers',
  'history',
  'reports',
  'settings',
  'subscription',
];

const userGroupSchema = new mongoose.Schema(
  {
    groupId: { type: String, required: true, unique: true, index: true },
    businessId: { type: String, default: 'GLOBAL', index: true },
    name: { type: String, required: true },
    description: { type: String, default: '' },
    allowedScreens: {
      type: [String],
      default: ALL_SCREEN_KEYS,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const UserGroup = mongoose.model('UserGroup', userGroupSchema);
