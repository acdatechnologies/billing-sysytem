import bcrypt from 'bcryptjs';
import { Business } from '../models/Business.js';

export async function seedDefaults() {
  try {
    // Seed Default Super Admin account if not present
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
  } catch (err) {
    console.error('[Seed] Error seeding defaults:', err.message);
  }
}
