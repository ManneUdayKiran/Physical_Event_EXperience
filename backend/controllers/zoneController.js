const Zone = require('../models/Zone');
const { findRoute } = require('../services/routingEngine');
const { getPredictions } = require('../services/predictionEngine');
const { getLiveState, getZoneSeeds } = require('../services/simulationEngine');

/**
 * GET /api/zones
 * Returns current data for all stadium zones.
 * Merges live in-memory state with DB records for freshness.
 */
async function getZones(req, res) {
  try {
    const zones = await Zone.find().lean();
    const liveState = getLiveState();

    // Merge live density values into DB records
    const merged = zones.map(z => ({
      ...z,
      densityPercent: liveState[z.zoneId] !== undefined
        ? Math.round(liveState[z.zoneId])
        : z.densityPercent,
    }));

    res.json({ success: true, data: merged, count: merged.length });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/zones/:zoneId
 * Returns data for a specific zone including density history.
 */
async function getZoneById(req, res) {
  try {
    const zone = await Zone.findOne({ zoneId: req.params.zoneId }).lean();
    if (!zone) {
      return res.status(404).json({ success: false, error: 'Zone not found' });
    }
    res.json({ success: true, data: zone });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * POST /api/route
 * Body: { from: string, to: string }
 * Returns the optimal (least-crowded) path between two zones.
 */
async function getRoute(req, res) {
  try {
    const { from, to } = req.body;
    if (!from || !to) {
      return res.status(400).json({ success: false, error: 'from and to zone IDs are required' });
    }
    const result = findRoute(from, to);
    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

/**
 * GET /api/zones/predictions
 * Returns 5-minute crowd predictions for all zones.
 */
async function getPredictionsForAllZones(req, res) {
  try {
    const zones = await Zone.find().lean();
    const predictions = getPredictions(zones);
    res.json({ success: true, data: predictions });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
}

module.exports = { getZones, getZoneById, getRoute, getPredictionsForAllZones };
