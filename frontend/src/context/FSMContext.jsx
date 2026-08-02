import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Bell } from 'lucide-react';

const FSMContext = createContext(null);
export const useFSM = () => useContext(FSMContext);

// Moore-type FSM State Definitions
export const FSM_STATES = {
  S0: { id: 'S0', name: 'NS Green / EW Red',   ns: 'green',  ew: 'red',    label: 'North-South Green' },
  S1: { id: 'S1', name: 'NS Yellow / EW Red',  ns: 'yellow', ew: 'red',    label: 'NS Caution' },
  S2: { id: 'S2', name: 'All Red (Safety)',     ns: 'red',    ew: 'red',    label: 'Safety Interval' },
  S3: { id: 'S3', name: 'NS Red / EW Green',   ns: 'red',    ew: 'green',  label: 'East-West Green' },
  S4: { id: 'S4', name: 'NS Red / EW Yellow',  ns: 'red',    ew: 'yellow', label: 'EW Caution' },
  S5: { id: 'S5', name: 'All Red (Safety)',     ns: 'red',    ew: 'red',    label: 'Safety Interval' },
};

// FSM Transition table (deterministic)
const TRANSITIONS = { S0: 'S1', S1: 'S2', S2: 'S3', S3: 'S4', S4: 'S5', S5: 'S0' };

const DEFAULT_TIMINGS = { green: 10, yellow: 3, allRed: 1 };
const CV_DENSITY_THRESHOLD = 0.55;

const getStateDuration = (stateId, timings) => {
  if (stateId === 'S0' || stateId === 'S3') return timings.green;
  if (stateId === 'S1' || stateId === 'S4') return timings.yellow;
  return timings.allRed; // S2, S5
};

