import jwt from 'jsonwebtoken';
import { getJwtSecret } from '../config/jwt.js';

export function authenticateBusiness(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token required.' });
  }

  const token = authHeader.split(' ')[1];
  const secret = getJwtSecret();

  try {
    const decoded = jwt.verify(token, secret);
    req.businessId = decoded.businessId;
    req.businessEmail = decoded.email;
    req.userId = decoded.userId || null;
    req.userGroupId = decoded.userGroupId || null;
    req.allowedScreens = Array.isArray(decoded.allowedScreens) ? decoded.allowedScreens : null;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}
