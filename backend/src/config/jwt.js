import jwt from 'jsonwebtoken';

export const JWT_SECRET = process.env.JWT_SECRET || 'campus-shield-emergency-ultra-secure-key-2026';
export const JWT_EXPIRES_IN = '7d';

export function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      college_id: user.college_id,
      name: user.name,
      role: user.role,
      zone: user.zone,
      department: user.department,
      badge_number: user.badge_number
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}
