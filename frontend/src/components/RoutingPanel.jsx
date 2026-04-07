/**
 * RoutingPanel.jsx
 * Smart routing UI — select From/To zones and get the optimal path.
 *
 * Features:
 *  - Dropdowns for zone selection
 *  - Real-time route recalculation via Socket.IO
 *  - Visual path display with density indicators per hop
 *  - Recommendation message
 *  - "Algo explainer" for hackathon judges
 */

import React, { useState, useEffect } from 'react';
import {
  Box, Typography, FormControl, InputLabel, Select, MenuItem,
  Button, Chip, Alert, Divider, CircularProgress, Paper
} from '@mui/material';
import RouteIcon from '@mui/icons-material/Route';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PeopleIcon from '@mui/icons-material/People';
import { densityToColor, densityToMUIColor, densityToLabel } from '../utils/colorUtils';

/**
 * PathStep — one zone in the route path
 */
function PathStep({ step, index, total }) {
  const color = densityToColor(step.density, 0.9);
  const muiColor = densityToMUIColor(step.density);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          minWidth: 90,
          p: 1.25,
          borderRadius: 2,
          background: `${color}18`,
          border: `1.5px solid ${color}`,
          transition: 'all 0.5s ease',
        }}
      >
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>
          Step {index + 1}
        </Typography>
        <Typography variant="body2" fontWeight={700} sx={{ color: '#e2e8f0', textAlign: 'center', lineHeight: 1.2 }}>
          {step.name}
        </Typography>
        <Chip
          label={`${step.density}%`}
          color={muiColor}
          size="small"
          sx={{ mt: 0.5, fontWeight: 700, fontSize: '0.65rem', height: 18 }}
        />
      </Box>

      {index < total - 1 && (
        <ArrowForwardIcon sx={{ color: '#00E5FF', flexShrink: 0, opacity: 0.7 }} />
      )}
    </Box>
  );
}

/**
 * RoutingPanel
 * Props:
 *  - zones: Zone[] — for dropdown options
 *  - onRequestRoute: fn(from, to) — triggers socket route request
 *  - routeResult: object — route response from server
 *  - onHighlightPath: fn(zoneIds[]) — tells heatmap to highlight path
 */
export default function RoutingPanel({ zones = [], onRequestRoute, routeResult, onHighlightPath }) {
  const [fromZone, setFromZone] = useState('');
  const [toZone,   setToZone]   = useState('');
  const [loading,  setLoading]  = useState(false);

  // Clear loading when result arrives
  useEffect(() => {
    if (routeResult) {
      setLoading(false);
      if (routeResult.success && onHighlightPath) {
        onHighlightPath(routeResult.path.map(p => p.zoneId));
      }
    }
  }, [routeResult]);

  const handleFind = () => {
    if (!fromZone || !toZone || fromZone === toZone) return;
    setLoading(true);
    onRequestRoute(fromZone, toZone);
  };

  const handleClear = () => {
    setFromZone('');
    setToZone('');
    if (onHighlightPath) onHighlightPath([]);
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2.5 }}>
        <RouteIcon sx={{ color: '#00E5FF' }} />
        <Box>
          <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0', lineHeight: 1 }}>
            Smart Routing
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Dijkstra's algorithm — finds least-crowded path
          </Typography>
        </Box>
      </Box>

      {/* Zone selectors */}
      <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap' }}>
        <FormControl size="small" sx={{ flex: 1, minWidth: 130 }}>
          <InputLabel sx={{ color: 'rgba(255,255,255,0.5)' }}>From Zone</InputLabel>
          <Select
            value={fromZone}
            label="From Zone"
            onChange={e => setFromZone(e.target.value)}
            sx={{
              color: '#e2e8f0',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
              '& .MuiSvgIcon-root': { color: 'rgba(255,255,255,0.5)' },
            }}
          >
            {zones.map(z => (
              <MenuItem key={z.zoneId} value={z.zoneId} disabled={z.zoneId === toZone}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: densityToColor(z.densityPercent, 1),
                  }} />
                  {z.name}
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ flex: 1, minWidth: 130 }}>
          <InputLabel sx={{ color: 'rgba(255,255,255,0.5)' }}>To Zone</InputLabel>
          <Select
            value={toZone}
            label="To Zone"
            onChange={e => setToZone(e.target.value)}
            sx={{
              color: '#e2e8f0',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
              '& .MuiSvgIcon-root': { color: 'rgba(255,255,255,0.5)' },
            }}
          >
            {zones.map(z => (
              <MenuItem key={z.zoneId} value={z.zoneId} disabled={z.zoneId === fromZone}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{
                    width: 8, height: 8, borderRadius: '50%',
                    background: densityToColor(z.densityPercent, 1),
                  }} />
                  {z.name}
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* Action buttons */}
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <Button
          variant="contained"
          onClick={handleFind}
          disabled={!fromZone || !toZone || fromZone === toZone || loading}
          startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <RouteIcon />}
          sx={{
            flex: 1,
            background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
            fontWeight: 700,
            '&:disabled': { background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.3)' },
          }}
        >
          {loading ? 'Finding Path...' : 'Find Best Route'}
        </Button>
        {routeResult && (
          <Button
            variant="outlined"
            onClick={handleClear}
            size="small"
            sx={{ borderColor: 'rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.6)' }}
          >
            Clear
          </Button>
        )}
      </Box>

      {/* Route result */}
      {routeResult && (
        <Box sx={{ animation: 'fadeIn 0.4s ease', '@keyframes fadeIn': { from: { opacity: 0 }, to: { opacity: 1 } } }}>
          {routeResult.success ? (
            <>
              {/* Recommendation banner */}
              <Alert
                severity={routeResult.avgDensityAlongPath >= 80 ? 'error' : routeResult.avgDensityAlongPath >= 60 ? 'warning' : 'success'}
                sx={{
                  mb: 2,
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  fontSize: '0.8rem',
                }}
              >
                {routeResult.recommendation}
              </Alert>

              {/* Stats row */}
              <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
                <Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>HOPS</Typography>
                  <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0' }}>{routeResult.hops}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>AVG DENSITY</Typography>
                  <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0' }}>{routeResult.avgDensityAlongPath}%</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>COST SCORE</Typography>
                  <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0' }}>{routeResult.totalCost}</Typography>
                </Box>
              </Box>

              {/* Path steps */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                {routeResult.path?.map((step, i) => (
                  <PathStep key={step.zoneId} step={step} index={i} total={routeResult.path.length} />
                ))}
              </Box>
            </>
          ) : (
            <Alert severity="error" sx={{ background: 'rgba(0,0,0,0.3)' }}>
              {routeResult.error || 'Could not find a route.'}
            </Alert>
          )}
        </Box>
      )}

      {/* Algorithm explainer for judges */}
      <Divider sx={{ my: 2, borderColor: 'rgba(255,255,255,0.06)' }} />
      <Box
        sx={{
          p: 1.5,
          borderRadius: 2,
          background: 'rgba(0,229,255,0.04)',
          border: '1px solid rgba(0,229,255,0.12)',
        }}
      >
        <Typography variant="caption" sx={{ color: 'rgba(0,229,255,0.7)', fontWeight: 700, display: 'block', mb: 0.5 }}>
          🧠 HOW IT WORKS
        </Typography>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
          Dijkstra's algorithm traverses the stadium graph where edge weights = destination zone density.
          Crowded zones (high density) are penalized, so the algorithm routes around bottlenecks
          and suggests the path least likely to cause congestion.
        </Typography>
      </Box>
    </Box>
  );
}
