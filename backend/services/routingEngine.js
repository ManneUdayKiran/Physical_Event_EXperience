/**
 * routingEngine.js
 * ─────────────────────────────────────────────────────────────
 * Implements Dijkstra's algorithm on the stadium zone graph.
 *
 * Graph representation:
 *  - Nodes: each zone (zoneId)
 *  - Edges: bidirectional connections between neighboring zones
 *  - Edge weight: density of the DESTINATION zone (avoid crowded zones)
 *    plus a small base travel cost to prefer shorter paths when densities
 *    are similar.
 *
 * The routing engine is especially useful during halftime when concourses
 * fill up — it will route attendees through less-congested corridors.
 * ─────────────────────────────────────────────────────────────
 */

const { getZoneSeeds, getLiveState } = require('./simulationEngine');

// Base travel cost between any two adjacent zones (distance equivalent)
// This prevents the algorithm from suggesting absurdly long paths just
// because intermediate zones have low density.
const BASE_TRAVEL_COST = 10;

// Weight multiplier: how much density affects the edge cost
// Higher = algorithm avoids dense zones more aggressively
const DENSITY_WEIGHT = 0.8;

/**
 * buildGraph
 * Constructs the weighted adjacency list from zone seeds + live density data.
 * Called fresh each time a route is requested, so weights always reflect
 * the latest crowd state.
 *
 * @returns {Object} - { zoneId: [{ neighbor, cost }] }
 */
function buildGraph() {
  const seeds = getZoneSeeds();
  const liveState = getLiveState();
  const graph = {};

  seeds.forEach(zone => {
    graph[zone.zoneId] = [];
    zone.neighbors.forEach(neighborId => {
      const neighborDensity = liveState[neighborId] ?? 50; // default 50% if unknown
      // Cost = base + density-weighted penalty for entering the neighbor zone
      const cost = BASE_TRAVEL_COST + neighborDensity * DENSITY_WEIGHT;
      graph[zone.zoneId].push({ neighbor: neighborId, cost });
    });
  });

  return graph;
}

/**
 * dijkstra
 * Classic Dijkstra's shortest path algorithm.
 * Uses a simple priority queue implemented as a sorted array.
 *
 * @param {Object} graph - adjacency list { nodeId: [{neighbor, cost}] }
 * @param {string} source - starting zone ID
 * @param {string} target - destination zone ID
 * @returns {{ path: string[], totalCost: number, found: boolean }}
 */
function dijkstra(graph, source, target) {
  // dist[node] = minimum cost to reach node from source
  const dist = {};
  // prev[node] = which node we came from (for path reconstruction)
  const prev = {};
  // Set of unvisited nodes
  const unvisited = new Set(Object.keys(graph));

  // Initialize all distances to Infinity
  unvisited.forEach(node => {
    dist[node] = Infinity;
    prev[node] = null;
  });
  dist[source] = 0;

  // Simple priority queue: sorted array of { node, cost }
  // For a hackathon scale (10 nodes), this is perfectly performant
  const pq = [{ node: source, cost: 0 }];

  while (pq.length > 0) {
    // Get the node with minimum distance (greedy choice)
    pq.sort((a, b) => a.cost - b.cost);
    const { node: current } = pq.shift();

    // Early exit if we've reached our target
    if (current === target) break;

    // Skip if already processed (stale entry in pq)
    if (!unvisited.has(current)) continue;
    unvisited.delete(current);

    // If dist is infinity, no path exists
    if (dist[current] === Infinity) break;

    // Relax edges
    const neighbors = graph[current] || [];
    for (const { neighbor, cost } of neighbors) {
      if (!unvisited.has(neighbor)) continue;

      const newCost = dist[current] + cost;
      if (newCost < dist[neighbor]) {
        dist[neighbor] = newCost;
        prev[neighbor] = current;
        pq.push({ node: neighbor, cost: newCost });
      }
    }
  }

  // Reconstruct path by walking back through prev[]
  if (dist[target] === Infinity) {
    return { path: [], totalCost: Infinity, found: false };
  }

  const path = [];
  let current = target;
  while (current !== null) {
    path.unshift(current);
    current = prev[current];
  }

  return { path, totalCost: Math.round(dist[target]), found: true };
}

