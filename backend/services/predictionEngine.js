/**
 * predictionEngine.js
 * ─────────────────────────────────────────────────────────────
 * Analyzes the density history of each zone to predict future congestion.
 *
 * Algorithm:
 *  1. Weighted Moving Average (WMA) — recent readings have higher weight.
 *  2. Linear trend slope — measures whether density is rising or falling.
 *  3. Projects current trajectory 5 minutes into the future.
 *  4. Emits alerts if predicted density will breach 80% threshold.
 * ─────────────────────────────────────────────────────────────
 */

const Alert = require('../models/Alert');

// Threshold above which we flag a zone as critically crowded
const CRITICAL_THRESHOLD = 80;
const WARNING_THRESHOLD = 65;

// How many minutes ahead we predict
const PREDICT_MINUTES_AHEAD = 5;

// Ticks per minute (tick every 2.5s → 24 ticks/min)
const TICKS_PER_MINUTE = 24;

/**
 * calculateWeightedMovingAverage
 * Gives exponentially higher weight to recent readings.
 * @param {number[]} history - array of density percentages (oldest first)
 * @returns {number} - weighted average
 */
function calculateWMA(history) {
  if (!history || history.length === 0) return 0;
  const n = history.length;
  let weightedSum = 0;
  let weightTotal = 0;
  history.forEach((val, i) => {
    const weight = i + 1; // linear weights: oldest=1, newest=n
    weightedSum += val * weight;
    weightTotal += weight;
  });
  return weightedSum / weightTotal;
}

/**
 * calculateTrendSlope
 * Uses simple linear regression to find the trend direction.
 * @param {number[]} history
 * @returns {number} - slope (positive = rising, negative = falling)
 */
function calculateTrendSlope(history) {
  if (!history || history.length < 2) return 0;
  const n = history.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  history.forEach((y, x) => {
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumX2 += x * x;
  });
  const denominator = n * sumX2 - sumX * sumX;
  if (denominator === 0) return 0;
  return (n * sumXY - sumX * sumY) / denominator;
}

/**
 * predictDensity
 * Projects where a zone's density will be in `minutesAhead` minutes.
 * @param {number[]} history - last N density readings
 * @param {number} minutesAhead
 * @returns {{ predicted: number, slope: string, confidence: string }}
 */
function predictDensity(history, minutesAhead = PREDICT_MINUTES_AHEAD) {
  if (!history || history.length < 3) {
    return { predicted: history?.at(-1) ?? 0, slope: 'stable', confidence: 'low' };
  }

  const wma = calculateWMA(history);
  const slope = calculateTrendSlope(history);

  // Project: wma + slope * (ticks for minutesAhead minutes)
  const ticksAhead = minutesAhead * TICKS_PER_MINUTE;
  let predicted = wma + slope * ticksAhead;
  predicted = Math.max(0, Math.min(100, Math.round(predicted)));

  // Classify trend slope
  let slopeLabel;
  if (slope > 1.5)       slopeLabel = 'rapid-rise';
  else if (slope > 0.5)  slopeLabel = 'rising';
  else if (slope > -0.5) slopeLabel = 'stable';
  else if (slope > -1.5) slopeLabel = 'falling';
  else                   slopeLabel = 'rapid-fall';

  // Confidence: higher with more history
  const confidence = history.length >= 15 ? 'high' : history.length >= 8 ? 'medium' : 'low';

  return { predicted, slope: slopeLabel, slopeValue: slope, confidence };
}

/**
 * analyzeAndAlert
 * Main entry point: given the current zone data array, analyze each zone
 * and return any new alerts that should be broadcast.
 *
 * @param {Array} zones - array of { zoneId, name, densityPercent, densityHistory }
 * @returns {Promise<Alert[]>} - newly created alert documents
 */
async function analyzeAndAlert(zones) {
  const newAlerts = [];

  for (const zone of zones) {
    const { zoneId, name, densityPercent, densityHistory = [] } = zone;

    // ── 1. Threshold Alert ──────────────────────────────────
    if (densityPercent >= CRITICAL_THRESHOLD) {
      const existing = await Alert.findOne({
        zoneId,
        type: 'threshold',
        acknowledged: false,
        createdAt: { $gte: new Date(Date.now() - 5 * 60 * 1000) }, // dedup: once per 5 min
      });

      if (!existing) {
        const alert = await Alert.create({
          zoneId,
          zoneName: name,
          severity: 'critical',
          type: 'threshold',
          message: `🚨 ${name} is critically overcrowded at ${densityPercent}% capacity! Immediate action required.`,
          densityAtAlert: densityPercent,
        });
        newAlerts.push(alert);
      }
    }

    // ── 2. Prediction Alert ─────────────────────────────────
    if (densityHistory.length >= 5) {
      const { predicted, slope, confidence } = predictDensity(densityHistory);

      // Only alert if currently not critical but predicted to become critical
      if (
        densityPercent < CRITICAL_THRESHOLD &&
        predicted >= CRITICAL_THRESHOLD &&
        (slope === 'rising' || slope === 'rapid-rise') &&
        confidence !== 'low'
      ) {
        const existing = await Alert.findOne({
          zoneId,
          type: 'prediction',
          acknowledged: false,
          createdAt: { $gte: new Date(Date.now() - 8 * 60 * 1000) }, // dedup: once per 8 min
        });

        if (!existing) {
          const alert = await Alert.create({
            zoneId,
            zoneName: name,
            severity: 'warning',
            type: 'prediction',
            message: `⚠️ ${name} is trending ${slope}. Predicted to reach ${predicted}% in ${PREDICT_MINUTES_AHEAD} minutes.`,
            densityAtAlert: densityPercent,
            predictedDensity: predicted,
            predictedInMinutes: PREDICT_MINUTES_AHEAD,
          });
          newAlerts.push(alert);
        }
      }
    }
  }

  return newAlerts;
}

/**
 * getPredictions
 * Returns prediction data for all zones (for the dashboard prediction panel)
 * @param {Array} zones
 * @returns {Array} - { zoneId, name, current, predicted, slope, confidence }
 */
function getPredictions(zones) {
  return zones.map(zone => {
    const prediction = predictDensity(zone.densityHistory || []);
    return {
      zoneId: zone.zoneId,
      name: zone.name,
      current: zone.densityPercent,
      ...prediction,
    };
  });
}

module.exports = { analyzeAndAlert, getPredictions, predictDensity };
