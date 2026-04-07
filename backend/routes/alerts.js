const express = require('express');
const router = express.Router();
const { getAlerts, acknowledgeAlert, createManualAlert, clearAcknowledgedAlerts } = require('../controllers/alertController');

// GET /api/alerts - list alerts
router.get('/', getAlerts);

// POST /api/alerts/manual - admin creates alert
router.post('/manual', createManualAlert);

// DELETE /api/alerts/clear - housekeeping
router.delete('/clear', clearAcknowledgedAlerts);

// PATCH /api/alerts/:id/acknowledge
router.patch('/:id/acknowledge', acknowledgeAlert);

module.exports = router;
