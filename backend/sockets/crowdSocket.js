/**
 * crowdSocket.js
 * ─────────────────────────────────────────────────────────────
 * Manages all Socket.IO events for real-time crowd data streaming.
 *
 * Events emitted to clients:
 *  - "crowdUpdate"   : zone density data (every 2.5 seconds)
 *  - "alert"         : new alert notification
 *  - "predictions"   : 5-minute forecasts for all zones
 *  - "phaseChange"   : when simulation phase changes (e.g., halftime starts)
 *
 * Events received from clients:
 *  - "requestRoute"  : client wants a route { from, to }
 *  - "acknowledgeAlert": admin acknowledges an alert
 * ─────────────────────────────────────────────────────────────
 */

const { tick_update, seedZones } = require('../services/simulationEngine');
const { analyzeAndAlert, getPredictions } = require('../services/predictionEngine');
const { findRoute } = require('../services/routingEngine');
const Alert = require('../models/Alert');

// Global references
let io = null;
let simulationInterval = null;
let lastPhase = null;

/**
 * initSocket
 * Wire up Socket.IO and start the simulation loop.
 * @param {Server} ioInstance - Socket.IO server instance
 */
async function initSocket(ioInstance) {
  io = ioInstance;

  // Seed zones on first run
  await seedZones();
  console.log('🔌 Socket.IO initialized. Starting simulation...');

  // ── Connection handler ──────────────────────────────────
  io.on('connection', (socket) => {
    console.log(`✅ Client connected: ${socket.id}`);

    // Send all recent alerts on connection
    Alert.find({ acknowledged: false })
      .sort({ createdAt: -1 })
      .limit(20)
      .then(alerts => {
        socket.emit('existingAlerts', alerts);
      });

    // ── Route request ─────────────────────────────────────
    socket.on('requestRoute', ({ from, to }) => {
      console.log(`🗺️  Route request: ${from} → ${to}`);
      const result = findRoute(from, to);
      socket.emit('routeResult', result);
    });

    // ── Alert acknowledgement ─────────────────────────────
    socket.on('acknowledgeAlert', async ({ alertId }) => {
      try {
        await Alert.findByIdAndUpdate(alertId, { acknowledged: true });
        io.emit('alertAcknowledged', { alertId });
        console.log(`✓ Alert ${alertId} acknowledged`);
      } catch (err) {
        console.error('Error acknowledging alert:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`❌ Client disconnected: ${socket.id}`);
    });
  });

  // ── Simulation loop ─────────────────────────────────────
  // Tick every 2500ms (2.5 seconds)
  simulationInterval = setInterval(async () => {
    try {
      // 1. Get updated zone data from simulation engine
      const zones = await tick_update();

      // 2. Broadcast crowd update to ALL connected clients
      io.emit('crowdUpdate', {
        zones,
        timestamp: new Date().toISOString(),
        totalCount: zones.reduce((s, z) => s + z.currentCount, 0),
        totalCapacity: zones.reduce((s, z) => s + z.maxCapacity, 0),
      });

      // 3. Run prediction analysis (every 5 ticks to reduce DB load)
      const tickCount = Math.floor(Date.now() / 2500);
      if (tickCount % 5 === 0) {
        const predictions = getPredictions(zones);
        io.emit('predictions', predictions);
      }

      // 4. Check for new alerts
      const newAlerts = await analyzeAndAlert(zones);
      newAlerts.forEach(alert => {
        console.log(`🚨 Alert emitted: ${alert.message}`);
        io.emit('alert', alert);
      });

      // 5. Detect phase changes and notify
      const currentPhase = zones[0]?.simulationPhase;
      if (currentPhase && currentPhase !== lastPhase) {
        lastPhase = currentPhase;
        console.log(`🎯 Phase changed → ${currentPhase}`);
        io.emit('phaseChange', { phase: currentPhase });
      }

    } catch (err) {
      console.error('❌ Simulation tick error:', err.message);
    }
  }, 2500);

  console.log('⏱️  Simulation loop started (2.5s ticks)');
}

/**
 * stopSocket
 * Gracefully stop the simulation loop (for clean shutdown).
 */
function stopSocket() {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    console.log('⏹️  Simulation loop stopped.');
  }
}

module.exports = { initSocket, stopSocket };
