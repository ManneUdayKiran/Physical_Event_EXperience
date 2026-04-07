/**
 * AdminDashboard.jsx
 * ─────────────────────────────────────────────────────────────
 * The main command center for stadium operators.
 *
 * Layout:
 *  ┌─────────────────────────────────────────────────────────┐
 *  │  Header: title, connection badge, phase indicator       │
 *  ├───────────────┬─────────────────────────────────────────┤
 *  │  KPI Cards    │  Stadium Heatmap                        │
 *  ├───────────────┴─────────────────────────────────────────┤
 *  │  Live Chart   │  Alert Panel  │  Routing Panel          │
 *  ├───────────────┴───────────────┴─────────────────────────┤
 *  │  Zone Cards Grid (10 zones)                             │
 *  ├─────────────────────────────────────────────────────────┤
 *  │  ChatBot                                                │
 *  └─────────────────────────────────────────────────────────┘
 * ─────────────────────────────────────────────────────────────
 */

import React, { useState, useCallback } from 'react';
import {
  Box, Grid, Typography, Chip, Paper, Divider,
  Tooltip, CircularProgress, Badge
} from '@mui/material';
import WifiIcon from '@mui/icons-material/Wifi';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import StadiumIcon from '@mui/icons-material/Stadium';
import PeopleAltIcon from '@mui/icons-material/PeopleAlt';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import SpeedIcon from '@mui/icons-material/Speed';
import UpdateIcon from '@mui/icons-material/Update';

import { useSocket } from '../hooks/useSocket';
import StadiumHeatmap from '../components/StadiumHeatmap';
import ZoneCard from '../components/ZoneCard';
import AlertPanel from '../components/AlertPanel';
import LiveChart from '../components/LiveChart';
import RoutingPanel from '../components/RoutingPanel';
import ChatBot from '../components/ChatBot';
import { formatCount } from '../utils/colorUtils';

