import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Play, Pause, RotateCcw, Zap, Activity, Clock, TrendingUp,
  Gauge, ArrowRightLeft, Timer, CircleDot
} from 'lucide-react';
import { useFSM, FSM_STATES } from '../context/FSMContext';
import Layout from '../components/Layout';
import TrafficIntersection from '../components/TrafficIntersection';

const Simulation = () => {
  const {
    currentState, currentStateId, timeLeft, isRunning,
    cycleCount, timings, transitionLog, speed, aiSettings,
    start, pause, reset, setSpeed, TRANSITIONS
  } = useFSM();

  const totalCycleTime = 2 * (timings.green + timings.yellow + timings.allRed);

  const getStateDuration = (stateId) => {
    if (stateId === 'S0' || stateId === 'S3') return timings.green;
    if (stateId === 'S1' || stateId === 'S4') return timings.yellow;
    return timings.allRed;
  };

  const progress = useMemo(() => {
    const dur = getStateDuration(currentStateId);
    return dur > 0 ? ((dur - timeLeft) / dur) * 100 : 0;
  }, [currentStateId, timeLeft, timings]);

  const signalBadge = (signal) => {
    if (signal === 'green') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    if (signal === 'yellow') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    return 'bg-red-500/20 text-red-400 border-red-500/30';
  };

  const signalDot = (signal) => {
    if (signal === 'green') return 'bg-emerald-500 shadow-emerald-500/50';
    if (signal === 'yellow') return 'bg-yellow-500 shadow-yellow-500/50';
    return 'bg-red-500 shadow-red-500/50';
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header & Controls */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              Traffic Simulation
            </h1>
            <p className="text-text-muted mt-1 text-sm">
              Real-time Moore FSM intersection simulation with vehicle queuing
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Speed selector */}
            <div className="flex items-center gap-1 glass rounded-xl px-1 py-1 border border-border">
              {[1, 2, 4].map(s => (
                <button
                  key={s}
                  onClick={() => setSpeed(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    speed === s
                      ? 'bg-primary text-white shadow-lg shadow-primary/30'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            <button
              onClick={reset}
              className="p-2.5 glass rounded-xl border border-border text-text-muted hover:text-danger hover:border-danger/30 transition-all"
              title="Reset Simulation"
            >
              <RotateCcw size={18} />
            </button>

            <button
              onClick={isRunning ? pause : start}
              className={`px-6 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-all ${
                isRunning
                  ? 'bg-yellow-500/20 border border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/30'
                  : 'btn-primary'
              }`}
            >
              {isRunning ? <><Pause size={18} />Pause</> : <><Play size={18} />Start</>}
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card !p-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                <CircleDot size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">State</p>
                <p className="text-lg font-bold text-text">{currentStateId}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <Timer size={18} className="text-emerald-400" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">Countdown</p>
                <p className="text-lg font-bold text-text">{timeLeft}<span className="text-xs text-text-muted ml-0.5">s</span></p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
                <Activity size={18} className="text-purple-400" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">Cycles</p>
                <p className="text-lg font-bold text-text">{cycleCount}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
                <Gauge size={18} className="text-yellow-400" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">Speed</p>
                <p className="text-lg font-bold text-text">{speed}×</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full shadow-lg ${signalDot(currentState?.ns)}`} />
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">NS Signal</p>
                <p className={`text-sm font-bold capitalize ${
                  currentState?.ns === 'green' ? 'text-emerald-400' :
                  currentState?.ns === 'yellow' ? 'text-yellow-400' : 'text-red-400'
                }`}>{currentState?.ns}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full shadow-lg ${signalDot(currentState?.ew)}`} />
              <div>
                <p className="text-[10px] uppercase tracking-widest text-text-muted font-semibold">EW Signal</p>
                <p className={`text-sm font-bold capitalize ${
                  currentState?.ew === 'green' ? 'text-emerald-400' :
                  currentState?.ew === 'yellow' ? 'text-yellow-400' : 'text-red-400'
                }`}>{currentState?.ew}</p>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="mt-4 bg-surface rounded-full h-1.5 overflow-hidden border border-border-subtle">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-accent"
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3, ease: 'linear' }}
            />
          </div>
        </motion.div>

        {/* Main Grid: Canvas + FSM Diagram */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Simulation Canvas */}
          <div className="xl:col-span-2 glass-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-lg flex items-center gap-2 text-text">
                <Zap size={18} className="text-primary" />
                Live Intersection
              </h2>
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${signalBadge(currentState?.ns)}`}>
                  NS: {currentState?.ns?.toUpperCase()}
                </span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${signalBadge(currentState?.ew)}`}>
                  EW: {currentState?.ew?.toUpperCase()}
                </span>
              </div>
            </div>
            <div className="relative">
              <TrafficIntersection />
              
              {/* AI Overlay */}
              {aiSettings?.aiMode && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 pointer-events-none border-2 border-accent/20 rounded-lg overflow-hidden"
                >
                  <div className="absolute top-4 left-4 flex items-center gap-2 bg-accent/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-accent/30">
                    <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                    <span className="text-[10px] font-bold text-accent uppercase tracking-wider">AI CV ACTIVE</span>
                  </div>
                  
                  {/* Scanning lines effect */}
                  <div className="absolute inset-0 opacity-10 bg-[linear-gradient(rgba(14,165,233,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(14,165,233,0.1)_1px,transparent_1px)] bg-[size:20px_20px]" />
                  <motion.div 
                    className="absolute top-0 left-0 w-full h-1 bg-accent/30 shadow-[0_0_15px_rgba(14,165,233,0.5)]"
                    animate={{ top: ['0%', '100%', '0%'] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                  />
                </motion.div>
              )}
            </div>
          </div>

          {/* FSM State Diagram */}
          <div className="glass-card flex flex-col">
            <h2 className="font-bold text-lg flex items-center gap-2 mb-4 text-text">
              <ArrowRightLeft size={18} className="text-secondary" />
              FSM State Diagram
            </h2>

            {/* Visual state diagram */}
            <div className="flex-1 flex flex-col gap-2">
              {Object.entries(FSM_STATES).map(([id, state]) => {
                const isCurrent = id === currentStateId;
                const nextId = TRANSITIONS[id];
                const dur = getStateDuration(id);

                return (
                  <motion.div
                    key={id}
                    animate={{
                      scale: isCurrent ? 1 : 0.97,
                      opacity: isCurrent ? 1 : 0.5
                    }}
                    transition={{ duration: 0.3 }}
                    className={`rounded-xl p-3 border transition-all ${
                      isCurrent
                        ? 'border-primary/60 bg-primary/10 shadow-lg shadow-primary/10'
                        : 'border-border bg-surface/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-bold font-mono px-2 py-0.5 rounded-md ${
                          isCurrent ? 'bg-primary/30 text-primary' : 'bg-surface text-text-subtle'
                        }`}>
                          {id}
                        </span>
                        <div>
                          <p className={`text-xs font-medium ${isCurrent ? 'text-text' : 'text-text-muted'}`}>
                            {state.label}
                          </p>
                          <p className="text-[10px] text-text-subtle">{dur}s duration</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex gap-1">
                          <span className="text-[10px] text-text-muted">NS</span>
                          <div className={`w-2.5 h-2.5 rounded-full ${signalDot(state.ns)}`} />
                        </div>
                        <div className="flex gap-1">
                          <span className="text-[10px] text-text-muted">EW</span>
                          <div className={`w-2.5 h-2.5 rounded-full ${signalDot(state.ew)}`} />
                        </div>
                        {isCurrent && (
                          <span className="w-2 h-2 rounded-full bg-primary animate-pulse ml-1" />
                        )}
                      </div>
                    </div>

                    {/* Transition arrow */}
                    {isCurrent && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-2 pt-2 border-t border-border-subtle flex items-center gap-2 text-xs text-text-muted"
                      >
                        <span>Next →</span>
                        <span className="font-bold text-secondary font-mono">{nextId}</span>
                        <span className="text-text-subtle">({FSM_STATES[nextId]?.label})</span>
                      </motion.div>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Cycle info */}
            <div className="mt-4 p-3 bg-surface/50 rounded-xl border border-border">
              <p className="text-xs text-text-muted mb-1">Full Cycle Duration</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex gap-0.5">
                  {[
                    { color: 'bg-emerald-500', w: timings.green },
                    { color: 'bg-yellow-500', w: timings.yellow },
                    { color: 'bg-red-500', w: timings.allRed },
                    { color: 'bg-emerald-500', w: timings.green },
                    { color: 'bg-yellow-500', w: timings.yellow },
                    { color: 'bg-red-500', w: timings.allRed },
                  ].map((seg, i) => (
                    <div
                      key={i}
                      className={`h-2 rounded-full ${seg.color} opacity-70`}
                      style={{ flex: seg.w }}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold text-text">{totalCycleTime}s</span>
              </div>
            </div>
          </div>
        </div>

        {/* Transition Log */}
        <div className="glass-card">
          <h2 className="font-bold mb-4 flex items-center gap-2 text-text">
            <Activity size={18} className="text-accent" />
            State Transition History
            {transitionLog.length > 0 && (
              <span className="text-xs font-normal text-text-muted ml-2">
                ({transitionLog.length} transitions)
              </span>
            )}
          </h2>
          <div className="max-h-56 overflow-y-auto pr-1 custom-scrollbar space-y-1">
            {transitionLog.length === 0 ? (
              <div className="text-center py-10">
                <Play size={32} className="text-gray-700 mx-auto mb-3" />
                <p className="text-gray-500 text-sm">Press <span className="text-primary font-semibold">Start</span> to begin the simulation</p>
                <p className="text-gray-600 text-xs mt-1">State transitions will appear here in real-time</p>
              </div>
            ) : (
              transitionLog.map((entry, idx) => (
                <motion.div
                  key={entry.id}
                  initial={idx === 0 ? { opacity: 0, x: -12 } : false}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg bg-surface/50 hover:bg-surface transition-colors text-sm border border-border-subtle"
                >
                  <span className="w-2 h-2 rounded-full bg-primary/60 flex-shrink-0" />
                  <span className="font-mono text-[10px] text-text-muted w-20 flex-shrink-0">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                  <span className="font-bold text-primary font-mono">{entry.from}</span>
                  <span className="text-text-subtle">→</span>
                  <span className="font-bold text-secondary font-mono">{entry.to}</span>
                  <span className="text-text-muted text-xs flex-1 truncate">{FSM_STATES[entry.to]?.name}</span>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Simulation;
