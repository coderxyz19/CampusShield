import { Router } from 'express';
import { db } from '../database/db.js';

const router = Router();

/**
 * GET /api/campus/contacts
 * Retrieve all campus emergency contacts
 */
router.get('/contacts', (req, res) => {
  const contacts = db.all('SELECT * FROM campus_contacts ORDER BY id ASC');
  res.json({ contacts });
});

/**
 * GET /api/campus/guidelines
 * Retrieve campus safety guidelines and SOPs
 */
router.get('/guidelines', (req, res) => {
  const guidelinesRaw = db.all('SELECT * FROM campus_guidelines ORDER BY id ASC');
  const guidelines = guidelinesRaw.map(g => ({
    ...g,
    instructions: JSON.parse(g.instructions || '[]'),
    dos: JSON.parse(g.dos || '[]'),
    donts: JSON.parse(g.donts || '[]')
  }));

  res.json({ guidelines });
});

export default router;
