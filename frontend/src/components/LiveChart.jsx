/**
 * LiveChart.jsx
 * Recharts line chart showing real-time crowd density for selected zones.
 *
 * Features:
 *  - Animated line chart with gradient fill
 *  - Toggle individual zones on/off
 *  - Last 20 data points per zone (rolling window)
 *  - Color matches heatmap zones
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ReferenceLine
} from 'recharts';
import { Box, Typography, Chip, Stack } from '@mui/material';

// Zone display colors (consistent with heatmap)
const ZONE_COLORS = {
  'entrance-north': '#60a5fa',
  'entrance-south': '#34d399',
  'stand-north':    '#f97316',
  'stand-south':    '#a78bfa',
  'concourse-nw':   '#fbbf24',
  'concourse-ne':   '#fb7185',
  'concourse-sw':   '#2dd4bf',
  'concourse-se':   '#e879f9',
  'facility-west':  '#94a3b8',
  'facility-east':  '#c084fc',
};

const SHORT_NAMES = {
  'entrance-north': 'N.Enter',
  'entrance-south': 'S.Enter',
  'stand-north':    'N.Stand',
  'stand-south':    'S.Stand',
  'concourse-nw':   'NW.Conc',
  'concourse-ne':   'NE.Conc',
  'concourse-sw':   'SW.Conc',
  'concourse-se':   'SE.Conc',
  'facility-west':  'W.Facil',
  'facility-east':  'E.Facil',
};

// Max data points to keep in the rolling window
const MAX_POINTS = 20;

/**
 * Custom tooltip for the chart
 */
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <Box
      sx={{
        background: 'rgba(15,23,42,0.95)',
        border: '1px solid rgba(255,255,255,0.12)',
        borderRadius: 2,
        p: 1.5,
        backdropFilter: 'blur(10px)',
      }}
    >
      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', mb: 0.5, display: 'block' }}>
        {label}
      </Typography>
      {payload.map(entry => (
        <Box key={entry.dataKey} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: entry.color }} />
          <Typography variant="caption" sx={{ color: '#e2e8f0' }}>
            {SHORT_NAMES[entry.dataKey] || entry.dataKey}: <strong>{Math.round(entry.value)}%</strong>
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * LiveChart
 * Props:
 *  - zones: Zone[] — live zone array from socket
 *  - title: string
 *  - defaultZones: string[] — which zones to show by default
 */
export default function LiveChart({ zones = [], title = 'Live Density Trends', defaultZones }) {
  // Rolling chart data: array of { time, [zoneId]: density, ... }
  const [chartData, setChartData] = useState([]);
  const [activeZones, setActiveZones] = useState(new Set(defaultZones || []));
  const tickRef = useRef(0);

  // Auto-select top 4 most interesting zones if no default given
  useEffect(() => {
    if (!defaultZones && zones.length > 0 && activeZones.size === 0) {
      const interesting = ['stand-north', 'stand-south', 'concourse-nw', 'concourse-ne'];
      setActiveZones(new Set(interesting));
    }
  }, [zones.length]);

  // Append new data point on each zone update
  useEffect(() => {
    if (!zones.length) return;
    tickRef.current += 1;

    const now = new Date();
    const timeLabel = `${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;

    const newPoint = { time: timeLabel };
    zones.forEach(z => {
      newPoint[z.zoneId] = z.densityPercent;
    });

    setChartData(prev => {
      const updated = [...prev, newPoint];
      return updated.slice(-MAX_POINTS); // keep rolling window
    });
  }, [zones]);

  const toggleZone = (zoneId) => {
    setActiveZones(prev => {
      const next = new Set(prev);
      if (next.has(zoneId)) {
        if (next.size > 1) next.delete(zoneId); // keep at least 1
      } else {
        next.add(zoneId);
      }
      return next;
    });
  };

  return (
    <Box>
      <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0', mb: 1.5 }}>
        {title}
      </Typography>

      {/* Zone toggle chips */}
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
        {zones.map(zone => (
          <Chip
            key={zone.zoneId}
            label={SHORT_NAMES[zone.zoneId] || zone.name}
            size="small"
            onClick={() => toggleZone(zone.zoneId)}
            sx={{
              background: activeZones.has(zone.zoneId)
                ? (ZONE_COLORS[zone.zoneId] + '30')
                : 'rgba(255,255,255,0.05)',
              border: activeZones.has(zone.zoneId)
                ? `1.5px solid ${ZONE_COLORS[zone.zoneId]}`
                : '1px solid rgba(255,255,255,0.1)',
              color: activeZones.has(zone.zoneId)
                ? ZONE_COLORS[zone.zoneId]
                : 'rgba(255,255,255,0.4)',
              fontSize: '0.65rem',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              '&:hover': {
                background: (ZONE_COLORS[zone.zoneId] || '#fff') + '20',
              },
            }}
          />
        ))}
      </Stack>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis
            dataKey="time"
            tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={v => `${v}%`}
          />
          <Tooltip content={<CustomTooltip />} />
          {/* Warning threshold line */}
          <ReferenceLine y={65} stroke="rgba(245,158,11,0.4)" strokeDasharray="4 4" />
          {/* Critical threshold line */}
          <ReferenceLine y={80} stroke="rgba(239,68,68,0.4)" strokeDasharray="4 4" />

          {zones
            .filter(z => activeZones.has(z.zoneId))
            .map(zone => (
              <Line
                key={zone.zoneId}
                dataKey={zone.zoneId}
                stroke={ZONE_COLORS[zone.zoneId] || '#94a3b8'}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0 }}
                isAnimationActive={false} // disable animation for smooth rolling
              />
            ))}
        </LineChart>
      </ResponsiveContainer>

      <Box sx={{ display: 'flex', gap: 2, mt: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 20, height: 1.5, background: 'rgba(245,158,11,0.5)', borderRadius: 1 }} />
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.6rem' }}>Warning (65%)</Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 20, height: 1.5, background: 'rgba(239,68,68,0.5)', borderRadius: 1 }} />
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.3)', fontSize: '0.6rem' }}>Critical (80%)</Typography>
        </Box>
      </Box>
    </Box>
  );
}
