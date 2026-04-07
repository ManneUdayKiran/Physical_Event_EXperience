/**
 * colorUtils.js
 * ─────────────────────────────────────────────────────────────
 * Utility functions for converting crowd density percentages
 * into visual colors and labels for the heatmap.
 *
 * Color logic:
 *  0–30%   → Green  (safe)
 *  30–60%  → Blue-green blend
 *  60–75%  → Yellow/Orange (warning)
 *  75–90%  → Orange-Red (high)
 *  90–100% → Deep Red / Flashing (critical)
 * ─────────────────────────────────────────────────────────────
 */

/**
 * densityToColor
 * Returns an RGBA color string based on density percentage.
 * Uses smooth HSL interpolation across the safe→critical spectrum.
 * @param {number} density - 0 to 100
 * @param {number} [alpha=0.85] - opacity for heatmap overlay
 * @returns {string} - CSS color string
 */
export function densityToColor(density, alpha = 0.85) {
  const d = Math.max(0, Math.min(100, density));

  if (d < 30) {
    // Green → soft cyan-green
    const t = d / 30;
    const r = Math.round(20 + t * 20);
    const g = Math.round(180 + t * 20);
    const b = Math.round(80 - t * 40);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else if (d < 60) {
    // Cyan-green → Yellow
    const t = (d - 30) / 30;
    const r = Math.round(40 + t * 200);
    const g = Math.round(200 - t * 10);
    const b = Math.round(40 - t * 30);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else if (d < 80) {
    // Yellow → Orange
    const t = (d - 60) / 20;
    const r = Math.round(240 + t * 15);
    const g = Math.round(190 - t * 100);
    const b = Math.round(10);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  } else {
    // Orange → Deep Red
    const t = (d - 80) / 20;
    const r = Math.round(255);
    const g = Math.round(90 - t * 80);
    const b = Math.round(10);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}

/**
 * densityToMUIColor
 * Returns a MUI color name for chip/badge components.
 * @param {number} density
 * @returns {'success'|'warning'|'error'|'info'}
 */
export function densityToMUIColor(density) {
  if (density < 40) return 'success';
  if (density < 65) return 'warning';
  return 'error';
}

/**
 * densityToLabel
 * Human-readable density label.
 * @param {number} density
 * @returns {string}
 */
export function densityToLabel(density) {
  if (density < 30) return 'Low';
  if (density < 60) return 'Moderate';
  if (density < 80) return 'High';
  if (density < 90) return 'Very High';
  return 'Critical';
}

/**
 * densityToGradient
 * Returns a CSS gradient for use in card backgrounds / progress bars.
 * @param {number} density
 * @returns {string} - CSS linear-gradient string
 */
export function densityToGradient(density) {
  const color = densityToColor(density, 1);
  const darkColor = densityToColor(density, 0.7);
  return `linear-gradient(135deg, ${color} 0%, ${darkColor} 100%)`;
}

/**
 * getStatusIcon
 * Returns an emoji indicator based on density.
 * @param {number} density
 * @returns {string}
 */
export function getStatusIcon(density) {
  if (density < 30) return '🟢';
  if (density < 60) return '🟡';
  if (density < 80) return '🟠';
  return '🔴';
}

/**
 * formatCount
 * Formats large counts with K suffix.
 * @param {number} count
 * @returns {string}
 */
export function formatCount(count) {
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}
