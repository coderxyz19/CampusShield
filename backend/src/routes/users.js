import { Router } from 'express';
import { db } from '../database/db.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/users
 * List all campus users (Admin only)
 */
router.get('/', authenticate, requireRole(['admin']), async (req, res) => {
  const { role, zone } = req.query;
  let sql = 'SELECT id, name, email, college_id, role, phone, badge_number, department, zone, created_at FROM users WHERE 1=1';
  const params = [];

  if (role) {
    sql += ' AND role = ?';
    params.push(role);
  }
  if (zone) {
    sql += ' AND zone = ?';
    params.push(zone);
  }

  sql += ' ORDER BY created_at DESC';
  const users = await db.all(sql, params);
  res.json({ users });
});

/**
 * PATCH /api/users/:id/role
 * Change user role & badge (Admin only)
 */
router.patch('/:id/role', authenticate, requireRole(['admin']), async (req, res) => {
  const { role, badgeNumber, department, zone } = req.body;
  const userId = req.params.id;

  const validRoles = ['student', 'faculty', 'security', 'admin'];
  if (role && !validRoles.includes(role)) {
    return res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
  }

  const user = await db.get('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  await db.run(
    `UPDATE users
     SET role = COALESCE(?, role),
         badge_number = COALESCE(?, badge_number),
         department = COALESCE(?, department),
         zone = COALESCE(?, zone)
     WHERE id = ?`,
    [role || null, badgeNumber || null, department || null, zone || null, userId]
  );

  const updatedUser = await db.get('SELECT id, name, email, college_id, role, phone, badge_number, department, zone FROM users WHERE id = ?', [userId]);

  // Audit log
  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'USER_ROLE_MODIFIED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, String(userId), `Changed role of ${user.name} (${user.email}) to ${role || user.role}`]
  );

  res.json({ message: 'User updated successfully', user: updatedUser });
});

/**
 * DELETE /api/users/:id
 * Delete user (Admin only)
 */
router.delete('/:id', authenticate, requireRole(['admin']), async (req, res) => {
  const userId = req.params.id;
  if (Number(userId) === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own administrative account' });
  }

  const user = await db.get('SELECT id, name, email FROM users WHERE id = ?', [userId]);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  await db.run('DELETE FROM users WHERE id = ?', [userId]);

  await db.run(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_id, details)
     VALUES (?, ?, ?, 'USER_DELETED', ?, ?)`,
    [req.user.id, req.user.name, req.user.role, String(userId), `Removed user account: ${user.name} (${user.email})`]
  );

  res.json({ message: `User ${user.name} removed successfully` });
});

/**
 * GET /api/users/audit-logs
 * List all system audit logs (Admin only)
 */
router.get('/audit-logs', authenticate, requireRole(['admin']), async (req, res) => {
  const logs = await db.all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 150');
  res.json({ logs });
});

export default router;
