import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { ThemeProvider, createTheme, CssBaseline, Box, Chip } from '@mui/material';
import AdminDashboard from './pages/AdminDashboard';
import AttendeeView from './pages/AttendeeView';

// ── Dark theme ────────────────────────────────────────────────
const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#38bdf8' },
    secondary: { main: '#a78bfa' },
    error: { main: '#ef4444' },
    warning: { main: '#f59e0b' },
    success: { main: '#22c55e' },
    background: {
      default: '#050914',
      paper: '#0a1428',
    },
  },
  typography: {
    fontFamily: '"Inter", "Space Grotesk", sans-serif',
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { fontFamily: '"Inter", sans-serif' },
      },
    },
  },
  shape: { borderRadius: 12 },
});

// ── Navigation bar (minimal) ─────────────────────────────────
function NavBar() {
  return (
    <Box
      sx={{
        position: 'fixed',
        bottom: 16,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        display: 'flex',
        gap: 1,
        p: 0.75,
        borderRadius: 3,
        background: 'rgba(10,20,40,0.85)',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.1)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
      }}
    >
      {[
        { to: '/admin', label: '🖥️ Admin' },
        { to: '/',      label: '📱 Attendee' },
      ].map(({ to, label }) => (
        <NavLink key={to} to={to} style={{ textDecoration: 'none' }}>
          {({ isActive }) => (
            <Chip
              label={label}
              sx={{
                fontWeight: isActive ? 700 : 500,
                background: isActive ? 'rgba(56,189,248,0.2)' : 'transparent',
                border: isActive ? '1.5px solid rgba(56,189,248,0.5)' : '1px solid transparent',
                color: isActive ? '#38bdf8' : 'rgba(255,255,255,0.5)',
                cursor: 'pointer',
                '&:hover': { background: 'rgba(56,189,248,0.1)', color: '#38bdf8' },
                transition: 'all 0.2s ease',
              }}
            />
          )}
        </NavLink>
      ))}
    </Box>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <NavBar />
        <Routes>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/"     element={<AttendeeView />} />
          <Route path="*"     element={<Navigate to="/admin" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
