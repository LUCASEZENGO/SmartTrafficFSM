import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, RotateCcw, Zap, Activity, Clock, TrendingUp, Layers, AlertTriangle } from 'lucide-react';
import { useFSM, FSM_STATES } from '../context/FSMContext';
import Layout from '../components/Layout';
import TrafficIntersection from '../components/TrafficIntersection';

const StatCard = ({ icon: Icon, label, value, unit = '', color = 'primary', delay = 0 }) => {
  const colors = {
    primary: 'from-blue-600/20 to-blue-800/10 border-blue-500/20 text-blue-400',
    green: 'from-emerald-600/20 to-emerald-800/10 border-emerald-500/20 text-emerald-400',
    yellow: 'from-yellow-600/20 to-yellow-800/10 border-yellow-500/20 text-yellow-400',
    purple: 'from-purple-600/20 to-purple-800/10 border-purple-500/20 text-purple-400',
    red: 'from-red-600/20 to-red-800/10 border-red-500/20 text-red-400',
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      className={`glass-card bg-gradient-to-br ${colors[color]} border`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-text-muted mb-2">{label}</p>
          <p className="text-3xl font-bold text-text">{value}<span className="text-sm font-normal text-text-muted ml-1">{unit}</span></p>
        </div>
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br ${colors[color]} border`}>
          <Icon size={20} className={colors[color].split(' ')[3]} />
        </div>
      </div>
    </motion.div>
  );
};

const FSMStateCard = ({ stateId, state, isCurrent }) => {
  const signalColor = (s) => s === 'green' ? 'bg-emerald-500' : s === 'yellow' ? 'bg-yellow-500' : 'bg-red-500';
  return (
    <motion.div
      animate={{ scale: isCurrent ? 1 : 0.97, opacity: isCurrent ? 1 : 0.45 }}
      className={`rounded-xl p-3 border transition-all duration-300 ${isCurrent ? 'border-primary/60 bg-primary/10 shadow-lg shadow-primary/10' : 'border-border bg-surface/50'}`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className={`text-xs font-bold font-mono ${isCurrent ? 'text-primary' : 'text-text-muted'}`}>{stateId}</span>
        {isCurrent && <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />}
      </div>
      <p className="text-xs text-text-muted mb-2 leading-tight">{state.label}</p>
      <div className="flex gap-1.5">
        <span className="flex items-center gap-1 text-xs text-text-subtle">
          NS<span className={`w-2 h-2 rounded-full ${signalColor(state.ns)}`} />
        </span>
        <span className="flex items-center gap-1 text-xs text-text-subtle">
          EW<span className={`w-2 h-2 rounded-full ${signalColor(state.ew)}`} />
        </span>
      </div>
    </motion.div>
  );
};

const Dashboard = () => {
  const { currentState, currentStateId, timeLeft, isRunning, cycleCount, timings, transitionLog, speed, start, pause, reset, setSpeed } = useFSM();
  
  const density = useMemo(() => {
    const labels = ['Low', 'Moderate', 'High', 'Critical'];
    const idx = Math.min(Math.floor(cycleCount / 3), 3);
    return labels[idx];
  }, [cycleCount]);

  const signalBadge = (signal) => {
    if (signal === 'green') return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
    if (signal === 'yellow') return 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30';
    return 'bg-red-500/20 text-red-400 border border-red-500/30';
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">Traffic Control Dashboard</h1>
            <p className="text-text-muted mt-1 text-sm">Real-time Moore FSM — 4-Way Intersection Controller</p>
          </div>
          {/* Controls */}
          <div className="flex items-center gap-3">
            <select value={speed} onChange={e => setSpeed(Number(e.target.value))} className="input-field text-sm py-2 w-auto px-3">
              <option value={1}>1× Speed</option>
              <option value={2}>2× Speed</option>
              <option value={4}>4× Speed</option>
            </select>
            <button onClick={reset} className="p-2.5 glass rounded-xl border border-border text-text-muted hover:text-danger hover:border-danger transition-colors"><RotateCcw size={18} /></button>
            <button
              onClick={isRunning ? pause : start}
              className={`px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all ${isRunning ? 'bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/30' : 'btn-primary'}`}
            >
              {isRunning ? <><Pause size={18} />Pause</> : <><Play size={18} />Start FSM</>}
            </button>
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={Zap} label="Current State" value={currentStateId} color="primary" delay={0} />
          <StatCard icon={Clock} label="Time Remaining" value={timeLeft} unit="sec" color="green" delay={0.05} />
          <StatCard icon={Activity} label="Cycles Completed" value={cycleCount} color="purple" delay={0.1} />
          <StatCard icon={AlertTriangle} label="Traffic Density" value={density} color="yellow" delay={0.15} />
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Simulation Window */}
          <div className="xl:col-span-2 glass-card">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Layers size={18} className="text-primary" />
                <h2 className="font-bold text-lg text-text">Live Simulation</h2>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${signalBadge(currentState?.ns)}`}>NS: {currentState?.ns?.toUpperCase()}</span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${signalBadge(currentState?.ew)}`}>EW: {currentState?.ew?.toUpperCase()}</span>
              </div>
            </div>
            <TrafficIntersection />
          </div>

          {/* FSM State Panel */}
          <div className="glass-card flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={18} className="text-secondary" />
              <h2 className="font-bold text-lg text-text">FSM State Machine</h2>
            </div>

            {/* Current state info */}
            <div className="bg-gradient-to-r from-primary/10 to-secondary/5 rounded-xl p-4 border border-primary/20">
              <p className="text-xs text-text-muted uppercase font-semibold tracking-widest mb-1">Active State</p>
              <p className="text-2xl font-bold text-text">{currentStateId}</p>
              <p className="text-sm text-text-muted mt-0.5">{currentState?.name}</p>
              <div className="mt-3 bg-surface rounded-full h-2 overflow-hidden border border-border-subtle">
                <motion.div
                  className="h-full bg-gradient-to-r from-primary to-secondary rounded-full"
                  animate={{ width: `${(timeLeft / (currentStateId === 'S0' || currentStateId === 'S3' ? timings.green : currentStateId === 'S1' || currentStateId === 'S4' ? timings.yellow : timings.allRed)) * 100}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
              <p className="text-xs text-text-subtle mt-1">{timeLeft}s remaining</p>
            </div>

            {/* All states grid */}
            <div className="grid grid-cols-2 gap-2 flex-1">
              {Object.entries(FSM_STATES).map(([id, state]) => (
                <FSMStateCard key={id} stateId={id} state={state} isCurrent={id === currentStateId} />
              ))}
            </div>
          </div>
        </div>

        {/* Transition Log */}
        <div className="glass-card">
          <h2 className="font-bold mb-4 flex items-center gap-2 text-text"><Activity size={18} className="text-accent" />Transition Log</h2>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
            {transitionLog.length === 0 && (
              <p className="text-text-muted text-sm text-center py-6">Start the FSM to see transitions</p>
            )}
            {transitionLog.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-surface/50 hover:bg-surface border border-border-subtle transition-colors text-sm">
                <span className="font-mono text-xs text-text-muted">{new Date(entry.timestamp).toLocaleTimeString()}</span>
                <span className="font-bold text-primary">{entry.from}</span>
                <span className="text-text-subtle">→</span>
                <span className="font-bold text-secondary">{entry.to}</span>
                <span className="text-text-muted flex-1 text-xs">{FSM_STATES[entry.to]?.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
