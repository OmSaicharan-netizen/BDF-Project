const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const riderRoutes = require('./routes/riderRoutes');
const deliveryRoutes = require('./routes/deliveryRoutes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure DB connection is established in serverless environments where server.js is not the entry point
app.use('/api', async (req, res, next) => {
  if (mongoose.connection.readyState === 1 || !process.env.MONGO_URI) {
    return next();
  }
  try {
    await connectDB({ exitOnFailure: false });
    return next();
  } catch (err) {
    return next(err);
  }
});

app.get('/api', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'Delivery Route Planner API (LG-3)',
    health: '/health',
    endpoints: {
      auth: '/api/auth/register, /api/auth/login',
      riders: '/api/riders',
      deliveries: '/api/deliveries',
      assign: 'PATCH /api/deliveries/:id/assign',
    },
  });
});

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'delivery-route-planner',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/riders', riderRoutes);
app.use('/api/deliveries', deliveryRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;
