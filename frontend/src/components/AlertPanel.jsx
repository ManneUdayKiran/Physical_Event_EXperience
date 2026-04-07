/**
 * AlertPanel.jsx
 * Real-time alert feed with severity color coding and dismiss actions.
 * Shows threshold breaches, predictions, and routing alerts.
 */

import React from 'react';
import {
  Box, Typography, IconButton, Chip, Collapse, Stack, Button, Divider
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';

// Severity → visual config mapping
const SEVERITY_CONFIG = {
  critical: {
    icon: <ErrorOutlineIcon />,
    bg: 'rgba(220,38,38,0.12)',
    border: 'rgba(220,38,38,0.4)',
    chipColor: 'error',
    textColor: '#fca5a5',
    iconColor: '#ef4444',
  },
  warning: {
    icon: <WarningAmberIcon />,
    bg: 'rgba(245,158,11,0.1)',
    border: 'rgba(245,158,11,0.35)',
    chipColor: 'warning',
    textColor: '#fcd34d',
    iconColor: '#f59e0b',
  },
  info: {
    icon: <InfoOutlinedIcon />,
    bg: 'rgba(59,130,246,0.1)',
    border: 'rgba(59,130,246,0.3)',
    chipColor: 'info',
    textColor: '#93c5fd',
    iconColor: '#3b82f6',
  },
};

/** Single alert row */
function AlertItem({ alert, onAcknowledge }) {
  const config = SEVERITY_CONFIG[alert.severity] || SEVERITY_CONFIG.info;
  const timeAgo = formatTimeAgo(alert.createdAt);

  return (
    <Box
      sx={{
        display: 'flex',
        gap: 1.5,
        p: 1.5,
        borderRadius: 2,
        background: config.bg,
        border: `1px solid ${config.border}`,
        mb: 1,
        animation: 'slideIn 0.3s ease',
        '@keyframes slideIn': {
          from: { opacity: 0, transform: 'translateX(-8px)' },
          to:   { opacity: 1, transform: 'translateX(0)' },
        },
      }}
    >
      {/* Severity icon */}
      <Box sx={{ color: config.iconColor, mt: 0.25, flexShrink: 0 }}>
        {config.icon}
      </Box>

      {/* Content */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5, flexWrap: 'wrap' }}>
          <Chip
            label={alert.severity.toUpperCase()}
            color={config.chipColor}
            size="small"
            sx={{ fontWeight: 700, fontSize: '0.6rem', height: 18 }}
          />
          <Chip
            label={alert.type}
            size="small"
            variant="outlined"
            sx={{ fontSize: '0.6rem', height: 18, borderColor: 'rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.5)' }}
          />
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)', ml: 'auto' }}>
            {timeAgo}
          </Typography>
        </Box>
        <Typography
          variant="body2"
          sx={{ color: config.textColor, lineHeight: 1.4, fontWeight: 500, wordBreak: 'break-word' }}
        >
          {alert.message}
        </Typography>
        {alert.predictedDensity && (
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mt: 0.5 }}>
            Predicted density: {alert.predictedDensity}% in {alert.predictedInMinutes} min
          </Typography>
        )}
      </Box>

      {/* Dismiss button */}
      <IconButton
        size="small"
        onClick={() => onAcknowledge(alert._id)}
        sx={{ color: 'rgba(255,255,255,0.3)', alignSelf: 'flex-start', '&:hover': { color: '#fff' } }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

/** Relative time formatter */
function formatTimeAgo(dateString) {
  if (!dateString) return '';
  const diff = Date.now() - new Date(dateString).getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.floor(min / 60)}h ago`;
}

/**
 * AlertPanel
 * Props:
 *  - alerts: Alert[] — live array from useSocket
 *  - onAcknowledge: fn(id) — callback to dismiss alert
 *  - maxVisible: number — number of alerts to show before scrolling
 */
export default function AlertPanel({ alerts = [], onAcknowledge, maxVisible = 6 }) {
  const criticalCount = alerts.filter(a => a.severity === 'critical').length;
  const warningCount  = alerts.filter(a => a.severity === 'warning').length;
  const hasAlerts     = alerts.length > 0;

  return (
    <Box>
      {/* Panel header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <Box sx={{ color: hasAlerts ? '#ef4444' : 'rgba(255,255,255,0.4)' }}>
          {hasAlerts
            ? <NotificationsActiveIcon sx={{ animation: criticalCount > 0 ? 'ring 1s ease infinite' : 'none' }} />
            : <NotificationsNoneIcon />
          }
        </Box>
        <Typography variant="h6" fontWeight={700} sx={{ color: '#e2e8f0', flex: 1 }}>
          Live Alerts
        </Typography>
        <Stack direction="row" spacing={0.5}>
          {criticalCount > 0 && <Chip label={`${criticalCount} Critical`} color="error" size="small" sx={{ fontWeight: 700 }} />}
          {warningCount  > 0 && <Chip label={`${warningCount} Warning`}  color="warning" size="small" />}
        </Stack>
      </Box>

      {/* Alert list */}
      {hasAlerts ? (
        <Box
          sx={{
            maxHeight: 380,
            overflowY: 'auto',
            pr: 0.5,
            '&::-webkit-scrollbar': { width: 4 },
            '&::-webkit-scrollbar-track': { background: 'rgba(255,255,255,0.03)' },
            '&::-webkit-scrollbar-thumb': { background: 'rgba(255,255,255,0.15)', borderRadius: 2 },
          }}
        >
          {alerts.slice(0, maxVisible).map(alert => (
            <AlertItem key={alert._id} alert={alert} onAcknowledge={onAcknowledge} />
          ))}
          {alerts.length > maxVisible && (
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.35)', display: 'block', textAlign: 'center', mt: 1 }}>
              +{alerts.length - maxVisible} more alerts
            </Typography>
          )}
        </Box>
      ) : (
        <Box
          sx={{
            textAlign: 'center',
            py: 4,
            px: 2,
            border: '1px dashed rgba(255,255,255,0.1)',
            borderRadius: 2,
          }}
        >
          <NotificationsNoneIcon sx={{ fontSize: 40, color: 'rgba(255,255,255,0.15)', mb: 1, display: 'block', mx: 'auto' }} />
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.35)' }}>
            All clear — no active alerts
          </Typography>
        </Box>
      )}

      {/* CSS for notification ring animation */}
      <style>{`
        @keyframes ring {
          0%   { transform: rotate(0deg); }
          10%  { transform: rotate(14deg); }
          20%  { transform: rotate(-8deg); }
          30%  { transform: rotate(14deg); }
          40%  { transform: rotate(-4deg); }
          50%  { transform: rotate(10deg); }
          60%  { transform: rotate(0deg); }
          100% { transform: rotate(0deg); }
        }
      `}</style>
    </Box>
  );
}
