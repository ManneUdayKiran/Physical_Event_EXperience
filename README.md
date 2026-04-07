# 🏟️ CrowdSync AI — Smart Stadium Crowd Intelligence System

> **Hackathon Project** | Real-time AI-powered crowd density monitoring, prediction, and smart routing for large venues.

---

## 🎯 What Is This?

CrowdSync AI monitors crowd density across a stadium in real-time, predicts congestion before it happens, and intelligently routes attendees to less-crowded areas — reducing waiting times and improving safety.

### Key Innovations
1. **Real-Time Heatmap**: SVG stadium layout with live color-coded zones (green → red)
2. **Predictive AI**: Weighted Moving Average + Linear Regression to forecast density 5 minutes ahead
3. **Smart Routing**: Dijkstra's algorithm with crowd-density-weighted edges — avoids congested zones
4. **Voice Alerts**: Web Speech API reads critical alerts aloud
5. **CrowdBot**: Rule-based chatbot answering crowd queries using live data ("Which gate is least crowded?")
6. **Event Phase Simulation**: Simulates pre-match, halftime, and full-time crowd patterns

---

## 🏗️ Architecture

```
┌─────────────────────┐     WebSocket      ┌──────────────────────────┐
│   React Frontend    │◄──────────────────►│   Node.js Backend        │
│   (Vite + MUI)      │  "crowdUpdate"     │   (Express + Socket.IO)  │
│                     │  "alert"           │                          │
│  AdminDashboard     │  "predictions"     │  simulationEngine.js     │
│  AttendeeView       │  "phaseChange"     │  predictionEngine.js     │
│  StadiumHeatmap     │                    │  routingEngine.js        │
│  LiveChart          │◄── REST API /api/  │                          │
│  RoutingPanel       │                    │  MongoDB (zones, alerts)  │
│  ChatBot            │                    └──────────────────────────┘
└─────────────────────┘
```

---

## 📁 Project Structure

```
Physical_Event_EXperience/
├── backend/
│   ├── server.js               # Express + Socket.IO entry
│   ├── routes/
│   │   ├── zones.js            # GET /api/zones, POST /api/zones/route
│   │   └── alerts.js           # GET /api/alerts, PATCH acknowledge
│   ├── controllers/
│   │   ├── zoneController.js
│   │   └── alertController.js
│   ├── models/
│   │   ├── Zone.js             # MongoDB zone schema
│   │   └── Alert.js            # MongoDB alert schema
│   ├── services/
│   │   ├── simulationEngine.js # Crowd simulation (Gaussian noise + phases)
│   │   ├── predictionEngine.js # WMA + Linear Regression forecasting
│   │   └── routingEngine.js    # Dijkstra's algorithm
│   └── sockets/
│       └── crowdSocket.js      # Socket.IO event handling
│
└── frontend/
    └── src/
        ├── components/
        │   ├── StadiumHeatmap.jsx  # SVG stadium with animated zones
        │   ├── ZoneCard.jsx        # Per-zone card with density bar
        │   ├── AlertPanel.jsx      # Real-time alert feed
        │   ├── LiveChart.jsx       # Recharts rolling line chart
        │   ├── RoutingPanel.jsx    # Dijkstra routing UI
        │   └── ChatBot.jsx         # AI crowd assistant
        ├── pages/
        │   ├── AdminDashboard.jsx  # Full operator command center
        │   └── AttendeeView.jsx    # Mobile-friendly fan app
        ├── hooks/
        │   └── useSocket.js        # Socket.IO React hook
        ├── services/
        │   └── api.js              # REST API client
        └── utils/
            ├── colorUtils.js       # Density → color mapping
            └── dijkstra.js         # Client-side routing
```

---

## 🚀 How to Run

