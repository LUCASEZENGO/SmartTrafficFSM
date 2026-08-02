import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area
} from 'recharts';
import { BarChart3, TrendingUp, Activity, Clock, Car } from 'lucide-react';
import { useFSM, FSM_STATES } from '../context/FSMContext';
import Layout from '../components/Layout';

const COLORS = ['#3b82f6', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl px-4 py-3 border border-border text-sm shadow-2xl">
      <p className="text-text-muted mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-semibold">{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

const Analytics = () => {
  const { transitionLog, cycleCount, timings, currentStateId } = useFSM();
  const [vehicleData, setVehicleData] = useState([]);
  const [densityData, setDensityData] = useState([]);
  const [waitTimeData, setWaitTimeData] = useState([]);
  const tickRef = useRef(0);

  const [summary, setSummary] = useState({ totalVehicles: 0, totalTransitions: 0, totalReports: 0, totalUsers: 0 });
  const [dbTransitions, setDbTransitions] = useState([]);

  // Fetch real data from backend
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [summaryRes, logsRes] = await Promise.all([
          axios.get('/api/analytics/summary'),
          axios.get('/api/logs/transitions')
        ]);
        setSummary(summaryRes.data);
        setDbTransitions(logsRes.data.logs);
      } catch (err) {
        console.error('Failed to fetch analytics data:', err);
      }
    };
    fetchData();
    const interval = setInterval(fetchData, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [cycleCount]);

  // Generate chart data based on real or simulated values
  useEffect(() => {
    const now = new Date();
    // ... rest of the mock data generation for charts stays for now as backend doesn't have time-series yet
    const base = Array.from({ length: 12 }, (_, i) => {
      const t = new Date(now - (11 - i) * 10000);
      return {
        time: t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        north: Math.floor(Math.random() * 18) + 2,
        south: Math.floor(Math.random() * 18) + 2,
        east:  Math.floor(Math.random() * 18) + 2,
        west:  Math.floor(Math.random() * 18) + 2,
      };
    });
    setVehicleData(base);

    const density = Array.from({ length: 12 }, (_, i) => {
      const t = new Date(now - (11 - i) * 10000);
      return {
        time: t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        density: Math.floor(Math.random() * 60) + 20,
        throughput: Math.floor(Math.random() * 40) + 15,
      };
    });
    setDensityData(density);

    const waitTime = Object.keys(FSM_STATES).map(stateId => ({
      state: stateId,
      avgWait: stateId === 'S0' || stateId === 'S3' ? timings.green : stateId === 'S1' || stateId === 'S4' ? timings.yellow : timings.allRed,
      efficiency: stateId === 'S0' || stateId === 'S3' ? 88 : stateId === 'S1' || stateId === 'S4' ? 60 : 95,
    }));
    setWaitTimeData(waitTime);
  }, [cycleCount, timings]);

  // Live updates
  useEffect(() => {
    const interval = setInterval(() => {
      tickRef.current += 1;
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      setVehicleData(prev => [...prev.slice(-23), {
        time: timeStr,
        north: Math.floor(Math.random() * 18) + 2,
        south: Math.floor(Math.random() * 18) + 2,
        east:  Math.floor(Math.random() * 18) + 2,
        west:  Math.floor(Math.random() * 18) + 2,
      }]);

      setDensityData(prev => [...prev.slice(-23), {
        time: timeStr,
        density: Math.floor(Math.random() * 60) + 20,
        throughput: Math.floor(Math.random() * 40) + 15,
      }]);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // State distribution from database transitions
  const stateDistribution = Object.keys(FSM_STATES).map(id => ({
    name: id,
    value: dbTransitions.filter(t => t.next_state === id).length || 0,
    label: FSM_STATES[id].label,
  })).map(s => s.value === 0 ? { ...s, value: 1 } : s); // Ensure at least 1 for pie visibility if empty

  const totalVehicles = vehicleData.reduce((s, d) => s + d.north + d.south + d.east + d.west, 0);
  const avgDensity = densityData.length ? Math.round(densityData.reduce((s, d) => s + d.density, 0) / densityData.length) : 0;
  const peakWait = Math.max(timings.green, timings.yellow);

  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Analytics & Reports</h1>
          <p className="text-text-muted mt-1 text-sm">Real-time traffic performance metrics and signal analysis</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Car, label: 'Total Vehicles', value: summary.totalVehicles, color: 'text-blue-500', bg: 'from-blue-500/10 to-blue-600/5 border-blue-500/20' },
            { icon: Activity, label: 'Avg Density', value: `${avgDensity}%`, color: 'text-emerald-500', bg: 'from-emerald-500/10 to-emerald-600/5 border-emerald-500/20' },
            { icon: Clock, label: 'Peak Wait', value: `${peakWait}s`, color: 'text-yellow-500', bg: 'from-yellow-500/10 to-yellow-600/5 border-yellow-500/20' },
            { icon: TrendingUp, label: 'FSM Cycles', value: summary.totalTransitions || cycleCount, color: 'text-purple-500', bg: 'from-purple-500/10 to-purple-600/5 border-purple-500/20' },
          ].map((c, i) => (
            <motion.div key={c.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className={`glass-card bg-gradient-to-br ${c.bg} border`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-text-muted mb-2">{c.label}</p>
                  <p className="text-3xl font-bold text-text">{c.value}</p>
                </div>
                <c.icon size={20} className={c.color} />
              </div>
            </motion.div>
          ))}
        </div>

        {/* Vehicle Flow Chart */}
        <div className="glass-card">
          <h2 className="font-bold text-lg mb-6 flex items-center gap-2 text-text"><BarChart3 size={18} className="text-primary" />Vehicle Flow Per Lane (Live)</h2>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={vehicleData.slice(-12)} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
              <defs>
                {['north', 'south', 'east', 'west'].map((lane, i) => (
                  <linearGradient key={lane} id={`grad-${lane}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS[i]} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={COLORS[i]} stopOpacity={0.0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
              <XAxis dataKey="time" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} />
              <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '16px' }} />
              {['north', 'south', 'east', 'west'].map((lane, i) => (
                <Area key={lane} type="monotone" dataKey={lane} name={`${lane.charAt(0).toUpperCase() + lane.slice(1)}`} stroke={COLORS[i]} fill={`url(#grad-${lane})`} strokeWidth={2} dot={false} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Two charts side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Traffic Density vs Throughput */}
          <div className="glass-card">
            <h2 className="font-bold mb-6 flex items-center gap-2 text-text"><Activity size={18} className="text-secondary" />Density vs Throughput</h2>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={densityData.slice(-10)} margin={{ top: 0, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
                <XAxis dataKey="time" tick={{ fill: 'var(--color-text-muted)', fontSize: 9 }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '12px' }} />
                <Line type="monotone" dataKey="density" stroke="#6366f1" strokeWidth={2} dot={false} name="Density %" />
                <Line type="monotone" dataKey="throughput" stroke="#10b981" strokeWidth={2} dot={false} name="Throughput" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* State Distribution Pie */}
          <div className="glass-card">
            <h2 className="font-bold mb-6 flex items-center gap-2 text-text"><TrendingUp size={18} className="text-accent" />FSM State Distribution</h2>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={stateDistribution} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                  {stateDistribution.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} opacity={0.85} />
                  ))}
                </Pie>
                <Tooltip content={({ active, payload }) => active && payload?.length ? (
                  <div className="glass rounded-xl px-3 py-2 border border-border text-xs">
                    <p className="font-bold text-text">{payload[0].payload.name}</p>
                    <p className="text-text-muted">{payload[0].payload.label}</p>
                    <p className="text-primary">Count: {payload[0].value}</p>
                  </div>
                ) : null} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Signal Performance Table */}
        <div className="glass-card">
          <h2 className="font-bold mb-4 flex items-center gap-2 text-text"><Clock size={18} className="text-warning" />Signal Performance Report</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-text-muted uppercase tracking-widest border-b border-border">
                  <th className="pb-3 text-left">State</th>
                  <th className="pb-3 text-left">Description</th>
                  <th className="pb-3 text-left">NS Signal</th>
                  <th className="pb-3 text-left">EW Signal</th>
                  <th className="pb-3 text-left">Duration</th>
                  <th className="pb-3 text-left">Efficiency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {waitTimeData.map((row, i) => {
                  const state = FSM_STATES[row.state];
                  const sigBadge = (s) => s === 'green' ? 'text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full' : s === 'yellow' ? 'text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded-full' : 'text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full';
                  return (
                    <tr key={row.state} className={`hover:bg-surface/50 transition-colors ${currentStateId === row.state ? 'bg-primary/5' : ''}`}>
                      <td className="py-3 font-bold font-mono text-primary">{row.state}</td>
                      <td className="py-3 text-text-muted">{state?.label}</td>
                      <td className="py-3"><span className={sigBadge(state?.ns)}>{state?.ns}</span></td>
                      <td className="py-3"><span className={sigBadge(state?.ew)}>{state?.ew}</span></td>
                      <td className="py-3 text-text-muted">{row.avgWait}s</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 bg-surface rounded-full overflow-hidden border border-border-subtle">
                            <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full" style={{ width: `${row.efficiency}%` }} />
                          </div>
                          <span className="text-xs text-text-muted">{row.efficiency}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Analytics;
