/**
 * simulationEngine.js
 * ─────────────────────────────────────────────────────────────
 * Generates realistic, dynamic crowd density data for 8 stadium zones.
 *
 * Strategy:
 *  1. Each zone has a "base level" that drifts slowly over time.
 *  2. Random Gaussian noise is added each tick.
 *  3. "Event phases" simulate match start rush, halftime, and final whistle.
 *  4. Occasionally a random "spike" event hits one zone (crowd surge).
 *  5. Neighboring zones react slightly to each other (spill-over effect).
 * ─────────────────────────────────────────────────────────────
 */

const Zone = require('../models/Zone');

// ── Zone seed data ──────────────────────────────────────────
// Stadium layout:  8 zones + 2 entrance / 2 exit nodes
const ZONE_SEEDS = [
  {
    zoneId: 'entrance-north',
    name: 'North Entrance',
    maxCapacity: 500,
    type: 'entrance',
    position: { x: 200, y: 20, width: 160, height: 60 },
    neighbors: ['stand-north', 'concourse-nw', 'concourse-ne'],
  },
  {
    zoneId: 'entrance-south',
    name: 'South Entrance',
    maxCapacity: 500,
    type: 'entrance',
    position: { x: 200, y: 420, width: 160, height: 60 },
    neighbors: ['stand-south', 'concourse-sw', 'concourse-se'],
  },
  {
    zoneId: 'stand-north',
    name: 'North Stand',
    maxCapacity: 3000,
    type: 'stand',
    position: { x: 150, y: 90, width: 260, height: 80 },
    neighbors: ['entrance-north', 'concourse-nw', 'concourse-ne'],
  },
  {
    zoneId: 'stand-south',
    name: 'South Stand',
    maxCapacity: 3000,
    type: 'stand',
    position: { x: 150, y: 340, width: 260, height: 80 },
    neighbors: ['entrance-south', 'concourse-sw', 'concourse-se'],
  },
  {
    zoneId: 'concourse-nw',
    name: 'NW Concourse',
    maxCapacity: 800,
    type: 'concourse',
    position: { x: 40, y: 100, width: 100, height: 120 },
    neighbors: ['stand-north', 'concourse-sw', 'facility-west'],
  },
  {
    zoneId: 'concourse-ne',
    name: 'NE Concourse',
    maxCapacity: 800,
    type: 'concourse',
    position: { x: 420, y: 100, width: 100, height: 120 },
    neighbors: ['stand-north', 'concourse-se', 'facility-east'],
  },
  {
    zoneId: 'concourse-sw',
    name: 'SW Concourse',
    maxCapacity: 800,
    type: 'concourse',
    position: { x: 40, y: 280, width: 100, height: 120 },
    neighbors: ['stand-south', 'concourse-nw', 'facility-west'],
  },
  {
    zoneId: 'concourse-se',
    name: 'SE Concourse',
    maxCapacity: 800,
    type: 'concourse',
    position: { x: 420, y: 280, width: 100, height: 120 },
    neighbors: ['stand-south', 'concourse-ne', 'facility-east'],
  },
  {
    zoneId: 'facility-west',
    name: 'West Facilities',
    maxCapacity: 400,
    type: 'facility',
    position: { x: 20, y: 210, width: 60, height: 80 },
    neighbors: ['concourse-nw', 'concourse-sw'],
  },
  {
    zoneId: 'facility-east',
    name: 'East Facilities',
    maxCapacity: 400,
    type: 'facility',
    position: { x: 480, y: 210, width: 60, height: 80 },
    neighbors: ['concourse-ne', 'concourse-se'],
  },
];

// ── In-memory state ─────────────────────────────────────────
// Maps zoneId → live density value (0-100)
const liveState = {};

// Tracks simulation tick count for phase calculation
let tick = 0;

// Tracks the current spike zone (if any)
let spikeZone = null;
let spikeTicksRemaining = 0;