export const FSMProvider = ({ children }) => {
  const [currentStateId, setCurrentStateId] = useState('S0');
  const [timings, setTimings] = useState(DEFAULT_TIMINGS);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_TIMINGS.green);
  const [isRunning, setIsRunning] = useState(false);
  const [cycleCount, setCycleCount] = useState(0);
  const [transitionLog, setTransitionLog] = useState([]);
  const [speed, setSpeed] = useState(1);
  const [aiSettings, setAiSettings] = useState({
    aiMode: false,
    adaptiveTiming: false,
    emergencyPriority: false,
    notifications: true,
    vehicleRate: 3
  });

  const intervalRef = useRef(null);
  const timeLeftRef = useRef(DEFAULT_TIMINGS.green);
  const stateRef = useRef('S0');
  const cvSnapshotRef = useRef({
    ns_density: 0.35,
    ew_density: 0.35,
    emergency: false,
    emergency_lane: null,
    emergency_vehicle: null,
  });
  const lastEmergencyToastRef = useRef(0);
  const lastPreemptAtRef = useRef(0);
  const cvCanvasRef = useRef(null);
  const emergencyPriorityRef = useRef(false);
  const emergencyBypassRef = useRef({ active: false, lane: null });
  const lastSirenPlayedRef = useRef(0);
  const [toasts, setToasts] = useState([]);

  // Siren Sound Generator (Web Audio API)
  const playSirenSound = useCallback((type = 'ambulance') => {
    const now = Date.now();
    if (now - lastSirenPlayedRef.current < 12000) return; // Cooldown
    lastSirenPlayedRef.current = now;

    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      
      const playTone = (freq, startTime, duration, rampFreq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === 'fire_truck' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);
        if (rampFreq) {
          osc.frequency.exponentialRampToValueAtTime(rampFreq, startTime + duration);
        }
        gain.gain.setValueAtTime(0.08, startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };

      if (type === 'ambulance') {
        // High-Low pattern
        for (let i = 0; i < 4; i++) {
          playTone(440, ctx.currentTime + i * 1.0, 0.45, 660);
          playTone(660, ctx.currentTime + i * 1.0 + 0.5, 0.45, 440);
        }
      } else if (type === 'police') {
        // Fast Yelp pattern
        for (let i = 0; i < 8; i++) {
          playTone(600, ctx.currentTime + i * 0.4, 0.2, 1200);
        }
      } else if (type === 'fire_truck') {
        // Deep Power-Call pattern
        for (let i = 0; i < 3; i++) {
          playTone(200, ctx.currentTime + i * 1.5, 1.2, 400);
        }
      }
    } catch (e) {
      console.error('Failed to play siren:', e);
    }
  }, []);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  useEffect(() => {
    emergencyPriorityRef.current = !!aiSettings.emergencyPriority;
  }, [aiSettings.emergencyPriority]);

  const registerCvCanvas = useCallback((el) => {
    cvCanvasRef.current = el;
  }, []);

  const logTransition = useCallback(async (from, to) => {
    const entry = {
      id: Date.now(),
      from,
      to,
      fromState: FSM_STATES[from],
      toState: FSM_STATES[to],
      timestamp: new Date().toISOString(),
    };
    setTransitionLog(prev => [entry, ...prev].slice(0, 100));

    // Persist to backend
    const token = localStorage.getItem('traffic_token');
    if (token) {
      try {
        await axios.post('/api/logs/transition', {
          currentState: from,
          nextState: to
        });
      } catch (err) {
        console.error('Failed to log transition to backend:', err);
      }
    }

    return entry;
  }, []);

  const tick = useCallback(() => {
    // Pre-empt FSM for ambulance (CV) when corridor si tayari kwa kijani
    if (emergencyPriorityRef.current) {
      const snap = cvSnapshotRef.current;
      const emergencyTypes = ['ambulance', 'police', 'fire_truck', 'vvip'];
      if (snap.emergency && snap.emergency_lane && emergencyTypes.includes(snap.emergency_vehicle)) {
        const lane = snap.emergency_lane;
        const needNS = lane === 'north' || lane === 'south';
        const target = needNS ? 'S0' : 'S3';
        const alreadyCorrect =
          (needNS && stateRef.current === 'S0') || (!needNS && stateRef.current === 'S3');
        
        if (alreadyCorrect) {
          // Green Extension: Ensure at least 12s of green while ambulance is detected
          if (timeLeftRef.current < 10) {
            timeLeftRef.current = 12;
            setTimeLeft(12);
            if (aiSettings.notifications) {
              addToast(`Ambulance (${lane}) — Taa ya kijani imeongezewe muda`, 'accent');
            }
          }
        } else {
          // Pre-empt: Switch to green immediately
          const now = Date.now();
          // Punguza cooldown kufanya dharura iwe na nguvu zaidi
          if (now - lastPreemptAtRef.current >= 3000 && stateRef.current !== target) {
            lastPreemptAtRef.current = now;
            const old = stateRef.current;
            logTransition(old, target);
            stateRef.current = target;
            setCurrentStateId(target);
            
            // Give a generous 15s initial green for the ambulance
            const dur = 15;
            timeLeftRef.current = dur;
            setTimeLeft(dur);
            if (aiSettings.notifications) {
              const label = snap.emergency_vehicle.replace('_', ' ').toUpperCase();
              addToast(`${label} (${lane}) — Dharura! Taa imefunguliwa mapema`, 'accent');
              playSirenSound(snap.emergency_vehicle);
            }
            return;
          }
        }
      }
    }

    timeLeftRef.current -= 1;
    
    // Notification for low time
    if (aiSettings.notifications && timeLeftRef.current === 3 && (stateRef.current === 'S0' || stateRef.current === 'S3')) {
      addToast(`Caution: ${stateRef.current === 'S0' ? 'NS' : 'EW'} green phase ending soon`, 'warning');
    }

    if (timeLeftRef.current <= 0) {
      const nextStateId = TRANSITIONS[stateRef.current];
      logTransition(stateRef.current, nextStateId);
      
      if (nextStateId === 'S0') setCycleCount(c => c + 1);
      
      stateRef.current = nextStateId;
      setCurrentStateId(nextStateId);
      
      let dur = getStateDuration(nextStateId, timings);
      
      // Adaptive green extension: CV scores when AI mode + adaptive; else random stub
      if (aiSettings.adaptiveTiming && (nextStateId === 'S0' || nextStateId === 'S3')) {
        let isHighDensity = false;
        if (aiSettings.aiMode) {
          const snap = cvSnapshotRef.current;
          const score = nextStateId === 'S0' ? snap.ns_density : snap.ew_density;
          isHighDensity = typeof score === 'number' && score > CV_DENSITY_THRESHOLD;
        } else {
          isHighDensity = Math.random() > 0.6;
        }
        if (isHighDensity) {
          const extension = 5;
          dur += extension;
          if (aiSettings.notifications) {
            const src = aiSettings.aiMode ? 'CV' : 'Sim';
            addToast(`${src}: High density on ${nextStateId === 'S0' ? 'NS' : 'EW'}. Extending green by ${extension}s`, 'accent');
          }
        }
      }

      if (aiSettings.emergencyPriority && aiSettings.notifications) {
        const snap = cvSnapshotRef.current;
        if (snap.emergency && snap.emergency_lane) {
          const lane = snap.emergency_lane;
          const nsPhase = nextStateId === 'S0';
          const ewPhase = nextStateId === 'S3';
          const relevant =
            (nsPhase && ['north', 'south'].includes(lane)) ||
            (ewPhase && ['east', 'west'].includes(lane));
          const now = Date.now();
          if (relevant && now - lastEmergencyToastRef.current > 25000) {
            lastEmergencyToastRef.current = now;
            const vehicleMap = {
              ambulance: 'Ambulance',
              police: 'Police Car',
              fire_truck: 'Fire Truck',
              vvip: 'VVIP Convoy'
            };
            const who = vehicleMap[snap.emergency_vehicle] || 'Emergency vehicle';
            addToast(`${who} (${lane}) — priority corridor`, 'accent');
          }
        }
      }

      timeLeftRef.current = dur;
      setTimeLeft(dur);
    } else {
      setTimeLeft(timeLeftRef.current);
    }
  }, [timings, logTransition, aiSettings, addToast]);

  // Poll CV service (via Node proxy) when AI or emergency-priority features need live scores
  useEffect(() => {
    if (!aiSettings.aiMode && !aiSettings.emergencyPriority) return undefined;

    const run = async () => {
      const token = localStorage.getItem('traffic_token');
      if (!token) return;
      try {
        let payload = {};
        const canvas = cvCanvasRef.current;
        if (canvas && canvas.width > 0) {
          try {
            const dataUrl = canvas.toDataURL('image/jpeg', 0.5);
            const parts = dataUrl.split(',');
            if (parts[1]) payload = { image_b64: parts[1] };
          } catch (_) {
            /* canvas tainted au nyingine */
          }
        }
        const { data } = await axios.post('/api/cv/detect', payload);
        cvSnapshotRef.current = {
          ns_density: typeof data.ns_density === 'number' ? data.ns_density : 0.35,
          ew_density: typeof data.ew_density === 'number' ? data.ew_density : 0.35,
          emergency: !!data.emergency,
          emergency_lane: data.emergency_lane || null,
          emergency_vehicle: data.emergency_vehicle || null,
        };
        if (data.emergency && ['ambulance', 'police', 'fire_truck', 'vvip'].includes(data.emergency_vehicle)) {
          console.log(`🚓 ${data.emergency_vehicle.toUpperCase()} DETECTED:`, data);
          if (aiSettings.notifications) {
            playSirenSound(data.emergency_vehicle);
          }
        }
        emergencyBypassRef.current = {
          active:
            emergencyPriorityRef.current &&
            !!data.emergency &&
            ['ambulance', 'police', 'fire_truck', 'vvip'].includes(data.emergency_vehicle) &&
            !!data.emergency_lane,
          lane: data.emergency_lane || null,
        };
      } catch {
        /* keep previous cvSnapshotRef */
      }
    };

    run();
    const id = setInterval(run, 1000); // Kasi zaidi (1s) badala ya 2.5s
    return () => clearInterval(id);
  }, [aiSettings.aiMode, aiSettings.emergencyPriority]);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(tick, 1000 / speed);
    }
    return () => clearInterval(intervalRef.current);
  }, [isRunning, tick, speed]);

  // Load settings from backend
  useEffect(() => {
    const fetchSettings = async () => {
      const token = localStorage.getItem('traffic_token');
      if (!token) return;
      try {
        const res = await axios.get('/api/settings');
        if (res.data.settings) {
          const s = res.data.settings;
          setTimings({
            green: s.green_duration,
            yellow: s.yellow_duration,
            allRed: s.all_red_duration
          });
          setSpeed(s.simulation_speed);
          setAiSettings({
            aiMode: !!s.ai_mode,
            adaptiveTiming: !!s.adaptive_timing,
            emergencyPriority: !!s.emergency_priority,
            notifications: !!s.notifications,
            vehicleRate: s.vehicle_rate
          });
          
          // Sync refs
          const initialDur = getStateDuration(stateRef.current, {
            green: s.green_duration,
            yellow: s.yellow_duration,
            allRed: s.all_red_duration
          });
          timeLeftRef.current = initialDur;
          setTimeLeft(initialDur);
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    };
    fetchSettings();
  }, []);

  const start = () => setIsRunning(true);
  const pause = () => setIsRunning(false);
  const reset = () => {
    setIsRunning(false);
    clearInterval(intervalRef.current);
    stateRef.current = 'S0';
    setCurrentStateId('S0');
    const dur = getStateDuration('S0', timings);
    timeLeftRef.current = dur;
    setTimeLeft(dur);
    setCycleCount(0);
    setTransitionLog([]);
    emergencyBypassRef.current = { active: false, lane: null };
  };

  const updateTimings = (newTimings) => {
    setTimings(newTimings);
    const dur = getStateDuration(stateRef.current, newTimings);
    timeLeftRef.current = dur;
    setTimeLeft(dur);
  };

  const currentState = FSM_STATES[currentStateId];

  return (
    <FSMContext.Provider value={{
      currentState,
      currentStateId,
      timeLeft,
      isRunning,
      cycleCount,
      timings,
      transitionLog,
      speed,
      aiSettings,
      start,
      pause,
      reset,
      setSpeed,
      updateTimings,
      setAiSettings,
      toasts,
      addToast,
      FSM_STATES,
      TRANSITIONS,
      registerCvCanvas,
      emergencyBypassRef,
    }}>
      {children}
      
      {/* Global Toasts */}
      <div className="fixed bottom-8 right-8 z-[100] flex flex-col gap-3 pointer-events-none">
        {toasts.map(t => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 20, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 20, scale: 0.9 }}
            className={`px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-xl border flex items-center gap-3 min-w-[280px] pointer-events-auto ${
              t.type === 'accent' ? 'bg-accent/20 border-accent/30 text-accent' :
              t.type === 'warning' ? 'bg-yellow-500/20 border-yellow-500/30 text-yellow-400' :
              'bg-primary/20 border-primary/30 text-primary'
            }`}
          >
            <Bell size={18} />
            <span className="text-sm font-semibold">{t.message}</span>
          </motion.div>
        ))}
      </div>
    </FSMContext.Provider>
  );
};