### Prerequisites
- **Node.js** v18+ ([nodejs.org](https://nodejs.org))
- **MongoDB** (optional — app runs without it in simulation mode)

### Step 1: Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend (new terminal)
cd frontend
npm install
```

### Step 2: Start the Backend

```bash
cd backend
npm start
```

You should see:
```
✅ MongoDB connected (or: Running without MongoDB)
🚀 CrowdSync Server running on port 3001
📡 WebSocket ready on ws://localhost:3001
⏱️  Simulation loop started (2.5s ticks)
```

### Step 3: Start the Frontend

```bash
cd frontend
npm run dev
```

### Step 4: Open the App

| View | URL | Device |
|------|-----|--------|
| Admin Dashboard | http://localhost:5173/admin | Laptop/Monitor |
| Attendee View | http://localhost:5173/ | Mobile (or second window) |

---

## 🎬 Demo Script (2 Minutes)

**[0:00]** *Open Admin Dashboard on projector.*
> "This is CrowdSync — the AI brain of smart stadiums. This dashboard updates every 2.5 seconds with real crowd data from 10 zones."

**[0:20]** *Point to the heatmap.*
> "Green zones are safe. Red means overcrowded. Watch how the colors shift in real time — this is our Gaussian noise + event-phase simulation mimicking a real 90-minute match."

**[0:40]** *Wait for an alert to appear (or point to the alert panel).*
> "When a zone hits 80% capacity, our prediction engine triggers an alert. It uses Weighted Moving Average and Linear Regression — it can warn us 5 MINUTES BEFORE a zone becomes critical."

**[1:00]** *Use the Routing Panel — select North Entrance → South Stand.*
> "A steward opens the app and asks for the best route. Dijkstra's algorithm calculates the least-crowded path — avoiding bottlenecks. The heatmap highlights the route."

**[1:20]** *Ask the ChatBot: "Which gate is least crowded?"*
> "Fans can ask our CrowdBot in plain English. No app download needed — just a mobile browser."

**[1:45]** *Open Attendee View on mobile.*
> "This is what fans see on their phones. Live crowd levels, smart routing, and alerts — improving their experience and reducing congestion."

**[2:00]** *Wrap up.*
> "CrowdSync AI is a scalable system: connect to real CCTV + YOLO for production. The AI layer and routing logic work with any venue. Thank you!"

---

## 🔌 API Reference

### REST Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/zones` | All zone data |
| `GET` | `/api/zones/:id` | Single zone |
| `GET` | `/api/zones/predictions` | 5-min forecasts |
| `POST` | `/api/zones/route` | `{ from, to }` → optimal path |
| `GET` | `/api/alerts` | All alerts |
| `PATCH` | `/api/alerts/:id/acknowledge` | Dismiss alert |
| `POST` | `/api/alerts/manual` | Admin creates alert |
| `GET` | `/health` | Server health check |

### WebSocket Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `crowdUpdate` | Server → Client | `{ zones[], totalCount, totalCapacity, timestamp }` |
| `alert` | Server → Client | Alert document |
| `predictions` | Server → Client | Predictions array |
| `phaseChange` | Server → Client | `{ phase: string }` |
| `requestRoute` | Client → Server | `{ from, to }` |
| `routeResult` | Server → Client | Route result object |
| `acknowledgeAlert` | Client → Server | `{ alertId }` |

---

## 🧠 AI/Algorithm Details

### Congestion Prediction
- **Algorithm**: Weighted Moving Average (WMA) + Linear Regression trend slope
- **Input**: Last 20 density readings per zone
- **Output**: Predicted density in 5 minutes + trend label (rising/stable/falling)
- **Alert trigger**: Current < 80% but predicted ≥ 80% with "rising" or "rapid-rise" trend

### Smart Routing (Dijkstra)
- **Graph**: 10 nodes (zones), bidirectional edges
- **Edge weight**: `BASE_COST(10) + destinationDensity × 0.8`
- **Result**: Least-congested path + recommendation message
- **Dynamic**: Weights recalculate on every route request using live data

### Simulation Engine
- **Phases**: Pre-match → 1st Half → Halftime → 2nd Half → Full Time
- **Noise**: Gaussian noise (Box-Muller transform)
- **Inertia**: 80% old value + 20% new target (smooth drift)
- **Spike events**: Random 5% chance/tick, affects one concourse/facility for 4–12 ticks

---

## 🏆 Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + Vite |
| UI | Material UI (MUI) v5 |
| Charts | Recharts |
| Frontend Socket | Socket.IO Client |
| Backend | Node.js + Express |
| Real-Time | Socket.IO |
| Database | MongoDB + Mongoose |
| Routing | Dijkstra's Algorithm |
| Prediction | WMA + Linear Regression |
| Voice | Web Speech API |

---

*Built with ❤️ for the hackathon. Ready to connect to real camera feeds.*