/**
 * findRoute
 * Public API: find the least-congested route between two zones.
 *
 * @param {string} fromZoneId
 * @param {string} toZoneId
 * @returns {Object} - full route info including zone names and density values
 */
function findRoute(fromZoneId, toZoneId) {
  const seeds = getZoneSeeds();
  const liveState = getLiveState();

  // Validate zones exist
  const allIds = seeds.map(s => s.zoneId);
  if (!allIds.includes(fromZoneId)) {
    return { success: false, error: `Zone '${fromZoneId}' not found.` };
  }
  if (!allIds.includes(toZoneId)) {
    return { success: false, error: `Zone '${toZoneId}' not found.` };
  }
  if (fromZoneId === toZoneId) {
    return { success: false, error: 'Source and destination are the same zone.' };
  }

  const graph = buildGraph();
  const { path, totalCost, found } = dijkstra(graph, fromZoneId, toZoneId);

  if (!found) {
    return { success: false, error: 'No path found between selected zones.' };
  }

  // Enrich path with zone metadata
  const seedMap = Object.fromEntries(seeds.map(s => [s.zoneId, s]));
  const enrichedPath = path.map(zoneId => ({
    zoneId,
    name: seedMap[zoneId]?.name ?? zoneId,
    density: liveState[zoneId] ?? 0,
    status: (liveState[zoneId] ?? 0) >= 85 ? 'critical'
          : (liveState[zoneId] ?? 0) >= 65 ? 'warning'
          : 'normal',
  }));

  // Calculate average density along the path
  const avgDensity = Math.round(
    enrichedPath.reduce((s, z) => s + z.density, 0) / enrichedPath.length
  );

  // Human-readable recommendation
  const recommendation = generateRecommendation(enrichedPath, avgDensity);

  return {
    success: true,
    from: fromZoneId,
    to: toZoneId,
    path: enrichedPath,
    totalCost,
    avgDensityAlongPath: avgDensity,
    hops: path.length - 1,
    recommendation,
    timestamp: new Date().toISOString(),
  };
}

/**
 * generateRecommendation
 * Creates a human-friendly routing message for the UI.
 */
function generateRecommendation(path, avgDensity) {
  const congested = path.filter(z => z.status !== 'normal');

  if (avgDensity < 40) {
    return `✅ Route is clear! Average crowd density is only ${avgDensity}%. Safe to proceed.`;
  } else if (avgDensity < 65) {
    return `🟡 Moderate crowd along this route (avg ${avgDensity}%). Expect some delays.`;
  } else if (congested.length > 0) {
    const names = congested.map(z => z.name).join(', ');
    return `🔴 Warning: ${names} ${congested.length > 1 ? 'are' : 'is'} heavily congested. Consider alternative timing.`;
  } else {
    return `⚠️ High crowd density along route (avg ${avgDensity}%). Proceed with caution.`;
  }
}

/**
 * getAllRoutes
 * Returns routing suggestions for all pairs of entrance → exit
 * Useful for the "smart routing overview" panel.
 */
function getAllRoutes() {
  const seeds = getZoneSeeds();
  const entrances = seeds.filter(s => s.type === 'entrance').map(s => s.zoneId);
  const exits     = seeds.filter(s => s.type === 'entrance').map(s => s.zoneId); // entrances double as exits

  const routes = [];
  for (const from of entrances) {
    for (const to of exits) {
      if (from !== to) {
        routes.push(findRoute(from, to));
      }
    }
  }
  return routes;
}

module.exports = { findRoute, getAllRoutes, buildGraph };
