/**
 * api.js
 * REST API service layer for the CrowdSync frontend.
 * All HTTP calls go through this module.
 */

const BASE_URL = '/api'; // proxied to http://localhost:3001/api via Vite

/**
 * Generic fetch wrapper with error handling
 */
async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || `HTTP ${response.status}`);
  }
  return data;
}

// ── Zone endpoints ──────────────────────────────────────────

/** GET /api/zones — get all zones */
export const fetchZones = () => request('/zones');

/** GET /api/zones/:id — get a single zone */
export const fetchZone = (zoneId) => request(`/zones/${zoneId}`);

/** GET /api/zones/predictions — get density forecasts */
export const fetchPredictions = () => request('/zones/predictions');

/** POST /api/zones/route — get smart route */
export const fetchRoute = (from, to) =>
  request('/zones/route', {
    method: 'POST',
    body: JSON.stringify({ from, to }),
  });

// ── Alert endpoints ─────────────────────────────────────────

/** GET /api/alerts — get all alerts */
export const fetchAlerts = (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/alerts${query ? '?' + query : ''}`);
};

/** PATCH /api/alerts/:id/acknowledge */
export const acknowledgeAlertHTTP = (id) =>
  request(`/alerts/${id}/acknowledge`, { method: 'PATCH' });

/** POST /api/alerts/manual — create manual alert */
export const createManualAlert = (data) =>
  request('/alerts/manual', {
    method: 'POST',
    body: JSON.stringify(data),
  });

/** DELETE /api/alerts/clear */
export const clearAlerts = () =>
  request('/alerts/clear', { method: 'DELETE' });

// ── Health check ────────────────────────────────────────────

/** GET /health */
export const checkHealth = () => fetch('/health').then(r => r.json());
