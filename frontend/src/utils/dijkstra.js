/**
 * dijkstra.js (Client-side)
 * ─────────────────────────────────────────────────────────────
 * Client-side implementation of Dijkstra's algorithm.
 * This mirrors the backend routing engine but runs in the browser,
 * enabling instant visual path preview before the server responds.
 *
 * The frontend calls the backend for authoritative routing,
 * but this module powers the real-time preview animation.
 * ─────────────────────────────────────────────────────────────
 */

/**
 * dijkstra
 * Finds the shortest (least-dense) path between two zone nodes.
 *
 * @param {Object} graph - adjacency list: { zoneId: [{ neighbor, cost }] }
 * @param {string} source - starting zone ID
 * @param {string} target - destination zone ID
 * @returns {{ path: string[], cost: number, found: boolean }}
 */
export function dijkstra(graph, source, target) {
  if (!graph || !source || !target) return { path: [], cost: 0, found: false };

  const dist = {};
  const prev = {};
  const unvisited = new Set(Object.keys(graph));

  // Initialize distances
  unvisited.forEach(node => {
    dist[node] = Infinity;
    prev[node] = null;
  });
  dist[source] = 0;

  const pq = [{ node: source, cost: 0 }];

  while (pq.length > 0) {
    pq.sort((a, b) => a.cost - b.cost);
    const { node: current } = pq.shift();

    if (current === target) break;
    if (!unvisited.has(current)) continue;
    unvisited.delete(current);
    if (dist[current] === Infinity) break;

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

  if (dist[target] === Infinity) {
    return { path: [], cost: Infinity, found: false };
  }

  // Reconstruct path
  const path = [];
  let cur = target;
  while (cur !== null) {
    path.unshift(cur);
    cur = prev[cur];
  }

  return { path, cost: Math.round(dist[target]), found: true };
}

/**
 * buildGraphFromZones
 * Builds a client-side graph from zone data received via Socket.IO.
 * Edge weights are based on destination zone density.
 *
 * @param {Array} zones - array of zone objects from the server
 * @returns {Object} - adjacency list for dijkstra()
 */
export function buildGraphFromZones(zones) {
  const graph = {};
  const zoneMap = Object.fromEntries(zones.map(z => [z.zoneId, z]));

  zones.forEach(zone => {
    graph[zone.zoneId] = (zone.neighbors || [])
      .filter(neighborId => zoneMap[neighborId]) // only existing zones
      .map(neighborId => ({
        neighbor: neighborId,
        cost: 10 + (zoneMap[neighborId].densityPercent ?? 50) * 0.8,
      }));
  });

  return graph;
}
