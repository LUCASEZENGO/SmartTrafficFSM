import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Settings as SettingsIcon, Clock, Zap, Car, Brain, RotateCcw, Save, CheckCircle, Sliders } from 'lucide-react';
import { useFSM } from '../context/FSMContext';
import Layout from '../components/Layout';

const SectionCard = ({ title, icon: Icon, color = 'text-primary', children }) => (
  <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass-card">
    <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border">
      <Icon size={18} className={color} />
      <h2 className="font-bold text-lg text-text">{title}</h2>
    </div>
    {children}
  </motion.div>
);

const SliderField = ({ label, value, min, max, step = 1, unit = 's', onChange, description }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <div>
        <label className="text-sm font-semibold text-text">{label}</label>
        {description && <p className="text-xs text-text-muted mt-0.5">{description}</p>}
      </div>
      <span className="px-3 py-1 bg-primary/20 border border-primary/30 rounded-lg text-primary font-bold text-sm min-w-[56px] text-center">
        {value}{unit}
      </span>
    </div>
    <input
      type="range" min={min} max={max} step={step} value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full h-1.5 bg-surface rounded-full appearance-none cursor-pointer accent-primary border border-border-subtle"
    />
    <div className="flex justify-between text-xs text-text-subtle">
      <span>{min}{unit}</span><span>{max}{unit}</span>
    </div>
  </div>
);

