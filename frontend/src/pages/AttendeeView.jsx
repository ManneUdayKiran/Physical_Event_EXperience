/**
 * AttendeeView.jsx
 * ─────────────────────────────────────────────────────────────
 * Mobile-optimized attendee interface.
 * Fans use this on their phones to:
 *  - See live crowd levels for each zone
 *  - Get smart routing recommendations
 *  - Receive alerts about congested areas
 *  - Ask the chatbot for help navigating
 * ─────────────────────────────────────────────────────────────
 */

import React, { useState } from 'react';
import {
  Box, Typography, Chip, LinearProgress,
  Snackbar, Alert as MuiAlert, Fab, Slide,
  Card, CardContent, Stack, Avatar
} from '@mui/material';
import RouteIcon from '@mui/icons-material/Route';
import PeopleAltIcon from '@mui/icons-material/People';
import StadiumIcon from '@mui/icons-material/Stadium';
import { useSocket } from '../hooks/useSocket';
import { densityToColor, densityToMUIColor, densityToLabel, getStatusIcon } from '../utils/colorUtils';
import RoutingPanel from '../components/RoutingPanel';
import ChatBot from '../components/ChatBot';

/** Compact zone status pill for attendee view */
function ZonePill({ zone }) {
  const color = densityToColor(zone.densityPercent, 1);
  const density = Math.round(zone.densityPercent);

  return (
    <Card
      sx={{
        background: 'rgba(255,255,255,0.04)',
        border: `1px solid ${color}40`,
        borderRadius: 3,
        mb: 1.5,
        overflow: 'visible',
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body1" sx={{ fontSize: '1.1rem' }}>{getStatusIcon(density)}</Typography>
            <Box>
              <Typography variant="body2" fontWeight={700} sx={{ color: '#e2e8f0' }}>
                {zone.name}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>
                {zone.currentCount?.toLocaleString()} people
              </Typography>
            </Box>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography
              variant="h6"
              fontWeight={800}
              sx={{ color, fontFamily: 'Space Grotesk, sans-serif', lineHeight: 1 }}
            >
              {density}%
            </Typography>
            <Chip
              label={densityToLabel(density)}
              color={densityToMUIColor(density)}
              size="small"
              sx={{ fontSize: '0.6rem', height: 18, fontWeight: 700 }}
            />
          </Box>
        </Box>

        {/* Density bar */}
        <LinearProgress
          variant="determinate"
          value={density}
          sx={{
            height: 6,
            borderRadius: 3,
            backgroundColor: 'rgba(255,255,255,0.06)',
            '& .MuiLinearProgress-bar': {
              background: color,
              borderRadius: 3,
              transition: 'width 0.8s ease',
            },
          }}
        />
      </CardContent>
    </Card>
  );
}

export default function AttendeeView() {
  const {
    connected,
    zones, alerts, routeResult, crowdSummary, simulationPhase,
    requestRoute, acknowledgeAlert,
  } = useSocket();

  const [showRouting, setShowRouting] = useState(false);
  const [toastAlert, setToastAlert] = useState(null);

  // Show toast for latest critical alert
  React.useEffect(() => {
    const critical = alerts.find(a => a.severity === 'critical' && !a.shown);
    if (critical) setToastAlert(critical);
  }, [alerts]);

  // Group zones by type for organized display
  const entrances  = zones.filter(z => z.type === 'entrance');
  const stands     = zones.filter(z => z.type === 'stand');
  const concourses = zones.filter(z => z.type === 'concourse');
  const facilities = zones.filter(z => z.type === 'facility');

  // Compute overallDensity from crowdSummary OR fall back to averaging zone densities
  const overallDensity = crowdSummary.totalCapacity > 0
    ? Math.round((crowdSummary.totalCount / crowdSummary.totalCapacity) * 100)
    : zones.length > 0
    ? Math.round(zones.reduce((s, z) => s + (z.densityPercent || 0), 0) / zones.length)
    : 0;

  // Fallback total count from zones if crowdSummary not yet populated
  const displayCount    = crowdSummary.totalCount    || zones.reduce((s, z) => s + (z.currentCount || 0), 0);
  const displayCapacity = crowdSummary.totalCapacity || zones.reduce((s, z) => s + (z.maxCapacity  || 0), 0);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #050914 0%, #0a1428 100%)',
        color: '#e2e8f0',
        pb: 10,
      }}
    >
      {/* ── Header ─────────────────────────────────────── */}
      <Box
        sx={{
          background: 'rgba(0,0,0,0.4)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(255,255,255,0.07)',
          px: 2,
          py: 2,
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <StadiumIcon sx={{ color: '#38bdf8' }} />
            <Box>
              <Typography variant="subtitle1" fontWeight={800} sx={{ fontFamily: 'Space Grotesk, sans-serif', lineHeight: 1 }}>
                CrowdSync
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.65rem' }}>
                Live Stadium Guide
              </Typography>
            </Box>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center">
            <Chip
              label={`⚽ ${simulationPhase}`}
              size="small"
              sx={{ background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.3)', color: '#38bdf8', fontWeight: 700, fontSize: '0.65rem' }}
            />
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: connected ? '#22c55e' : '#ef4444', animation: connected ? 'livePulse 2s infinite' : 'none' }} />
          </Stack>
        </Box>
      </Box>

      <style>{`
        @keyframes livePulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
      `}</style>

      <Box sx={{ px: 2, py: 2.5, maxWidth: 480, mx: 'auto' }}>

        {/* ── Overall status banner ─────────────────────── */}
        <Box
          sx={{
            p: 2,
            borderRadius: 3,
            background: `linear-gradient(135deg, ${densityToColor(overallDensity, 0.15)}, rgba(0,0,0,0.2))`,
            border: `1px solid ${densityToColor(overallDensity, 0.3)}`,
            mb: 2.5,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
          }}
        >
          <Avatar sx={{ bgcolor: densityToColor(overallDensity, 0.3), width: 48, height: 48 }}>
            <PeopleAltIcon sx={{ color: densityToColor(overallDensity, 1) }} />
          </Avatar>
          <Box>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)' }}>VENUE CROWD LEVEL</Typography>
            <Typography variant="h4" fontWeight={800} sx={{ color: densityToColor(overallDensity, 1), fontFamily: 'Space Grotesk, sans-serif', lineHeight: 1 }}>
              {overallDensity}%
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.6)' }}>
              {displayCount?.toLocaleString()} / {displayCapacity?.toLocaleString()} people
            </Typography>
          </Box>
        </Box>

        {/* ── Active alerts ─────────────────────────────── */}
        {alerts.filter(a => a.severity === 'critical').map(alert => (
          <MuiAlert
            key={alert._id}
            severity="error"
            onClose={() => acknowledgeAlert(alert._id)}
            sx={{ mb: 1.5, borderRadius: 2, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)' }}
          >
            {alert.message}
          </MuiAlert>
        ))}

        {/* ── Zones by section ─────────────────────────── */}
        {[
          { label: '🚪 Entrances', zones: entrances },
          { label: '🏟️ Stands',    zones: stands     },
          { label: '🚶 Concourses', zones: concourses },
          { label: '🍔 Facilities', zones: facilities },
        ].map(({ label, zones: sectionZones }) => sectionZones.length > 0 && (
          <Box key={label} sx={{ mb: 2 }}>
            <Typography variant="overline" sx={{ color: 'rgba(255,255,255,0.45)', letterSpacing: 1.5, fontSize: '0.65rem', display: 'block', mb: 1 }}>
              {label}
            </Typography>
            {sectionZones.map(zone => (
              <ZonePill key={zone.zoneId} zone={zone} />
            ))}
          </Box>
        ))}

        {/* ── Smart routing (collapsible) ───────────────── */}
        <Box
          sx={{
            p: 2.5,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            mb: 2,
          }}
        >
          {showRouting ? (
            <RoutingPanel
              zones={zones}
              onRequestRoute={requestRoute}
              routeResult={routeResult}
              onHighlightPath={() => {}}
            />
          ) : (
            <Box
              onClick={() => setShowRouting(true)}
              sx={{ cursor: 'pointer', textAlign: 'center', py: 1 }}
            >
              <RouteIcon sx={{ color: '#00E5FF', fontSize: 28, mb: 0.5 }} />
              <Typography variant="body1" fontWeight={700} sx={{ color: '#e2e8f0' }}>
                Smart Route Finder
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>
                Tap to find the least crowded path
              </Typography>
            </Box>
          )}
        </Box>

        {/* ── ChatBot ────────────────────────────────────── */}
        <Box
          sx={{
            p: 2.5,
            borderRadius: 3,
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <ChatBot zones={zones} />
        </Box>
      </Box>

      {/* ── Toast notification for new critical alerts ─── */}
      <Snackbar
        open={!!toastAlert}
        autoHideDuration={6000}
        onClose={() => setToastAlert(null)}
        TransitionComponent={Slide}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <MuiAlert
          severity="error"
          onClose={() => setToastAlert(null)}
          sx={{ maxWidth: 360, borderRadius: 2 }}
        >
          {toastAlert?.message}
        </MuiAlert>
      </Snackbar>
    </Box>
  );
}