// ── KPI Card ──────────────────────────────────────────────────
function KpiCard({ icon, label, value, sub, color = '#60a5fa', glowColor }) {
  return (
    <Paper
      sx={{
        p: 2.5,
        borderRadius: 3,
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        backdropFilter: 'blur(12px)',
        position: 'relative',
        overflow: 'hidden',
        transition: 'transform 0.2s ease',
        '&:hover': { transform: 'translateY(-2px)' },
        '&::before': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
        },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Box
          sx={{
            p: 1,
            borderRadius: 2,
            background: `${color}18`,
            color,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {icon}
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', fontWeight: 600, letterSpacing: 0.5 }}>
            {label}
          </Typography>
          <Typography
            variant="h5"
            fontWeight={800}
            sx={{
              color,
              fontFamily: 'Space Grotesk, sans-serif',
              lineHeight: 1.2,
            }}
          >
            {value}
          </Typography>
          {sub && (
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)' }}>
              {sub}
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );
}

// ── Glass panel wrapper ───────────────────────────────────────
function GlassPanel({ children, sx = {} }) {
  return (
    <Paper
      sx={{
        p: 3,
        borderRadius: 3,
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        backdropFilter: 'blur(16px)',
        ...sx,
      }}
    >
      {children}
    </Paper>
  );
}

// ── Main Dashboard ────────────────────────────────────────────
export default function AdminDashboard() {
  const {
    connected, connectionError,
    zones, alerts, predictions, routeResult, crowdSummary, simulationPhase,
    requestRoute, acknowledgeAlert, setRouteResult,
  } = useSocket();

  const [selectedZone, setSelectedZone] = useState(null);
  const [highlightedPath, setHighlightedPath] = useState([]);

  // Handle zone click on heatmap or zone card
  const handleZoneClick = useCallback((zone) => {
    setSelectedZone(prev => prev === zone.zoneId ? null : zone.zoneId);
  }, []);

  // Handle route path highlight on heatmap
  const handleHighlightPath = useCallback((zoneIds) => {
    setHighlightedPath(zoneIds);
  }, []);

  // Computed KPIs
  const totalCount    = crowdSummary.totalCount || 0;
  const totalCapacity = crowdSummary.totalCapacity || 0;
  const overallDensity = totalCapacity > 0 ? Math.round((totalCount / totalCapacity) * 100) : 0;
  const criticalZones = zones.filter(z => z.status === 'critical').length;
  const activeAlerts  = alerts.length;
  const lastUpdateTime = crowdSummary.timestamp
    ? new Date(crowdSummary.timestamp).toLocaleTimeString()
    : '—';

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #050914 0%, #0a1428 35%, #0f172a 100%)',
        color: '#e2e8f0',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      {/* ── Background decorative orbs ───────────────────── */}
      <Box sx={{
        position: 'fixed', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 0,
      }}>
        <Box sx={{ position: 'absolute', top: -200, left: -200, width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(56,189,248,0.06) 0%, transparent 70%)' }} />
        <Box sx={{ position: 'absolute', bottom: -200, right: -200, width: 600, height: 600, borderRadius: '50%', background: 'radial-gradient(circle, rgba(168,85,247,0.06) 0%, transparent 70%)' }} />
      </Box>

      <Box sx={{ position: 'relative', zIndex: 1, px: { xs: 2, md: 4 }, py: 3, maxWidth: 1800, mx: 'auto' }}>

        {/* ── HEADER ─────────────────────────────────────── */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box
              sx={{
                p: 1.25,
                borderRadius: 2.5,
                background: 'linear-gradient(135deg, rgba(56,189,248,0.2), rgba(168,85,247,0.2))',
                border: '1px solid rgba(56,189,248,0.3)',
              }}
            >
              <StadiumIcon sx={{ color: '#38bdf8', fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="h5" fontWeight={800} sx={{ fontFamily: 'Space Grotesk, sans-serif', lineHeight: 1.1 }}>
                CrowdSync AI
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)' }}>
                Smart Stadium Intelligence System
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            {/* Simulation phase badge */}
            <Chip
              label={`⚽ ${simulationPhase}`}
              sx={{
                background: 'rgba(56,189,248,0.1)',
                border: '1px solid rgba(56,189,248,0.3)',
                color: '#38bdf8',
                fontWeight: 700,
                fontSize: '0.75rem',
              }}
            />

            {/* Last update */}
            <Chip
              icon={<UpdateIcon sx={{ fontSize: '14px !important' }} />}
              label={`Updated: ${lastUpdateTime}`}
              size="small"
              sx={{ color: 'rgba(255,255,255,0.45)', borderColor: 'rgba(255,255,255,0.1)', fontSize: '0.7rem' }}
              variant="outlined"
            />

            {/* Connection status */}
            <Chip
              icon={connected
                ? <WifiIcon    sx={{ fontSize: '16px !important', color: '#22c55e' }} />
                : <WifiOffIcon sx={{ fontSize: '16px !important', color: '#ef4444' }} />
              }
              label={connected ? 'Live' : (connectionError ? 'Error' : 'Connecting...')}
              size="small"
              sx={{
                fontWeight: 700,
                background: connected ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1px solid ${connected ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`,
                color: connected ? '#22c55e' : '#f87171',
              }}
            />
          </Box>
        </Box>

        {/* ── LOADING STATE ────────────────────────────────── */}
        {zones.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <CircularProgress sx={{ color: '#38bdf8', mb: 2 }} />
            <Typography sx={{ color: 'rgba(255,255,255,0.45)' }}>
              Connecting to simulation engine...
            </Typography>
          </Box>
        )}

        {zones.length > 0 && (
          <>
            {/* ── KPI CARDS ────────────────────────────────── */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={6} sm={3}>
                <KpiCard
                  icon={<PeopleAltIcon />}
                  label="TOTAL ATTENDANCE"
                  value={formatCount(totalCount)}
                  sub={`of ${formatCount(totalCapacity)} capacity`}
                  color="#38bdf8"
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <KpiCard
                  icon={<SpeedIcon />}
                  label="VENUE OCCUPANCY"
                  value={`${overallDensity}%`}
                  sub="across all zones"
                  color={overallDensity >= 80 ? '#ef4444' : overallDensity >= 60 ? '#f59e0b' : '#22c55e'}
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <KpiCard
                  icon={<WarningAmberIcon />}
                  label="CRITICAL ZONES"
                  value={criticalZones}
                  sub="need immediate attention"
                  color={criticalZones > 0 ? '#ef4444' : '#22c55e'}
                />
              </Grid>
              <Grid item xs={6} sm={3}>
                <KpiCard
                  icon={<Badge badgeContent={activeAlerts} color="error"><WifiIcon /></Badge>}
                  label="ACTIVE ALERTS"
                  value={activeAlerts}
                  sub="unacknowledged"
                  color={activeAlerts > 0 ? '#f59e0b' : '#22c55e'}
                />
              </Grid>
            </Grid>

            {/* ── HEATMAP + ALERTS ─────────────────────────── */}
            <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
              {/* Stadium heatmap */}
              <Grid item xs={12} md={7}>
                <GlassPanel>
                  <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0', mb: 2 }}>
                    🗺️ Live Stadium Heatmap
                  </Typography>
                  <StadiumHeatmap
                    zones={zones}
                    routePath={highlightedPath}
                    onZoneClick={handleZoneClick}
                    selectedZone={selectedZone}
                  />
                </GlassPanel>
              </Grid>

              {/* Alert panel */}
              <Grid item xs={12} md={5}>
                <GlassPanel sx={{ height: '100%' }}>
                  <AlertPanel
                    alerts={alerts}
                    onAcknowledge={acknowledgeAlert}
                  />
                </GlassPanel>
              </Grid>
            </Grid>

            {/* ── CHART + ROUTING ──────────────────────────── */}
            <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
              {/* Live density chart */}
              <Grid item xs={12} md={6}>
                <GlassPanel>
                  <LiveChart zones={zones} />
                </GlassPanel>
              </Grid>

              {/* Smart routing */}
              <Grid item xs={12} md={6}>
                <GlassPanel>
                  <RoutingPanel
                    zones={zones}
                    onRequestRoute={requestRoute}
                    routeResult={routeResult}
                    onHighlightPath={handleHighlightPath}
                  />
                </GlassPanel>
              </Grid>
            </Grid>

            {/* ── ZONE CARDS GRID ──────────────────────────── */}
            <GlassPanel sx={{ mb: 2.5 }}>
              <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0', mb: 2 }}>
                📊 Zone-by-Zone Status
              </Typography>
              <Grid container spacing={1.5}>
                {zones.map(zone => (
                  <Grid item xs={12} sm={6} md={4} lg={3} key={zone.zoneId}>
                    <ZoneCard
                      zone={zone}
                      onClick={handleZoneClick}
                      isSelected={selectedZone === zone.zoneId}
                    />
                  </Grid>
                ))}
              </Grid>
            </GlassPanel>

            {/* ── CHATBOT ──────────────────────────────────── */}
            <GlassPanel>
              <ChatBot zones={zones} />
            </GlassPanel>
          </>
        )}
      </Box>
    </Box>
  );
}
