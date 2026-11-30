import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../database/db.js';
import { generateToken } from '../config/jwt.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 */
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'student', phone, badgeNumber, department, zone = 'Central Campus' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = db.get('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email address already exists' });
    }

    const allowedRoles = ['student', 'faculty', 'security', 'admin'];
    const assignedRole = allowedRoles.includes(role) ? role : 'student';

    const passwordHash = await bcrypt.hash(password, 10);
    const result = db.run(
      `INSERT INTO users (name, email, password, role, phone, badge_number, department, zone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [name.trim(), cleanEmail, passwordHash, assignedRole, phone || '', badgeNumber || '', department || '', zone]
    );

    const newUser = db.get('SELECT id, name, email, role, phone, badge_number, department, zone, created_at FROM users WHERE id = ?', [result.lastInsertRowid]);
    const token = generateToken(newUser);

    // Audit log
    db.run(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [newUser.id, newUser.name, newUser.role, 'USER_REGISTERED', String(newUser.id), `New account registered as ${newUser.role}`]
    );

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: newUser
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Internal server error during registration' });
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = db.get('SELECT * FROM users WHERE email = ?', [cleanEmail]);

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      badge_number: user.badge_number,
      department: user.department,
      zone: user.zone,
      created_at: user.created_at
    };

    const token = generateToken(userProfile);

    res.json({
      message: 'Login successful',
      token,
      user: userProfile
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error during login' });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

/**
 * PATCH /api/auth/me/zone
 */
router.patch('/me/zone', authenticate, (req, res) => {
  const { zone, fcmToken } = req.body;
  if (zone) {
    db.run('UPDATE users SET zone = ? WHERE id = ?', [zone, req.user.id]);
  }
  if (fcmToken) {
    db.run('UPDATE users SET fcm_token = ? WHERE id = ?', [fcmToken, req.user.id]);
  }
  const updatedUser = db.get('SELECT id, name, email, role, phone, badge_number, department, zone FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: updatedUser });
});

export default router;
