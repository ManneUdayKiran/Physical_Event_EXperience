/**
 * useSocket.js
 * ─────────────────────────────────────────────────────────────
 * Custom React hook for managing the Socket.IO connection.
 *
 * Handles:
 *  - Connection lifecycle (connect/disconnect)
 *  - Receiving: crowdUpdate, alert, predictions, phaseChange
 *  - Sending: requestRoute, acknowledgeAlert
 *  - Reconnection with exponential backoff
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = 'http://localhost:3001';

export function useSocket() {
  const socketRef = useRef(null);

  // Connection state
  const [connected, setConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);

  // Live data state
  const [zones, setZones] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [routeResult, setRouteResult] = useState(null);
  const [crowdSummary, setCrowdSummary] = useState({
    totalCount: 0,
    totalCapacity: 0,
    timestamp: null,
  });
  const [simulationPhase, setSimulationPhase] = useState('Pre-Match');

  // ── Initialize socket connection ────────────────────────
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;

    // ── Connection events ─────────────────────────────────
    socket.on('connect', () => {
      console.log('✅ Socket connected:', socket.id);
      setConnected(true);
      setConnectionError(null);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      setConnected(false);
    });

    socket.on('connect_error', (err) => {
      console.error('🔴 Socket connection error:', err.message);
      setConnectionError(err.message);
      setConnected(false);
    });

    // ── Real-time crowd update (every 2.5s) ───────────────
    socket.on('crowdUpdate', (data) => {
      if (data.zones) {
        setZones(data.zones);
        setCrowdSummary({
          totalCount: data.totalCount,
          totalCapacity: data.totalCapacity,
          timestamp: data.timestamp,
        });
      }
    });

    // ── Alert events ──────────────────────────────────────
    socket.on('alert', (alert) => {
      setAlerts(prev => {
        // Avoid duplicates by ID
        const exists = prev.find(a => a._id === alert._id);
        if (exists) return prev;
        // Keep only last 30 alerts in UI state
        return [alert, ...prev].slice(0, 30);
      });

      // Voice alert (Web Speech API) for critical alerts
      if (alert.severity === 'critical' && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(
          `Critical alert: ${alert.message.replace(/[🚨⚠️🔴]/g, '')}`
        );
        utterance.rate = 0.9;
        utterance.volume = 0.7;
        window.speechSynthesis.speak(utterance);
      }
    });

    // ── Load existing unacknowledged alerts ───────────────
    socket.on('existingAlerts', (existingAlerts) => {
      setAlerts(existingAlerts);
    });

    // ── Alert acknowledged by any admin client ────────────
    socket.on('alertAcknowledged', ({ alertId }) => {
      setAlerts(prev => prev.filter(a => a._id !== alertId));
    });

    // ── Prediction updates ────────────────────────────────
    socket.on('predictions', (preds) => {
      setPredictions(preds);
    });

    // ── Phase change ──────────────────────────────────────
    socket.on('phaseChange', ({ phase }) => {
      setSimulationPhase(phase);
    });

    // ── Route result ──────────────────────────────────────
    socket.on('routeResult', (result) => {
      setRouteResult(result);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // ── Imperative actions ──────────────────────────────────

  /** Request a route between two zones */
  const requestRoute = useCallback((from, to) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('requestRoute', { from, to });
    }
  }, []);

  /** Acknowledge an alert by ID */
  const acknowledgeAlert = useCallback((alertId) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('acknowledgeAlert', { alertId });
    }
    // Optimistically remove from local state
    setAlerts(prev => prev.filter(a => a._id !== alertId));
  }, []);

  return {
    // Connection
    connected,
    connectionError,

    // Live data
    zones,
    alerts,
    predictions,
    routeResult,
    crowdSummary,
    simulationPhase,

    // Actions
    requestRoute,
    acknowledgeAlert,
    setRouteResult,
  };
}