const ToggleField = ({ label, description, value, onChange }) => (
  <div className="flex items-center justify-between py-3 border-b border-border last:border-0">
    <div>
      <p className="text-sm font-semibold text-text">{label}</p>
      {description && <p className="text-xs text-text-muted mt-0.5">{description}</p>}
    </div>
    <button
      onClick={() => onChange(!value)}
      className={`relative w-12 h-6 rounded-full transition-all duration-300 ${value ? 'bg-primary' : 'bg-surface border border-border'}`}
    >
      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-300 ${value ? 'left-7' : 'left-1'}`} />
    </button>
  </div>
);

const Settings = () => {
  const { timings, updateTimings, reset, speed, setSpeed, aiSettings, setAiSettings } = useFSM();
  const [localTimings, setLocalTimings] = useState({ ...timings });
  const [saved, setSaved] = useState(false);
  const [aiMode, setAiMode] = useState(aiSettings.aiMode);
  const [adaptiveMode, setAdaptiveMode] = useState(aiSettings.adaptiveTiming);
  const [notifications, setNotifications] = useState(aiSettings.notifications);
  const [emergencyPriority, setEmergencyPriority] = useState(aiSettings.emergencyPriority);
  const [vehicleRate, setVehicleRate] = useState(aiSettings.vehicleRate);

  // Sync with global state when it loads
  useEffect(() => {
    setLocalTimings({ ...timings });
    setAiMode(aiSettings.aiMode);
    setAdaptiveMode(aiSettings.adaptiveTiming);
    setNotifications(aiSettings.notifications);
    setEmergencyPriority(aiSettings.emergencyPriority);
    setVehicleRate(aiSettings.vehicleRate);
  }, [timings, aiSettings]);

  const handleSave = async () => {
    const token = localStorage.getItem('traffic_token');
    try {
      await axios.post('/api/settings', {
        ai_mode: aiMode,
        adaptive_timing: adaptiveMode,
        emergency_priority: emergencyPriority,
        notifications: notifications,
        green_duration: localTimings.green,
        yellow_duration: localTimings.yellow,
        all_red_duration: localTimings.allRed,
        simulation_speed: speed,
        vehicle_rate: vehicleRate
      });

      updateTimings(localTimings);
      setAiSettings({
        aiMode,
        adaptiveTiming: adaptiveMode,
        emergencyPriority,
        notifications,
        vehicleRate
      });

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error('Failed to save settings:', err);
      alert('Failed to save settings. Please try again.');
    }
  };

  const handleReset = () => {
    const defaults = { green: 10, yellow: 3, allRed: 1 };
    setLocalTimings(defaults);
    updateTimings(defaults);
    reset();
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">System Settings</h1>
            <p className="text-text-muted mt-1 text-sm">Configure FSM timings, simulation parameters, and AI modules</p>
          </div>
          <div className="flex gap-3">
            <button onClick={handleReset} className="flex items-center gap-2 px-4 py-2.5 glass border border-border rounded-xl text-text-muted hover:text-danger hover:border-danger/30 transition-all text-sm font-semibold">
              <RotateCcw size={16} />Reset Defaults
            </button>
            <button onClick={handleSave} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all ${saved ? 'bg-emerald-600 text-white' : 'btn-primary'}`}>
              {saved ? <><CheckCircle size={16} />Saved!</> : <><Save size={16} />Apply Settings</>}
            </button>
          </div>
        </div>

        {/* Signal Timings */}
        <SectionCard title="FSM Signal Timings" icon={Clock} color="text-primary">
          <div className="space-y-6">
            <SliderField
              label="Green Light Duration"
              description="Duration NS or EW direction gets green signal (S0, S3)"
              value={localTimings.green}
              min={5} max={60}
              onChange={v => setLocalTimings(p => ({ ...p, green: v }))}
            />
            <SliderField
              label="Yellow Light Duration"
              description="Caution phase before red transition (S1, S4)"
              value={localTimings.yellow}
              min={1} max={10}
              onChange={v => setLocalTimings(p => ({ ...p, yellow: v }))}
            />
            <SliderField
              label="All-Red Safety Interval"
              description="Full stop safety gap between green phases (S2, S5)"
              value={localTimings.allRed}
              min={1} max={5}
              onChange={v => setLocalTimings(p => ({ ...p, allRed: v }))}
            />
          </div>

          {/* FSM Cycle Preview */}
          <div className="mt-6 p-4 bg-surface/50 rounded-xl border border-border">
            <p className="text-xs text-text-muted uppercase font-semibold tracking-widest mb-3">FSM Cycle Preview</p>
            <div className="flex items-center gap-1 overflow-x-auto pb-2">
              {[
                { id: 'S0', color: 'bg-emerald-500', dur: localTimings.green },
                { id: 'S1', color: 'bg-yellow-500', dur: localTimings.yellow },
                { id: 'S2', color: 'bg-red-500', dur: localTimings.allRed },
                { id: 'S3', color: 'bg-emerald-500', dur: localTimings.green },
                { id: 'S4', color: 'bg-yellow-500', dur: localTimings.yellow },
                { id: 'S5', color: 'bg-red-500', dur: localTimings.allRed },
              ].map((s, i) => (
                <React.Fragment key={s.id}>
                  <div className="flex flex-col items-center gap-1 min-w-fit">
                    <span className="text-xs font-mono text-text-muted">{s.id}</span>
                    <div className={`h-6 rounded-full ${s.color} opacity-80 flex items-center justify-center text-white text-xs font-bold px-2`} style={{ minWidth: `${Math.max(s.dur * 3, 28)}px` }}>
                      {s.dur}s
                    </div>
                  </div>
                  {i < 5 && <span className="text-text-subtle text-sm mx-0.5">→</span>}
                </React.Fragment>
              ))}
              <span className="text-text-subtle text-sm mx-0.5">→ repeat</span>
            </div>
            <p className="text-xs text-text-muted mt-2">
              Total cycle: <span className="text-text font-semibold">{2 * (localTimings.green + localTimings.yellow + localTimings.allRed)}s</span>
            </p>
          </div>
        </SectionCard>

        {/* Simulation Settings */}
        <SectionCard title="Simulation Parameters" icon={Sliders} color="text-secondary">
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-semibold text-text">Simulation Speed</label>
                  <p className="text-xs text-text-muted mt-0.5">Multiplier for FSM timer speed</p>
                </div>
                <span className="px-3 py-1 bg-secondary/20 border border-secondary/30 rounded-lg text-secondary font-bold text-sm">{speed}×</span>
              </div>
              <div className="flex gap-2">
                {[1, 2, 4].map(s => (
                  <button key={s} onClick={() => setSpeed(s)}
                    className={`flex-1 py-2 rounded-xl text-sm font-semibold transition-all border ${speed === s ? 'bg-secondary text-white shadow-lg shadow-secondary/30 border-secondary' : 'bg-surface border-border text-text-muted hover:text-text'}`}>
                    {s}× Speed
                  </button>
                ))}
              </div>
            </div>

            <SliderField
              label="Vehicle Generation Rate"
              description="Vehicles spawned per interval"
              value={vehicleRate}
              min={1} max={10} unit=" /cycle"
              onChange={setVehicleRate}
            />
          </div>
        </SectionCard>

        {/* AI & Computer Vision */}
        <SectionCard title="AI & Computer Vision Module" icon={Brain} color="text-accent">
          <div className="space-y-1">
            <ToggleField
              label="AI Mode"
              description="Enable computer vision-based vehicle density detection"
              value={aiMode}
              onChange={setAiMode}
            />
            <ToggleField
              label="Adaptive Signal Timing"
              description="Dynamically extend green phase if high density detected"
              value={adaptiveMode}
              onChange={setAdaptiveMode}
            />
            <ToggleField
              label="Emergency Vehicle Priority"
              description="Ambulance: pre-empt FSM + bypass red kwenye lane husika (CV + canvas). Gari kubwa (YOLO): arifa."
              value={emergencyPriority}
              onChange={setEmergencyPriority}
            />
            <ToggleField
              label="System Notifications"
              description="Show alerts for state changes and anomalies"
              value={notifications}
              onChange={setNotifications}
            />
          </div>
          {aiMode && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-4 p-4 bg-accent/10 border border-accent/20 rounded-xl text-sm text-accent">
              <p className="font-semibold mb-1">CV module</p>
              <p className="text-text-muted text-xs">
                Backend inapiga huduma ya Python kwenye <code className="text-accent bg-accent/10 px-1 rounded">{`http://localhost:8001/detect`}</code> kupitia <code className="text-accent bg-accent/10 px-1 rounded">POST /api/cv/detect</code>.
                Anzisha OpenCV: <code className="text-xs bg-accent/10 px-1 rounded">cd cv-service &amp;&amp; pip install -r requirements.txt &amp;&amp; uvicorn main:app --port 8001</code>.
                Ongeza YOLO: <code className="text-xs bg-accent/10 px-1 rounded">pip install -r requirements-yolo.txt</code> (PyTorch — faili kubwa). Mtiririko: <code className="text-xs">detector.py</code> (OpenCV + YOLO hiari).
              </p>
            </motion.div>
          )}
        </SectionCard>

        {/* Danger Zone */}
        <SectionCard title="System Control" icon={SettingsIcon} color="text-red-400">
          <div className="flex flex-col sm:flex-row gap-4">
            <button onClick={handleReset} className="flex-1 py-3 rounded-xl border border-danger/30 bg-danger/10 text-danger hover:bg-danger/20 font-semibold text-sm transition-all flex items-center justify-center gap-2">
              <RotateCcw size={16} />Reset FSM & Simulation
            </button>
            <button className="flex-1 py-3 rounded-xl border border-border bg-surface text-text-muted hover:text-text font-semibold text-sm transition-all flex items-center justify-center gap-2">
              <Car size={16} />Clear Vehicle Logs
            </button>
          </div>
        </SectionCard>
      </div>
    </Layout>
  );
};

export default Settings;
