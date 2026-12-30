import bcrypt from 'bcryptjs';
import { Business } from '../models/Business.js';
import { UserGroup, ALL_SCREEN_KEYS } from '../models/UserGroup.js';

export async function seedDefaults() {
  try {
    // 1. Seed Default Super Admin account if not present
    const adminEmail = (
      process.env.SUPER_ADMIN_EMAIL || 'enquiries.vndmedia@gmail.com'
    ).toLowerCase().trim();
    const adminPassword = process.env.SUPER_ADMIN_PASSWORD || 'VndAdmin@2026';

    const existingAdmin = await Business.findOne({ email: adminEmail });
    if (!existingAdmin) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(adminPassword, salt);

      await Business.create({
        businessId: 'biz_super_admin',
        name: 'VND Tech Super Admin',
        email: adminEmail,
        passwordHash,
        phone: '8825508237',
        gstin: '',
        address: 'VND Tech HQ',
        role: 'SUPER_ADMIN',
        plan: 'LIFETIME',
        planStatus: 'ACTIVE',
        isActive: true,
      });
      console.log(`[Seed] Default Super Admin created: ${adminEmail}`);
    } else if (existingAdmin.role !== 'SUPER_ADMIN' || existingAdmin.plan !== 'LIFETIME') {
      await Business.updateOne(
        { _id: existingAdmin._id },
        { $set: { role: 'SUPER_ADMIN', plan: 'LIFETIME', planStatus: 'ACTIVE', isActive: true } }
      );
    }

    // 2. Seed Default User Groups if none exist
    const groupCount = await UserGroup.countDocuments();
    if (groupCount === 0) {
      await UserGroup.insertMany([
        {
          groupId: 'grp_owner',
          businessId: 'GLOBAL',
          name: 'Shop Owner (All Screens)',
          description: 'Full access to all billing, stock, reports, and settings',
          allowedScreens: ALL_SCREEN_KEYS,
        },
        {
          groupId: 'grp_cashier',
          businessId: 'GLOBAL',
          name: 'Billing Cashier',
          description: 'New Billing, Bill History, and Customers only',
          allowedScreens: ['dashboard', 'billing', 'customers', 'history'],
        },
        {
          groupId: 'grp_inventory',
          businessId: 'GLOBAL',
          name: 'Inventory Manager',
          description: 'Products, Inventory Stock, and Dashboard',
          allowedScreens: ['dashboard', 'products', 'inventory'],
        },
      ]);
      console.log('[Seed] Default User Groups created (Owner, Cashier, Inventory Manager)');
    }
  } catch (err) {
    console.error('[Seed] Error seeding defaults:', err.message);
  }
}
