const mongoose = require('mongoose');

/**
 * Zone Model
 * Represents a physical section of the stadium (e.g., Zone A = North Stand)
 * Tracks current density, capacity, and historical trend data
 */
const zoneSchema = new mongoose.Schema({
  // Unique identifier for the zone (e.g., "A", "B", "entrance-north")
  zoneId: {
    type: String,
    required: true,
    unique: true,
  },

  // Human-readable name
  name: {
    type: String,
    required: true,
  },

  // Current number of people in the zone
  currentCount: {
    type: Number,
    default: 0,
  },

  // Maximum capacity of the zone
  maxCapacity: {
    type: Number,
    required: true,
  },

  // Computed density as percentage (0–100)
  densityPercent: {
    type: Number,
    default: 0,
  },

  // Last 10 density readings for trend analysis (moving average)
  densityHistory: {
    type: [Number],
    default: [],
  },

  // Zone type for routing graph — determines neighbor edges
  type: {
    type: String,
    enum: ['entrance', 'concourse', 'stand', 'exit', 'facility'],
    default: 'concourse',
  },

  // Approximate XY position on the stadium SVG (for heatmap rendering)
  position: {
    x: { type: Number, default: 0 },
    y: { type: Number, default: 0 },
    width: { type: Number, default: 100 },
    height: { type: Number, default: 80 },
  },

  // Adjacent zones for routing graph
  neighbors: {
    type: [String],
    default: [],
  },

  // Status flag
  status: {
    type: String,
    enum: ['normal', 'warning', 'critical'],
    default: 'normal',
  },

  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Pre-save hook: auto-compute densityPercent from count/capacity
zoneSchema.pre('save', function (next) {
  if (this.maxCapacity > 0) {
    this.densityPercent = Math.round((this.currentCount / this.maxCapacity) * 100);
  }
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Zone', zoneSchema);
