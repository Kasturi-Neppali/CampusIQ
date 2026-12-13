import jwt from 'jsonwebtoken';
import { User, Department } from '../models/index.js';
import { HttpError } from './error.js';

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

export async function protect(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Not authenticated');
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.id).populate('department', 'name code');
    if (!user || !user.isActive) throw new HttpError(401, 'Account not found or disabled');
    req.user = user;
    next();
  } catch (err) {
    next(err instanceof HttpError ? err : new HttpError(401, 'Invalid or expired session'));
  }
}

export const allow = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) return next(new HttpError(403, 'You do not have access to this action'));
  next();
};

/** The department this faculty member heads, or null. */
export const hodDepartment = (user) => (user?.role === 'faculty' ? Department.findOne({ hod: user._id }) : null);

/**
 * Admins, or faculty who are a department's HOD. Sets req.hodDept (null for admins).
 * `what` names the action in the 403 message.
 */
export const adminOrHod = (what = 'do this') => async (req, _res, next) => {
  try {
    req.hodDept = null;
    if (req.user.role === 'admin') return next();
    if (req.user.role === 'faculty') {
      req.hodDept = await hodDepartment(req.user);
      if (req.hodDept) return next();
    }
    next(new HttpError(403, `Only the admin or a department HOD can ${what}`));
  } catch (e) { next(e); }
};
