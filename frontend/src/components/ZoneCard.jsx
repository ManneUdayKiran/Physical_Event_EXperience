/**
 * ZoneCard.jsx
 * Card component showing one stadium zone's live data.
 * Features animated density bar and trend indicator.
 */

import React from 'react';
import {
  Card, CardContent, Box, Typography, LinearProgress, Chip, Tooltip
} from '@mui/material';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';
import PeopleIcon from '@mui/icons-material/People';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { densityToColor, densityToMUIColor, densityToLabel, formatCount } from '../utils/colorUtils';

/**
 * Get trend icon based on zone's density history slope.
 */
function TrendIcon({ zone }) {
  const history = zone.densityHistory || [];
  if (history.length < 2) return <TrendingFlatIcon fontSize="small" />;
  const recent = history.slice(-3);
  const delta = recent[recent.length - 1] - recent[0];
  if (delta > 3) return <TrendingUpIcon fontSize="small" sx={{ color: '#f97316' }} />;
  if (delta < -3) return <TrendingDownIcon fontSize="small" sx={{ color: '#22c55e' }} />;
  return <TrendingFlatIcon fontSize="small" sx={{ color: '#94a3b8' }} />;
}

export default function ZoneCard({ zone, onClick, isSelected }) {
  const {
    name, densityPercent = 0, currentCount = 0, maxCapacity = 0,
    status, type, isSpikeZone
  } = zone;

  const density = Math.round(densityPercent);
  const barColor = densityToColor(density, 1);
  const muiColor = densityToMUIColor(density);
  const label = densityToLabel(density);
  const isCritical = status === 'critical';
  const isWarning = status === 'warning';

  return (
    <Card
      onClick={() => onClick && onClick(zone)}
      sx={{
        background: isSelected
          ? 'rgba(0,229,255,0.08)'
          : isCritical
          ? 'rgba(220,38,38,0.06)'
          : 'rgba(255,255,255,0.035)',
        backdropFilter: 'blur(12px)',
        border: isSelected
          ? '1.5px solid rgba(0,229,255,0.5)'
          : isCritical
          ? '1.5px solid rgba(220,38,38,0.4)'
          : '1px solid rgba(255,255,255,0.07)',
        borderRadius: 3,
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 0.25s ease',
        '&:hover': onClick ? {
          transform: 'translateY(-2px)',
          boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
          border: '1.5px solid rgba(255,255,255,0.15)',
        } : {},
        position: 'relative',
        overflow: 'visible',
      }}
    >
      {/* Spike event indicator */}
      {isSpikeZone && (
        <Box
          sx={{
            position: 'absolute',
            top: -8,
            right: 12,
            background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
            color: '#fff',
            fontSize: '0.6rem',
            fontWeight: 700,
            px: 1,
            py: 0.25,
            borderRadius: 1,
            letterSpacing: 1,
            zIndex: 2,
          }}
        >
          ⚡ SURGE
        </Box>
      )}

      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        {/* Header row */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', fontWeight: 500, letterSpacing: 0.5 }}>
              {type?.toUpperCase()}
            </Typography>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: '#e2e8f0', lineHeight: 1.2, mt: 0.25 }}>
              {name}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5 }}>
            <Chip
              label={label}
              color={muiColor}
              size="small"
              sx={{ fontWeight: 700, fontSize: '0.65rem', height: 20 }}
            />
            {isCritical && <WarningAmberIcon sx={{ color: '#ef4444', fontSize: 16 }} />}
          </Box>
        </Box>

        {/* Density percentage display */}
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.75 }}>
          <Typography
            variant="h4"
            fontWeight={800}
            sx={{
              background: `linear-gradient(135deg, ${barColor}, rgba(255,255,255,0.9))`,
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              fontFamily: 'Space Grotesk, sans-serif',
              lineHeight: 1,
            }}
          >
            {density}%
          </Typography>
          <TrendIcon zone={zone} />
        </Box>

        {/* Animated density progress bar */}
        <LinearProgress
          variant="determinate"
          value={density}
          sx={{
            height: 8,
            borderRadius: 4,
            mb: 1.5,
            backgroundColor: 'rgba(255,255,255,0.08)',
            '& .MuiLinearProgress-bar': {
              background: barColor,
              borderRadius: 4,
              transition: 'width 0.8s ease',
            },
          }}
        />

        {/* People count */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <PeopleIcon sx={{ fontSize: 14, color: 'rgba(255,255,255,0.4)' }} />
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)' }}>
            {formatCount(currentCount)} / {formatCount(maxCapacity)}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}
