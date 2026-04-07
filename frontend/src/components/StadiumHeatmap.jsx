/**
 * StadiumHeatmap.jsx
 * ─────────────────────────────────────────────────────────────
 * SVG-based stadium layout with animated color-coded zones.
 *
 * Renders a bird's-eye view of the stadium with:
 *  - 10 zones: 2 entrances, 2 stands, 4 concourses, 2 facilities
 *  - Smooth color transitions on density change (CSS transitions)
 *  - Hover tooltips with zone info
 *  - Highlighted path for routing results
 *  - Pulse animation for critical zones
 * ─────────────────────────────────────────────────────────────
 */

import React, { useMemo } from 'react';
import { Box, Tooltip, Typography, Chip } from '@mui/material';
import { densityToColor, densityToLabel, getStatusIcon } from '../utils/colorUtils';

// SVG viewport dimensions
const SVG_WIDTH = 560;
const SVG_HEIGHT = 500;

// Stadium field (the pitch) centered in the layout
const FIELD = { x: 155, y: 175, width: 250, height: 150, rx: 30 };

/**
 * ZoneRect — renders a single zone as an SVG rect with tooltip
 */
function ZoneRect({ zone, onZoneClick, isInPath, isSelected }) {
  const { position, zoneId, name, densityPercent = 0, currentCount = 0, maxCapacity = 0, status } = zone;
  const { x, y, width, height } = position;

  const color = densityToColor(densityPercent, 0.88);
  const label = densityToLabel(densityPercent);
  const icon = getStatusIcon(densityPercent);
  const isCritical = status === 'critical';

  return (
    <Tooltip
      title={
        <Box sx={{ p: 0.5 }}>
          <Typography variant="subtitle2" fontWeight={700}>{name}</Typography>
          <Typography variant="body2">{icon} {densityPercent}% — {label}</Typography>
          <Typography variant="caption" sx={{ opacity: 0.8 }}>
            {currentCount.toLocaleString()} / {maxCapacity.toLocaleString()} people
          </Typography>
        </Box>
      }
      placement="top"
      arrow
    >
      <g
        onClick={() => onZoneClick && onZoneClick(zone)}
        style={{ cursor: 'pointer' }}
      >
        {/* Zone fill */}
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={10}
          ry={10}
          fill={color}
          stroke={
            isInPath  ? '#00E5FF' :
            isSelected ? '#ffffff' :
            isCritical ? 'rgba(255,50,50,0.9)' :
            'rgba(255,255,255,0.15)'
          }
          strokeWidth={isInPath || isSelected ? 3 : isCritical ? 2 : 1}
          style={{
            transition: 'fill 0.8s ease, stroke 0.3s ease',
            filter: isInPath ? 'drop-shadow(0 0 8px #00E5FF)' :
                    isCritical ? 'drop-shadow(0 0 6px rgba(255,50,50,0.6))' :
                    'none',
          }}
        />

        {/* Density bar (mini progress bar at bottom of zone) */}
        <rect
          x={x + 4}
          y={y + height - 8}
          width={(width - 8) * (densityPercent / 100)}
          height={4}
          rx={2}
          fill="rgba(255,255,255,0.7)"
          style={{ transition: 'width 0.8s ease' }}
        />

        {/* Zone label */}
        <text
          x={x + width / 2}
          y={y + height / 2 - 6}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="white"
          fontSize={Math.min(width, height) > 80 ? 11 : 9}
          fontWeight="600"
          fontFamily="Inter, sans-serif"
          style={{ pointerEvents: 'none', textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}
        >
          {name.length > 14 ? name.substring(0, 12) + '…' : name}
        </text>

        {/* Density percentage */}
        <text
          x={x + width / 2}
          y={y + height / 2 + 10}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="rgba(255,255,255,0.9)"
          fontSize={Math.min(width, height) > 80 ? 14 : 11}
          fontWeight="700"
          fontFamily="Space Grotesk, sans-serif"
          style={{ pointerEvents: 'none' }}
        >
          {densityPercent}%
        </text>

        {/* Critical pulse ring */}
        {isCritical && (
          <rect
            x={x - 3}
            y={y - 3}
            width={width + 6}
            height={height + 6}
            rx={13}
            fill="none"
            stroke="rgba(255,80,80,0.6)"
            strokeWidth={2}
            style={{ animation: 'pulse 1.2s ease-in-out infinite' }}
          />
        )}

        {/* Path order badge */}
        {isInPath && (
          <circle
            cx={x + width - 12}
            cy={y + 12}
            r={10}
            fill="#00E5FF"
          />
        )}
      </g>
    </Tooltip>
  );
}

/**
 * StadiumHeatmap
 * Main heatmap component.
 *
 * Props:
 *  - zones: Zone[] — live zone data from socket
 *  - routePath: string[] — zoneIds in the current route (optional)
 *  - onZoneClick: fn(zone) — callback when a zone is clicked
 *  - selectedZone: string — currently selected zone ID
 */
export default function StadiumHeatmap({ zones = [], routePath = [], onZoneClick, selectedZone }) {
  // Build quick lookup for zone data
  const zoneMap = useMemo(() =>
    Object.fromEntries(zones.map(z => [z.zoneId, z])),
    [zones]
  );

  const pathSet = useMemo(() => new Set(routePath), [routePath]);

  return (
    <Box sx={{ position: 'relative', width: '100%' }}>
      {/* CSS for pulse animation */}
      <style>{`
        @keyframes pulse {
          0%   { opacity: 1; transform: scale(1); }
          50%  { opacity: 0.4; transform: scale(1.03); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      <Box
        component="svg"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        sx={{
          width: '100%',
          height: 'auto',
          borderRadius: 3,
          background: 'linear-gradient(135deg, #0a0f1e 0%, #111827 100%)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {/* Background grid lines for stadium feel */}
        <defs>
          <pattern id="grid" width={40} height={40} patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="1"/>
          </pattern>
        </defs>
        <rect width={SVG_WIDTH} height={SVG_HEIGHT} fill="url(#grid)" />

        {/* Stadium field (pitch) */}
        <rect
          x={FIELD.x}
          y={FIELD.y}
          width={FIELD.width}
          height={FIELD.height}
          rx={FIELD.rx}
          fill="rgba(22, 101, 52, 0.6)"
          stroke="rgba(134, 239, 172, 0.4)"
          strokeWidth={2}
        />
        {/* Center circle */}
        <circle
          cx={FIELD.x + FIELD.width / 2}
          cy={FIELD.y + FIELD.height / 2}
          r={30}
          fill="none"
          stroke="rgba(134, 239, 172, 0.3)"
          strokeWidth={1.5}
        />
        {/* Center spot */}
        <circle
          cx={FIELD.x + FIELD.width / 2}
          cy={FIELD.y + FIELD.height / 2}
          r={3}
          fill="rgba(134, 239, 172, 0.5)"
        />
        {/* Center line */}
        <line
          x1={FIELD.x + FIELD.width / 2}
          y1={FIELD.y}
          x2={FIELD.x + FIELD.width / 2}
          y2={FIELD.y + FIELD.height}
          stroke="rgba(134, 239, 172, 0.25)"
          strokeWidth={1}
        />
        {/* Field label */}
        <text
          x={FIELD.x + FIELD.width / 2}
          y={FIELD.y + FIELD.height / 2 + 50}
          textAnchor="middle"
          fill="rgba(134, 239, 172, 0.35)"
          fontSize={9}
          fontFamily="Inter, sans-serif"
          letterSpacing={3}
          fontWeight={600}
        >
          PITCH
        </text>

        {/* Route path connector lines */}
        {routePath.length > 1 && routePath.map((zId, i) => {
          if (i === routePath.length - 1) return null;
          const z1 = zoneMap[zId];
          const z2 = zoneMap[routePath[i + 1]];
          if (!z1 || !z2) return null;
          const cx1 = z1.position.x + z1.position.width / 2;
          const cy1 = z1.position.y + z1.position.height / 2;
          const cx2 = z2.position.x + z2.position.width / 2;
          const cy2 = z2.position.y + z2.position.height / 2;
          return (
            <line
              key={`path-${i}`}
              x1={cx1} y1={cy1}
              x2={cx2} y2={cy2}
              stroke="#00E5FF"
              strokeWidth={2.5}
              strokeDasharray="6 4"
              opacity={0.8}
            />
          );
        })}

        {/* Render all zones */}
        {zones.map(zone => (
          <ZoneRect
            key={zone.zoneId}
            zone={zone}
            onZoneClick={onZoneClick}
            isInPath={pathSet.has(zone.zoneId)}
            isSelected={selectedZone === zone.zoneId}
          />
        ))}

        {/* Title overlay */}
        <text
          x={SVG_WIDTH / 2}
          y={18}
          textAnchor="middle"
          fill="rgba(255,255,255,0.35)"
          fontSize={10}
          fontFamily="Space Grotesk, sans-serif"
          letterSpacing={4}
          fontWeight={600}
        >
          CROWDSYNC STADIUM — LIVE VIEW
        </text>
      </Box>

      {/* Legend */}
      <Box sx={{ display: 'flex', gap: 1.5, mt: 1.5, flexWrap: 'wrap', justifyContent: 'center' }}>
        {[
          { label: 'Low (0–30%)', color: 'rgba(20,200,90,0.9)' },
          { label: 'Moderate (30–60%)', color: 'rgba(230,190,30,0.9)' },
          { label: 'High (60–80%)', color: 'rgba(240,100,10,0.9)' },
          { label: 'Critical (80%+)', color: 'rgba(255,40,40,0.9)' },
          { label: 'Route Path', color: '#00E5FF' },
        ].map(({ label, color }) => (
          <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: 12, height: 12, borderRadius: 0.5, background: color, flexShrink: 0 }} />
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)', fontSize: '0.65rem' }}>
              {label}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
