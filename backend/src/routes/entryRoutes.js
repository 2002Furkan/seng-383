const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const requireRole = require('../middleware/requireRole');
const requireChildAccess = require('../middleware/requireChildAccess');
const entryService = require('../services/entryService');

const router = express.Router();

router.use(authMiddleware);

// Parents and linked specialists can read. requireChildAccess rejects unrelated users.
router.get(
  '/:childId/entries',
  requireRole('parent', 'specialist'),
  requireChildAccess,
  (req, res) => res.status(200).json({ entries: entryService.listEntries(req.child.id) })
);

// Only a linked specialist can create an entry.
router.post(
  '/:childId/entries',
  requireRole('specialist'),
  requireChildAccess,
  (req, res) => {
    try {
      const entry = entryService.createEntry(req.child.id, req.user.id, req.body);
      return res.status(201).json({ entry });
    } catch (error) {
      if (error instanceof entryService.EntryError) {
        return res.status(error.status).json({ error: error.message });
      }
      throw error;
    }
  }
);

// Only a linked specialist can edit. The service sets edited=1 on every update.
router.put(
  '/:childId/entries/:entryId',
  requireRole('specialist'),
  requireChildAccess,
  (req, res) => {
    const entryId = Number(req.params.entryId);
    if (!Number.isSafeInteger(entryId) || entryId < 1) {
      return res.status(404).json({ error: 'Gözlem notu bulunamadı' });
    }

    try {
      const entry = entryService.updateEntry(req.child.id, entryId, req.body);
      if (!entry) return res.status(404).json({ error: 'Gözlem notu bulunamadı' });
      return res.status(200).json({ entry });
    } catch (error) {
      if (error instanceof entryService.EntryError) {
        return res.status(error.status).json({ error: error.message });
      }
      throw error;
    }
  }
);

module.exports = router;
