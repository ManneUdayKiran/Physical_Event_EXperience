const express = require('express');
const router = express.Router();
const { getZones, getZoneById, getRoute, getPredictionsForAllZones } = require('../controllers/zoneController');

// GET /api/zones - all zones
router.get('/', getZones);

// GET /api/zones/predictions - density forecasts
router.get('/predictions', getPredictionsForAllZones);

// GET /api/zones/:zoneId - single zone
router.get('/:zoneId', getZoneById);

// POST /api/zones/route - smart routing
router.post('/route', getRoute);

module.exports = router;
