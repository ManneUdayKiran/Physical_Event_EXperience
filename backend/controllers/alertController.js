const Alert = require('../models/Alert');

/**
 * GET /api/alerts
 * Returns recent alerts, optionally filtered by acknowledged status.
 * Query params:
 *  - acknowledged: true/false
 *  - limit: number (default 50)
 *  - severity: 'info' | 'warning' | 'critical'
 */
async function getAlerts(req, res) {
  try {
    const { acknowledged, limit = 50, severity } = req.query;
    const filter = {};

    if (acknowledged !== undefined) {
      filter.acknowledged = acknowledged === 'true';
    }
    if (severity) {
      filter.severity = severity;
    }

    const alerts = await Alert.find(filter)
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .lean();

    res.json({ success: true, data: alerts, count: alerts.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * PATCH /api/alerts/:id/acknowledge
 * Mark an alert as acknowledged.
 */
async function acknowledgeAlert(req, res) {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { acknowledged: true },
      { new: true }
    );
    if (!alert) {
      return res.status(404).json({ success: false, error: 'Alert not found' });
    }
    res.json({ success: true, data: alert });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/alerts/manual
 * Admin creates a manual alert for any zone.
 * Body: { zoneId, zoneName, message, severity }
 */
async function createManualAlert(req, res) {
  try {
    const { zoneId, zoneName, message, severity = 'warning' } = req.body;
    if (!zoneId || !message) {
      return res.status(400).json({ success: false, error: 'zoneId and message are required' });
    }

    const alert = await Alert.create({
      zoneId,
      zoneName: zoneName || zoneId,
      severity,
      type: 'manual',
      message,
    });

    // Broadcast to all connected clients via global io
    const io = req.app.get('io');
    if (io) io.emit('alert', alert);

    res.status(201).json({ success: true, data: alert });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * DELETE /api/alerts/clear
 * Clear all acknowledged alerts (housekeeping).
 */
async function clearAcknowledgedAlerts(req, res) {
  try {
    const result = await Alert.deleteMany({ acknowledged: true });
    res.json({ success: true, deleted: result.deletedCount });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getAlerts, acknowledgeAlert, createManualAlert, clearAcknowledgedAlerts };
