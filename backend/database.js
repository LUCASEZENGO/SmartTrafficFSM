const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'traffic.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Create Tables ───────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullname TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operator',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS traffic_states (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state_name TEXT NOT NULL,
    duration INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS simulation_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    current_state TEXT NOT NULL,
    next_state TEXT NOT NULL,
    transition_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS vehicle_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lane TEXT NOT NULL,
    vehicle_type TEXT NOT NULL,
    vehicle_count INTEGER NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    report_type TEXT NOT NULL,
    generated_by INTEGER NOT NULL,
    generated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (generated_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    ai_mode INTEGER DEFAULT 0,
    adaptive_timing INTEGER DEFAULT 0,
    emergency_priority INTEGER DEFAULT 0,
    notifications INTEGER DEFAULT 1,
    green_duration INTEGER DEFAULT 10,
    yellow_duration INTEGER DEFAULT 3,
    all_red_duration INTEGER DEFAULT 1,
    simulation_speed INTEGER DEFAULT 1,
    vehicle_rate INTEGER DEFAULT 3,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// ─── Seed default data ───────────────────────────────────────────
function seedAdmin() {
  const row = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@smarttraffic.io');
  if (!row) {
    const hashed = bcrypt.hashSync('admin123', 12);
    db.prepare('INSERT INTO users (fullname, email, password, role) VALUES (?, ?, ?, ?)').run(
      'System Admin', 'admin@smarttraffic.io', hashed, 'admin'
    );
    console.log('✅ Default admin seeded: admin@smarttraffic.io / admin123');
  }
}

function seedSettings() {
  const row = db.prepare('SELECT id FROM settings WHERE id = 1').get();
  if (!row) {
    db.prepare('INSERT INTO settings (id) VALUES (1)').run();
    console.log('✅ Default settings initialized');
  }
}

// ─── Prepared statements ─────────────────────────────────────────
const stmts = {
  // Users
  findUserByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
  findUserById: db.prepare('SELECT id, fullname, email, role, created_at FROM users WHERE id = ?'),
  createUser: db.prepare('INSERT INTO users (fullname, email, password, role) VALUES (@fullname, @email, @password, @role)'),
  getAllUsers: db.prepare('SELECT id, fullname, email, role, created_at FROM users ORDER BY created_at DESC'),
  deleteUser: db.prepare('DELETE FROM users WHERE id = ?'),
  countUsers: db.prepare('SELECT COUNT(*) as count FROM users'),

  // Simulation logs
  createTransitionLog: db.prepare('INSERT INTO simulation_logs (current_state, next_state) VALUES (@currentState, @nextState)'),
  getTransitionLogs: db.prepare('SELECT * FROM simulation_logs ORDER BY created_at DESC LIMIT 100'),

  // Vehicle logs
  createVehicleLog: db.prepare('INSERT INTO vehicle_logs (lane, vehicle_type, vehicle_count) VALUES (@lane, @vehicleType, @vehicleCount)'),
  getVehicleLogs: db.prepare('SELECT * FROM vehicle_logs ORDER BY timestamp DESC LIMIT 200'),

  // Traffic states
  createTrafficState: db.prepare('INSERT INTO traffic_states (state_name, duration) VALUES (@stateName, @duration)'),
  getTrafficStates: db.prepare('SELECT * FROM traffic_states ORDER BY created_at DESC'),

  // Reports
  createReport: db.prepare('INSERT INTO reports (report_type, generated_by) VALUES (@reportType, @generatedBy)'),
  getReports: db.prepare(`
    SELECT r.*, u.fullname, u.email 
    FROM reports r 
    LEFT JOIN users u ON r.generated_by = u.id 
    ORDER BY r.generated_at DESC LIMIT 50
  `),

  // Analytics
  totalVehicles: db.prepare('SELECT COALESCE(SUM(vehicle_count), 0) as total FROM vehicle_logs'),
  totalTransitions: db.prepare('SELECT COUNT(*) as count FROM simulation_logs'),
  totalReports: db.prepare('SELECT COUNT(*) as count FROM reports'),

  // Settings
  getSettings: db.prepare('SELECT * FROM settings WHERE id = 1'),
  updateSettings: db.prepare(`
    UPDATE settings SET 
      ai_mode = @ai_mode,
      adaptive_timing = @adaptive_timing,
      emergency_priority = @emergency_priority,
      notifications = @notifications,
      green_duration = @green_duration,
      yellow_duration = @yellow_duration,
      all_red_duration = @all_red_duration,
      simulation_speed = @simulation_speed,
      vehicle_rate = @vehicle_rate,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = 1
  `),
};

module.exports = { db, stmts, seedAdmin, seedSettings };
