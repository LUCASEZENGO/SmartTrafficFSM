require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { stmts, seedAdmin, seedSettings } = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'smarttraffic_jwt_secret_2026';

// ── Middleware ──────────────────────────────────────────────────
app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:3000'], credentials: true }));
app.use(express.json());
app.use(morgan('dev'));

// ── Auth Helpers ────────────────────────────────────────────────
const signToken = (user) => jwt.sign(
  { id: user.id, email: user.email, role: user.role },
  JWT_SECRET,
  { expiresIn: '7d' }
);

const authenticate = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ message: 'Unauthorized' });
  try {
    req.user = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admin access required' });
  next();
};

// ── Auth Routes ──────────────────────────────────────────────────
// POST /api/auth/register
app.post('/api/auth/register', (req, res) => {
  try {
    const { fullname, email, password, role = 'operator' } = req.body;
    if (!fullname || !email || !password) return res.status(400).json({ message: 'All fields required' });

    const exists = stmts.findUserByEmail.get(email);
    if (exists) return res.status(409).json({ message: 'Email already registered' });

    const hashed = bcrypt.hashSync(password, 12);
    const result = stmts.createUser.run({ fullname, email, password: hashed, role: role === 'admin' ? 'admin' : 'operator' });
    const user = stmts.findUserById.get(result.lastInsertRowid);

    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });

    const user = stmts.findUserByEmail.get(email);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const { password: _, ...safeUser } = user;
    res.json({ token: signToken(safeUser), user: safeUser });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/auth/me
app.get('/api/auth/me', authenticate, (req, res) => {
  const user = stmts.findUserById.get(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ user });
});

// ── User Management (Admin) ──────────────────────────────────────
app.get('/api/users', authenticate, requireAdmin, (req, res) => {
  res.json({ users: stmts.getAllUsers.all() });
});

app.delete('/api/users/:id', authenticate, requireAdmin, (req, res) => {
  const result = stmts.deleteUser.run(parseInt(req.params.id));
  if (!result.changes) return res.status(404).json({ message: 'User not found' });
  res.json({ message: 'User deleted' });
});

// ── Simulation Logs ──────────────────────────────────────────────
app.post('/api/logs/transition', authenticate, (req, res) => {
  try {
    const { currentState, nextState } = req.body;
    const result = stmts.createTransitionLog.run({ currentState, nextState });
    res.status(201).json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/logs/transitions', authenticate, (req, res) => {
  res.json({ logs: stmts.getTransitionLogs.all() });
});

app.post('/api/logs/vehicle', authenticate, (req, res) => {
  try {
    const { lane, vehicleType, vehicleCount } = req.body;
    const result = stmts.createVehicleLog.run({ lane, vehicleType, vehicleCount });
    res.status(201).json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/logs/vehicles', authenticate, (req, res) => {
  res.json({ logs: stmts.getVehicleLogs.all() });
});

// ── Traffic States ───────────────────────────────────────────────
app.get('/api/states', authenticate, (req, res) => {
  res.json({ states: stmts.getTrafficStates.all() });
});

app.post('/api/states', authenticate, requireAdmin, (req, res) => {
  try {
    const { stateName, duration } = req.body;
    const result = stmts.createTrafficState.run({ stateName, duration });
    res.status(201).json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ── Reports ──────────────────────────────────────────────────────
app.post('/api/reports', authenticate, (req, res) => {
  try {
    const { reportType } = req.body;
    const result = stmts.createReport.run({ reportType, generatedBy: req.user.id });
    res.status(201).json({ id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/reports', authenticate, (req, res) => {
  res.json({ reports: stmts.getReports.all() });
});

// ── Analytics ────────────────────────────────────────────────────
app.get('/api/analytics/summary', authenticate, (req, res) => {
  const totalVehicles = stmts.totalVehicles.get().total;
  const totalTransitions = stmts.totalTransitions.get().count;
  const totalReports = stmts.totalReports.get().count;
  const totalUsers = stmts.countUsers.get().count;
  res.json({ totalVehicles, totalTransitions, totalReports, totalUsers });
});

// ── Settings ─────────────────────────────────────────────────────
app.get('/api/settings', authenticate, (req, res) => {
  res.json({ settings: stmts.getSettings.get() });
});

app.post('/api/settings', authenticate, requireAdmin, (req, res) => {
  try {
    const { 
      ai_mode, adaptive_timing, emergency_priority, notifications,
      green_duration, yellow_duration, all_red_duration,
      simulation_speed, vehicle_rate 
    } = req.body;
    
    stmts.updateSettings.run({
      ai_mode: ai_mode ? 1 : 0,
      adaptive_timing: adaptive_timing ? 1 : 0,
      emergency_priority: emergency_priority ? 1 : 0,
      notifications: notifications ? 1 : 0,
      green_duration,
      yellow_duration,
      all_red_duration,
      simulation_speed,
      vehicle_rate
    });
    
    res.json({ message: 'Settings updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── CV / detect proxy (Python service) ───────────────────────────
const CV_SERVICE_URL = process.env.CV_SERVICE_URL || 'http://localhost:8001';

app.post('/api/cv/detect', authenticate, async (req, res) => {
  try {
    const controller = new AbortController();
    const kill = setTimeout(() => controller.abort(), 4000);
    const r = await fetch(`${CV_SERVICE_URL}/detect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body || {}),
      signal: controller.signal,
    });
    clearTimeout(kill);
    if (!r.ok) throw new Error(`CV HTTP ${r.status}`);
    const data = await r.json();
    return res.json(data);
  } catch (e) {
    console.error('CV proxy:', e.message);
    return res.json({
      fallback: true,
      ns_density: 0.35,
      ew_density: 0.35,
      emergency: false,
      emergency_lane: null,
      source: 'node_fallback',
    });
  }
});

// ── Health Check ─────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Start Server ─────────────────────────────────────────────────
seedAdmin();
seedSettings();
app.listen(PORT, () => {
  console.log(`🚦 SmartTraffic API running → http://localhost:${PORT}`);
  console.log(`   Default admin: admin@smarttraffic.io / admin123`);
  console.log(`   CV proxy → ${CV_SERVICE_URL} (start cv-service or set CV_SERVICE_URL)`);
});
