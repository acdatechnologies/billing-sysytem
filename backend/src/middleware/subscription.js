import { Business } from '../models/Business.js';

const DEFAULT_SUPER_ADMIN_EMAIL = (
  process.env.SUPER_ADMIN_EMAIL || 'enquiries.vndmedia@gmail.com'
).toLowerCase();

export function isSuperAdminBusiness(business) {
  if (!business) return false;
  return (
    business.role === 'SUPER_ADMIN' ||
    (business.email || '').toLowerCase() === DEFAULT_SUPER_ADMIN_EMAIL
  );
}

export async function requireActiveSubscription(req, res, next) {
  try {
    const business = await Business.findOne({ businessId: req.businessId }).select(
      'email role isActive plan planStatus subscriptionEndsAt'
    );

    if (!business) {
      return res.status(404).json({ error: 'Business account not found.' });
    }

    if (isSuperAdminBusiness(business)) {
      return next();
    }

    if (!business.isActive || business.planStatus === 'SUSPENDED') {
      return res.status(403).json({
        error: 'Your account is suspended. Please contact VND Tech support.',
        code: 'ACCOUNT_SUSPENDED',
      });
    }

    if (
      business.plan !== 'LIFETIME' &&
      business.subscriptionEndsAt &&
      new Date(business.subscriptionEndsAt).getTime() < Date.now()
    ) {
      if (business.planStatus !== 'EXPIRED') {
        await Business.updateOne(
          { businessId: req.businessId },
          { $set: { planStatus: 'EXPIRED' } }
        );
      }
      return res.status(402).json({
        error: 'Your subscription has expired. Please renew your plan to continue.',
        code: 'SUBSCRIPTION_EXPIRED',
        plan: business.plan,
        subscriptionEndsAt: business.subscriptionEndsAt,
      });
    }

    next();
  } catch (err) {
    next(err);
  }
}

export async function requireSuperAdmin(req, res, next) {
  try {
    const business = await Business.findOne({ businessId: req.businessId }).select('email role');
    if (!isSuperAdminBusiness(business)) {
      return res.status(403).json({ error: 'Super Admin access required.' });
    }
    next();
  } catch (err) {
    next(err);
  }
}