// ── Helper: Gaussian noise ──────────────────────────────────
function gaussianNoise(mean = 0, std = 1) {
  // Box-Muller transform
  const u1 = Math.random();
  const u2 = Math.random();
  return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ── Helper: clamp value to [min, max] ──────────────────────
function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

// ── Event phase multiplier ──────────────────────────────────
// Simulates a 90-minute match cycle (each tick ~ 2.5 seconds → ~36 ticks/min)
function getPhaseMultiplier() {
  // "Minute" in simulation time
  const simMinute = (tick / 24) % 90; // loop every 90 sim-minutes

  if (simMinute < 10) {
    // Pre-match: entrances fill up, stands fill slowly
    return { entrance: 0.9, stand: 0.5, concourse: 0.6, facility: 0.3, exit: 0.1 };
  } else if (simMinute < 45) {
    // First half: stands full, concourses moderate
    return { entrance: 0.2, stand: 0.85, concourse: 0.4, facility: 0.5, exit: 0.1 };
  } else if (simMinute < 55) {
    // Halftime: concourses and facilities spike
    return { entrance: 0.3, stand: 0.4, concourse: 0.9, facility: 0.95, exit: 0.2 };
  } else if (simMinute < 90) {
    // Second half: back to stands
    return { entrance: 0.1, stand: 0.88, concourse: 0.35, facility: 0.4, exit: 0.1 };
  } else {
    // Full time: everyone heads to exits
    return { entrance: 0.1, stand: 0.2, concourse: 0.7, facility: 0.3, exit: 0.95 };
  }
}

// ── Seed database with zones if empty ──────────────────────
async function seedZones() {
  try {
    const count = await Zone.countDocuments();
    if (count === 0) {
      console.log('🌱 Seeding stadium zones...');
      await Zone.insertMany(ZONE_SEEDS.map(z => ({
        ...z,
        currentCount: 0,
        densityPercent: 0,
        densityHistory: [],
        status: 'normal',
      })));
      console.log(`✅ ${ZONE_SEEDS.length} zones seeded.`);
    }

    // Load initial density values
    const zones = await Zone.find();
    zones.forEach(z => {
      liveState[z.zoneId] = z.densityPercent;
    });
  } catch (err) {
    // No MongoDB — initialize from seed defaults
    console.warn('⚠️  DB unavailable — using in-memory defaults:', err.message);
    ZONE_SEEDS.forEach(z => {
      liveState[z.zoneId] = 0;
    });
  }
}

// ── Core update tick ─────────────────────────────────────────
// Called every 2.5 seconds by the socket controller
// Returns array of updated zone objects to broadcast
async function tick_update() {
  tick++;
  const phaseMultipliers = getPhaseMultiplier();

  // Randomly trigger a spike event (5% chance per tick when no spike active)
  if (!spikeZone && Math.random() < 0.05) {
    const spikeTargets = ZONE_SEEDS.filter(z => z.type === 'concourse' || z.type === 'facility');
    const target = spikeTargets[Math.floor(Math.random() * spikeTargets.length)];
    spikeZone = target.zoneId;
    spikeTicksRemaining = Math.floor(Math.random() * 8) + 4; // 4 to 12 ticks
    console.log(`⚡ Spike event started in: ${target.name} (${spikeTicksRemaining} ticks)`);
  }

  if (spikeZone) {
    spikeTicksRemaining--;
    if (spikeTicksRemaining <= 0) {
      console.log(`✅ Spike event ended in: ${spikeZone}`);
      spikeZone = null;
    }
  }

  // Update each zone
  const updates = [];
  for (const seed of ZONE_SEEDS) {
    const currentDensity = liveState[seed.zoneId] || 0;
    const multiplier = phaseMultipliers[seed.type] ?? 0.5;

    // Target density = multiplier * 100 + noise
    const target = multiplier * 100;
    const noise = gaussianNoise(0, 5);

    // Spike adds 30-50% density to the spike zone
    const spikeBonus = (spikeZone === seed.zoneId) ? (30 + Math.random() * 20) : 0;

    // Gradual drift toward target (inertia: 80% old + 20% new)
    const newDensity = clamp(
      currentDensity * 0.80 + (target + noise + spikeBonus) * 0.20
    );

    liveState[seed.zoneId] = newDensity;

    updates.push({
      zoneId: seed.zoneId,
      name: seed.name,
      type: seed.type,
      densityPercent: Math.round(newDensity),
      currentCount: Math.round((newDensity / 100) * seed.maxCapacity),
      maxCapacity: seed.maxCapacity,
      position: seed.position,
      neighbors: seed.neighbors,
      status: newDensity >= 85 ? 'critical' : newDensity >= 65 ? 'warning' : 'normal',
      isSpikeZone: spikeZone === seed.zoneId,
      simulationPhase: getSimulationPhaseLabel(),
    });
  }

  // Persist to MongoDB asynchronously (don't await to keep ticks fast)
  persistUpdates(updates);

  return updates;
}

// ── Persist update to DB ────────────────────────────────────
async function persistUpdates(updates) {
  try {
    for (const u of updates) {
      await Zone.findOneAndUpdate(
        { zoneId: u.zoneId },
        {
          currentCount: u.currentCount,
          densityPercent: u.densityPercent,
          status: u.status,
          updatedAt: new Date(),
          // Keep last 20 readings in history
          $push: {
            densityHistory: {
              $each: [u.densityPercent],
              $slice: -20,
            },
          },
        },
        { upsert: true }
      );
    }
  } catch (err) {
    // Non-fatal — simulation continues even if DB is slow
    console.warn('⚠️  DB persist warning:', err.message);
  }
}

// ── Phase label for UI ───────────────────────────────────────
function getSimulationPhaseLabel() {
  const simMinute = (tick / 24) % 90;
  if (simMinute < 10) return 'Pre-Match';
  if (simMinute < 45) return '1st Half';
  if (simMinute < 55) return 'Half Time';
  if (simMinute < 90) return '2nd Half';
  return 'Full Time';
}

// ── Public API ──────────────────────────────────────────────
function getLiveState() {
  return liveState;
}

function getZoneSeeds() {
  return ZONE_SEEDS;
}

module.exports = { seedZones, tick_update, getLiveState, getZoneSeeds };
