import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../database/db.js';
import { generateToken } from '../config/jwt.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

/**
 * POST /api/auth/register
 * Register a new user with a College ID (and optional campus email)
 */
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      collegeId,
      college_id,
      password,
      role = 'student',
      phone,
      badgeNumber,
      department,
      zone = 'Central Campus'
    } = req.body;

    const rawCollegeId = String(collegeId || college_id || badgeNumber || '').trim();
    const rawEmail = String(email || '').trim().toLowerCase();

    if (!name || !name.trim() || !password || (!rawCollegeId && !rawEmail)) {
      return res.status(400).json({ error: 'Name, College ID (or Email), and password are required' });
    }

    const allowedRoles = ['student', 'faculty', 'security', 'admin'];
    const assignedRole = allowedRoles.includes(role) ? role : 'student';

    if (rawCollegeId) {
      const existingByCollegeId = await db.get(
        'SELECT id FROM users WHERE LOWER(college_id) = LOWER(?) AND role = ?',
        [rawCollegeId, assignedRole]
      );
      if (existingByCollegeId) {
        return res.status(409).json({
          error: `College ID '${rawCollegeId}' is already registered as ${assignedRole}.`
        });
      }
    }

    let cleanEmail = rawEmail;
    if (cleanEmail) {
      const existingByEmail = await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [cleanEmail]);
      if (existingByEmail) {
        return res.status(409).json({ error: 'An account with this email address already exists' });
      }
    } else {
      const slug = rawCollegeId.toLowerCase().replace(/[^a-z0-9._-]/g, '_') || 'user';
      cleanEmail = `${slug}.${assignedRole}@college.local`;
      const existingAutoEmail = await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [cleanEmail]);
      if (existingAutoEmail) {
        cleanEmail = `${slug}.${assignedRole}.${Date.now()}@college.local`;
      }
    }

    const effectiveCollegeId = rawCollegeId || cleanEmail;
    const effectiveBadge = String(badgeNumber || rawCollegeId || '').trim();

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await db.run(
      `INSERT INTO users (name, email, college_id, password, role, phone, badge_number, department, zone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        cleanEmail,
        effectiveCollegeId,
        passwordHash,
        assignedRole,
        phone || '',
        effectiveBadge,
        department || '',
        zone
      ]
    );

    const newUser = await db.get(
      'SELECT id, name, email, college_id, role, phone, badge_number, department, zone, created_at FROM users WHERE id = ?',
      [result.lastInsertRowid]
    );
    const token = generateToken(newUser);

    // Audit log
    await db.run(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        newUser.id,
        newUser.name,
        newUser.role,
        'USER_REGISTERED',
        String(newUser.id),
        `New account registered as ${newUser.role} (College ID: ${newUser.college_id})`
      ]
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
 * Authenticate using College ID, Badge Number, or Campus Email
 */
router.post('/login', async (req, res) => {
  try {
    const { identifier, collegeId, college_id, email, password, role } = req.body;
    const rawIdentifier = String(identifier || collegeId || college_id || email || '').trim();

    if (!rawIdentifier || !password) {
      return res.status(400).json({ error: 'College ID (or email) and password are required' });
    }

    const matchedUsers = await db.all(
      `SELECT * FROM users
       WHERE LOWER(college_id) = LOWER(?)
          OR LOWER(badge_number) = LOWER(?)
          OR LOWER(email) = LOWER(?)`,
      [rawIdentifier, rawIdentifier, rawIdentifier]
    );

    if (!matchedUsers || matchedUsers.length === 0) {
      return res.status(401).json({ error: 'Invalid College ID / email or password' });
    }

    const requestedRole = role && role !== 'auto' && role !== 'all' ? String(role).toLowerCase().trim() : null;
    let candidates = matchedUsers;

    if (requestedRole) {
      candidates = matchedUsers.filter(u => u.role === requestedRole);
      if (candidates.length === 0) {
        const registeredRoles = [...new Set(matchedUsers.map(u => u.role))].join(', ');
        return res.status(403).json({
          error: `College ID '${rawIdentifier}' is registered under [${registeredRoles}], not '${requestedRole}'. Switch role or register this ID for '${requestedRole}'.`
        });
      }
    }

    let user = null;
    for (const candidate of candidates) {
      const isMatch = await bcrypt.compare(password, candidate.password);
      if (isMatch) {
        user = candidate;
        break;
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid College ID / email or password' });
    }

    const userProfile = {
      id: user.id,
      name: user.name,
      email: user.email,
      college_id: user.college_id || user.badge_number || '',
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
router.patch('/me/zone', authenticate, async (req, res) => {
  const { zone, fcmToken } = req.body;
  if (zone) {
    await db.run('UPDATE users SET zone = ? WHERE id = ?', [zone, req.user.id]);
  }
  if (fcmToken) {
    await db.run('UPDATE users SET fcm_token = ? WHERE id = ?', [fcmToken, req.user.id]);
  }
  const updatedUser = await db.get('SELECT id, name, email, college_id, role, phone, badge_number, department, zone FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: updatedUser });
});

export default router;
