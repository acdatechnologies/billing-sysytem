import { Business } from '../models/Business.js';
import { isSuperAdminBusiness } from '../middleware/subscription.js';

export const SUBSCRIPTION_PLANS = [
  {
    id: 'MONTHLY',
    name: 'Monthly Plan',
    priceInr: 499,
    durationDays: 30,
    features: ['Unlimited Bills & GST Invoices', 'Web + Mobile + Desktop Sync', 'Bluetooth & Wi-Fi Printing'],
  },
  {
    id: 'YEARLY',
    name: 'Yearly Plan (Best Value)',
    priceInr: 4999,
    durationDays: 365,
    features: ['2 Months Free', 'Priority WhatsApp Support', 'All Cloud & Mobile Features'],
  },
];

export async function getSubscriptionStatus(req, res, next) {
  try {
    const business = await Business.findOne({ businessId: req.businessId }).select('-passwordHash');
    if (!business) {
      return res.status(404).json({ error: 'Business account not found.' });
    }

    const now = Date.now();
    const endsAt = business.subscriptionEndsAt ? new Date(business.subscriptionEndsAt).getTime() : null;
    const isSuperAdmin = isSuperAdminBusiness(business);

    let effectiveStatus = business.planStatus || 'ACTIVE';
    if (!business.isActive) {
      effectiveStatus = 'SUSPENDED';
    } else if (!isSuperAdmin && business.plan !== 'LIFETIME' && endsAt !== null && endsAt < now) {
      effectiveStatus = 'EXPIRED';
    }

    const daysRemaining =
      isSuperAdmin || business.plan === 'LIFETIME'
        ? 9999
        : endsAt !== null
        ? Math.max(0, Math.ceil((endsAt - now) / (1000 * 60 * 60 * 24)))
        : 0;

    res.json({
      success: true,
      subscription: {
        businessId: business.businessId,
        name: business.name,
        email: business.email,
        plan: business.plan || 'TRIAL',
        planStatus: effectiveStatus,
        subscriptionEndsAt: business.subscriptionEndsAt,
        daysRemaining,
        isSuperAdmin,
        plans: SUBSCRIPTION_PLANS,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllBusinesses(req, res, next) {
  try {
    const businesses = await Business.find({})
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .lean();

    const now = Date.now();
    const enriched = businesses.map((b) => {
      const endsAt = b.subscriptionEndsAt ? new Date(b.subscriptionEndsAt).getTime() : null;
      let effectiveStatus = b.planStatus || 'ACTIVE';
      if (!b.isActive) {
        effectiveStatus = 'SUSPENDED';
      } else if (!isSuperAdminBusiness(b) && b.plan !== 'LIFETIME' && endsAt !== null && endsAt < now) {
        effectiveStatus = 'EXPIRED';
      }
      const daysRemaining =
        b.plan === 'LIFETIME' || isSuperAdminBusiness(b)
          ? 9999
          : endsAt !== null
          ? Math.max(0, Math.ceil((endsAt - now) / (1000 * 60 * 60 * 24)))
          : 0;

      return {
        ...b,
        effectiveStatus,
        daysRemaining,
        isSuperAdmin: isSuperAdminBusiness(b),
      };
    });

    res.json({
      success: true,
      count: enriched.length,
      businesses: enriched,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateBusinessSubscription(req, res, next) {
  try {
    const { businessId } = req.params;
    const { plan, planStatus, extendDays, isActive } = req.body;

    const business = await Business.findOne({ businessId });
    if (!business) {
      return res.status(404).json({ error: 'Business not found.' });
    }

    if (plan) business.plan = plan;
    if (planStatus) business.planStatus = planStatus;
    if (typeof isActive === 'boolean') business.isActive = isActive;

    if (typeof extendDays === 'number' && extendDays > 0) {
      const baseTime =
        business.subscriptionEndsAt && new Date(business.subscriptionEndsAt).getTime() > Date.now()
          ? new Date(business.subscriptionEndsAt).getTime()
          : Date.now();
      business.subscriptionEndsAt = new Date(baseTime + extendDays * 24 * 60 * 60 * 1000);
      business.planStatus = 'ACTIVE';
      business.isActive = true;
    }

    await business.save();

    res.json({
      success: true,
      message: 'Subscription updated successfully.',
      business: {
        businessId: business.businessId,
        name: business.name,
        plan: business.plan,
        planStatus: business.planStatus,
        isActive: business.isActive,
        subscriptionEndsAt: business.subscriptionEndsAt,
      },
    });
  } catch (err) {
    next(err);
  }
}
