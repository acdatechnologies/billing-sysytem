import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Business } from '../models/Business.js';
import { User } from '../models/User.js';
import { UserGroup, ALL_SCREEN_KEYS } from '../models/UserGroup.js';
import { isSuperAdminBusiness } from '../middleware/subscription.js';

const JWT_SECRET = process.env.JWT_SECRET || 'vnd_tech_jwt_secret_production_key_2026';

export async function register(req, res, next) {
  try {
    const { name, email, password, phone, gstin, address } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({ error: 'Name, email, password and phone are required.' });
    }

    const existing = await Business.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'Business account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const businessId = `biz_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const business = new Business({
      businessId,
      name,
      email: email.toLowerCase(),
      passwordHash,
      phone,
      gstin: gstin || '',
      address: address || '',
    });

    await business.save();

    const token = jwt.sign(
      {
        businessId,
        email: business.email,
        allowedScreens: ALL_SCREEN_KEYS,
      },
      JWT_SECRET,
      { expiresIn: '90d' }
    );

    res.status(201).json({
      message: 'Business account created successfully with 14-day free trial.',
      token,
      allowedScreens: ALL_SCREEN_KEYS,
      isSuperAdmin: isSuperAdminBusiness(business),
      business: {
        businessId: business.businessId,
        name: business.name,
        email: business.email,
        phone: business.phone,
        gstin: business.gstin,
        plan: business.plan,
        planStatus: business.planStatus,
        subscriptionEndsAt: business.subscriptionEndsAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const business = await Business.findOne({ email: normalizedEmail });

    if (business) {
      const isMatch = await bcrypt.compare(password, business.passwordHash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      let companyAllowedScreens = ALL_SCREEN_KEYS;
      if (!isSuperAdminBusiness(business) && business.userGroupId) {
        const grp = await UserGroup.findOne({ groupId: business.userGroupId });
        if (grp && grp.isActive && grp.allowedScreens?.length) {
          companyAllowedScreens = grp.allowedScreens;
        }
      }

      const token = jwt.sign(
        {
          businessId: business.businessId,
          email: business.email,
          allowedScreens: companyAllowedScreens,
        },
        JWT_SECRET,
        { expiresIn: '90d' }
      );

      return res.json({
        message: 'Authentication successful.',
        token,
        allowedScreens: companyAllowedScreens,
        isSuperAdmin: isSuperAdminBusiness(business),
        business: {
          businessId: business.businessId,
          schemaName: business.schemaName || '',
          name: business.name,
          email: business.email,
          phone: business.phone,
          panNumber: business.panNumber || '',
          gstin: business.gstin,
          userGroupId: business.userGroupId || '',
          plan: business.plan,
          planStatus: business.planStatus,
          subscriptionEndsAt: business.subscriptionEndsAt,
        },
      });
    }

    // Fallback: Check Company Staff User login
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This user account is disabled. Contact your admin.' });
    }

    const isUserMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isUserMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const parentBusiness = await Business.findOne({ businessId: user.businessId });
    if (!parentBusiness) {
      return res.status(404).json({ error: 'Parent company account not found.' });
    }

    let allowedScreens = ['dashboard', 'billing', 'history'];
    let userGroupName = 'Staff';
    if (user.userGroupId) {
      const grp = await UserGroup.findOne({ groupId: user.userGroupId });
      if (grp && grp.isActive) {
        allowedScreens = grp.allowedScreens?.length ? grp.allowedScreens : allowedScreens;
        userGroupName = grp.name;
      }
    }

    const token = jwt.sign(
      {
        businessId: parentBusiness.businessId,
        email: user.email,
        userId: user.userId,
        userGroupId: user.userGroupId,
        allowedScreens,
      },
      JWT_SECRET,
      { expiresIn: '90d' }
    );

    res.json({
      message: 'Authentication successful.',
      token,
      allowedScreens,
      isSuperAdmin: false,
      user: {
        userId: user.userId,
        name: user.name,
        email: user.email,
        userGroupId: user.userGroupId,
        userGroupName,
      },
      business: {
        businessId: parentBusiness.businessId,
        name: parentBusiness.name,
        email: parentBusiness.email,
        phone: parentBusiness.phone,
        gstin: parentBusiness.gstin,
        plan: parentBusiness.plan,
        planStatus: parentBusiness.planStatus,
        subscriptionEndsAt: parentBusiness.subscriptionEndsAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    const business = await Business.findOne({ businessId: req.businessId }).select('-passwordHash');
    if (!business) {
      return res.status(404).json({ error: 'Business account not found.' });
    }

    let user = null;
    let allowedScreens = ALL_SCREEN_KEYS;
    if (req.userId) {
      user = await User.findOne({ userId: req.userId }).select('-passwordHash');
      if (user?.userGroupId) {
        const grp = await UserGroup.findOne({ groupId: user.userGroupId });
        if (grp && grp.isActive && grp.allowedScreens?.length) {
          allowedScreens = grp.allowedScreens;
        }
      } else if (req.allowedScreens) {
        allowedScreens = req.allowedScreens;
      }
    } else if (!isSuperAdminBusiness(business) && business.userGroupId) {
      const grp = await UserGroup.findOne({ groupId: business.userGroupId });
      if (grp && grp.isActive && grp.allowedScreens?.length) {
        allowedScreens = grp.allowedScreens;
      }
    }

    res.json({
      success: true,
      business,
      user,
      allowedScreens,
      isSuperAdmin: !req.userId && isSuperAdminBusiness(business),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { name, phone, gstin, address, state, stateCode, website } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (gstin !== undefined) updates.gstin = gstin;
    if (address !== undefined) updates.address = address;
    if (state !== undefined) updates.state = state;
    if (stateCode !== undefined) updates.stateCode = stateCode;
    if (website !== undefined) updates.website = website;

    const business = await Business.findOneAndUpdate(
      { businessId: req.businessId },
      { $set: updates },
      { new: true }
    ).select('-passwordHash');

    if (!business) {
      return res.status(404).json({ error: 'Business account not found.' });
    }
    res.json({ success: true, business });
  } catch (err) {
    next(err);
  }
}
