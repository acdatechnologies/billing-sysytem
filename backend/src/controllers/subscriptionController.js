import bcrypt from 'bcryptjs';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { UserGroup, ALL_SCREEN_KEYS } from '../models/UserGroup.js';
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
    const isSuperAdmin = !req.userId && isSuperAdminBusiness(business);

    let allowedScreens = ALL_SCREEN_KEYS;
    let userGroupName = isSuperAdmin ? 'Super Admin' : 'Owner';
    if (req.userId) {
      const user = await User.findOne({ userId: req.userId }).select('-passwordHash');
      if (user?.userGroupId) {
        const grp = await UserGroup.findOne({ groupId: user.userGroupId });
        if (grp && grp.isActive && grp.allowedScreens?.length) {
          allowedScreens = grp.allowedScreens;
          userGroupName = grp.name;
        }
      } else if (Array.isArray(req.allowedScreens)) {
        allowedScreens = req.allowedScreens;
        userGroupName = 'Staff';
      }
    } else if (!isSuperAdmin && business.userGroupId) {
      const grp = await UserGroup.findOne({ groupId: business.userGroupId });
      if (grp && grp.isActive && grp.allowedScreens?.length) {
        allowedScreens = grp.allowedScreens;
        userGroupName = grp.name;
      }
    } else if (!isSuperAdmin && business.userGroupId) {
      const grp = await UserGroup.findOne({ groupId: business.userGroupId });
      if (grp && grp.isActive && grp.allowedScreens?.length) {
        allowedScreens = grp.allowedScreens;
        userGroupName = grp.name;
      }
    }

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
        allowedScreens,
        userGroupName,
        allScreens: ALL_SCREEN_KEYS,
        plans: SUBSCRIPTION_PLANS,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllBusinesses(req, res, next) {
  try {
    const isAll = req.query.all === 'true';
    const page = Math.max(parseInt(String(req.query.page || '1'), 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '10'), 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const totalCount = await Business.countDocuments({});
    const query = Business.find({}).select('-passwordHash').sort({ createdAt: -1 });
    if (!isAll) {
      query.skip(skip).limit(limit);
    }
    const businesses = await query.lean();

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
      totalCount,
      page: isAll ? 1 : page,
      limit: isAll ? totalCount : limit,
      totalPages: isAll ? 1 : Math.max(1, Math.ceil(totalCount / limit)),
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

// Super Admin: Create a new Company (starts with 14-day Free Trial)
export async function createCompanyByAdmin(req, res, next) {
  try {
    const {
      name,
      domainName,
      email,
      password,
      phone,
      panNumber,
      gstin,
      address,
      country,
      state,
      city,
      pincode,
      businessType,
      businessCategory,
      userGroupId,
      trialDays = 14,
    } = req.body;
    if (!name || !email || !password || !phone) {
      return res.status(400).json({ error: 'Name, email, password and phone are required.' });
    }

    const cleanDomain = String(domainName || name)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '')
      .replace(/^-+|-+$/g, '');

    if (!cleanDomain || cleanDomain.length < 2) {
      return res.status(400).json({ error: 'Valid domain name (min 2 letters/numbers) is required.' });
    }

    const existingDomain = await Business.findOne({
      $or: [{ domainName: cleanDomain }, { businessId: cleanDomain }],
    });
    if (existingDomain) {
      return res.status(409).json({
        error: `Domain name "${cleanDomain}" is already taken. Please choose another.`,
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingBiz = await Business.findOne({ email: normalizedEmail });
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingBiz || existingUser) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const schemaName = cleanDomain;
    const businessId = cleanDomain;
    const endsAt = new Date(Date.now() + Number(trialDays || 14) * 24 * 60 * 60 * 1000);

    const business = new Business({
      businessId,
      domainName: cleanDomain,
      schemaName,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: phone.trim(),
      panNumber: (panNumber || '').trim().toUpperCase(),
      gstin: (gstin || '').trim().toUpperCase(),
      address: (address || '').trim(),
      country: (country || '').trim(),
      state: (state || '').trim() || 'Tamil Nadu',
      city: (city || '').trim(),
      pincode: (pincode || '').trim(),
      businessType: (businessType || '').trim(),
      businessCategory: (businessCategory || '').trim(),
      userGroupId: (userGroupId || '').trim(),
      plan: 'TRIAL',
      planStatus: 'ACTIVE',
      subscriptionEndsAt: endsAt,
      isActive: true,
    });
    await business.save();

    res.status(201).json({
      success: true,
      message: `Company "${business.name}" (${cleanDomain}) created with ${trialDays}-day free trial.`,
      business: {
        businessId: business.businessId,
        domainName: business.domainName,
        schemaName: business.schemaName,
        name: business.name,
        email: business.email,
        phone: business.phone,
        panNumber: business.panNumber,
        address: business.address,
        country: business.country,
        state: business.state,
        city: business.city,
        pincode: business.pincode,
        businessType: business.businessType,
        businessCategory: business.businessCategory,
        userGroupId: business.userGroupId,
        plan: business.plan,
        planStatus: business.planStatus,
        subscriptionEndsAt: business.subscriptionEndsAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Update Company details
export async function updateCompanyByAdmin(req, res, next) {
  try {
    const { businessId } = req.params;
    const {
      name,
      email,
      password,
      phone,
      panNumber,
      gstin,
      address,
      country,
      state,
      city,
      pincode,
      businessType,
      businessCategory,
      userGroupId,
    } = req.body;

    const business = await Business.findOne({ businessId });
    if (!business) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    if (name !== undefined) business.name = name.trim();
    if (phone !== undefined) business.phone = phone.trim();
    if (panNumber !== undefined) business.panNumber = panNumber.trim().toUpperCase();
    if (gstin !== undefined) business.gstin = gstin.trim().toUpperCase();
    if (address !== undefined) business.address = address.trim();
    if (country !== undefined) business.country = country.trim();
    if (state !== undefined) business.state = state.trim();
    if (city !== undefined) business.city = city.trim();
    if (pincode !== undefined) business.pincode = pincode.trim();
    if (businessType !== undefined) business.businessType = businessType.trim();
    if (businessCategory !== undefined) business.businessCategory = businessCategory.trim();
    if (userGroupId !== undefined) business.userGroupId = userGroupId.trim();

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      if (!normalizedEmail) {
        return res.status(400).json({ error: 'Email cannot be empty.' });
      }
      const existingBiz = await Business.findOne({
        email: normalizedEmail,
        businessId: { $ne: businessId },
      });
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingBiz || existingUser) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }
      business.email = normalizedEmail;
    }

    if (password !== undefined && password !== '') {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      const salt = await bcrypt.genSalt(10);
      business.passwordHash = await bcrypt.hash(password, salt);
    }

    await business.save();

    res.json({
      success: true,
      message: `Company "${business.name}" updated successfully.`,
      business: {
        businessId: business.businessId,
        schemaName: business.schemaName,
        name: business.name,
        email: business.email,
        phone: business.phone,
        panNumber: business.panNumber,
        gstin: business.gstin,
        address: business.address,
        country: business.country,
        state: business.state,
        city: business.city,
        pincode: business.pincode,
        businessType: business.businessType,
        businessCategory: business.businessCategory,
        userGroupId: business.userGroupId,
        plan: business.plan,
        planStatus: business.planStatus,
        subscriptionEndsAt: business.subscriptionEndsAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Delete a Company and its staff users
export async function deleteCompanyByAdmin(req, res, next) {
  try {
    const { businessId } = req.params;
    const business = await Business.findOne({ businessId });
    if (!business) {
      return res.status(404).json({ error: 'Company not found.' });
    }
    if (isSuperAdminBusiness(business)) {
      return res.status(400).json({ error: 'Cannot delete Super Admin account.' });
    }

    await User.deleteMany({ businessId });
    await Business.deleteOne({ businessId });

    res.json({ success: true, message: `Company "${business.name}" deleted successfully.` });
  } catch (err) {
    next(err);
  }
}

// Super Admin: List Users for a Company
export async function listCompanyUsers(req, res, next) {
  try {
    const { businessId } = req.params;
    const isAll = req.query.all === 'true';
    const page = Math.max(parseInt(String(req.query.page || '1'), 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '10'), 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const totalCount = await User.countDocuments({ businessId });
    const query = User.find({ businessId }).select('-passwordHash').sort({ createdAt: -1 });
    if (!isAll) {
      query.skip(skip).limit(limit);
    }
    const users = await query.lean();
    const groups = await UserGroup.find({}).lean();
    const groupMap = new Map(groups.map((g) => [g.groupId, g]));

    const enriched = users.map((u) => ({
      ...u,
      userGroupName: groupMap.get(u.userGroupId)?.name || 'Default Staff',
      allowedScreens: groupMap.get(u.userGroupId)?.allowedScreens || ['dashboard', 'billing', 'history'],
    }));

    res.json({
      success: true,
      count: enriched.length,
      totalCount,
      page: isAll ? 1 : page,
      limit: isAll ? totalCount : limit,
      totalPages: isAll ? 1 : Math.max(1, Math.ceil(totalCount / limit)),
      users: enriched,
    });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Create a User inside a Company
export async function createCompanyUser(req, res, next) {
  try {
    const { businessId } = req.params;
    const { name, email, password, phone, userGroupId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const company = await Business.findOne({ businessId });
    if (!company) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingBiz = await Business.findOne({ email: normalizedEmail });
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingBiz || existingUser) {
      return res.status(409).json({ error: 'Email is already in use.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const user = new User({
      userId,
      businessId,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      phone: (phone || '').trim(),
      userGroupId: userGroupId || '',
      isActive: true,
    });
    await user.save();

    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      user: {
        userId: user.userId,
        businessId: user.businessId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        userGroupId: user.userGroupId,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Update User details, Group, Password, or Active status
export async function updateCompanyUser(req, res, next) {
  try {
    const { userId } = req.params;
    const { userGroupId, isActive, name, email, phone, password } = req.body;

    const updates = {};
    if (userGroupId !== undefined) updates.userGroupId = userGroupId;
    if (typeof isActive === 'boolean') updates.isActive = isActive;
    if (name !== undefined) updates.name = name.trim();
    if (phone !== undefined) updates.phone = phone.trim();

    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      if (!normalizedEmail) {
        return res.status(400).json({ error: 'Email cannot be empty.' });
      }
      const existingBiz = await Business.findOne({ email: normalizedEmail });
      const existingUser = await User.findOne({ email: normalizedEmail, userId: { $ne: userId } });
      if (existingBiz || existingUser) {
        return res.status(409).json({ error: 'Email is already in use.' });
      }
      updates.email = normalizedEmail;
    }

    if (password !== undefined && password !== '') {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      const salt = await bcrypt.genSalt(10);
      updates.passwordHash = await bcrypt.hash(password, salt);
    }

    const user = await User.findOneAndUpdate({ userId }, { $set: updates }, { new: true }).select(
      '-passwordHash'
    );
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Delete a Company User
export async function deleteCompanyUser(req, res, next) {
  try {
    const { userId } = req.params;
    const deleted = await User.findOneAndDelete({ userId });
    if (!deleted) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ success: true, message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
}

// Super Admin: List User Groups
export async function listUserGroups(req, res, next) {
  try {
    const isAll = req.query.all === 'true';
    const page = Math.max(parseInt(String(req.query.page || '1'), 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(String(req.query.limit || '10'), 10) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const totalCount = await UserGroup.countDocuments({});
    const query = UserGroup.find({}).sort({ createdAt: 1 });
    if (!isAll) {
      query.skip(skip).limit(limit);
    }
    const groups = await query.lean();

    res.json({
      success: true,
      count: groups.length,
      totalCount,
      page: isAll ? 1 : page,
      limit: isAll ? totalCount : limit,
      totalPages: isAll ? 1 : Math.max(1, Math.ceil(totalCount / limit)),
      groups,
      allScreens: ALL_SCREEN_KEYS,
    });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Create User Group with custom allowedScreens
export async function createUserGroup(req, res, next) {
  try {
    const { name, description, allowedScreens, businessId } = req.body;
    if (!name || !Array.isArray(allowedScreens) || allowedScreens.length === 0) {
      return res.status(400).json({ error: 'Group name and at least one screen are required.' });
    }

    const groupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const group = new UserGroup({
      groupId,
      businessId: businessId || 'GLOBAL',
      name: name.trim(),
      description: (description || '').trim(),
      allowedScreens: allowedScreens.filter((s) => ALL_SCREEN_KEYS.includes(s)),
      isActive: true,
    });
    await group.save();

    res.status(201).json({ success: true, group });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Update User Group screens
export async function updateUserGroup(req, res, next) {
  try {
    const { groupId } = req.params;
    const { name, description, allowedScreens, isActive } = req.body;

    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (description !== undefined) updates.description = description.trim();
    if (Array.isArray(allowedScreens)) {
      updates.allowedScreens = allowedScreens.filter((s) => ALL_SCREEN_KEYS.includes(s));
    }
    if (typeof isActive === 'boolean') updates.isActive = isActive;

    const group = await UserGroup.findOneAndUpdate({ groupId }, { $set: updates }, { new: true });
    if (!group) {
      return res.status(404).json({ error: 'User group not found.' });
    }
    res.json({ success: true, group });
  } catch (err) {
    next(err);
  }
}

// Super Admin: Delete User Group
export async function deleteUserGroup(req, res, next) {
  try {
    const { groupId } = req.params;
    const deleted = await UserGroup.findOneAndDelete({ groupId });
    if (!deleted) {
      return res.status(404).json({ error: 'User group not found.' });
    }
    res.json({ success: true, message: 'User group deleted.' });
  } catch (err) {
    next(err);
  }
}
