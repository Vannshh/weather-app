import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CloudRain,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import type { SoundLevels } from '../services/soundEngine';
import { soundEngine } from '../services/soundEngine';

interface FocusCompanionProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  soundLevels: SoundLevels;
  onChangeSoundLevels: (next: Partial<SoundLevels>) => void;
  zenMode: boolean;
  onToggleZen: () => void;
  cityName: string;
  tempLabel: string;
}

const PRESETS = [
  { id: 'focus25', label: 'Focus 25m', minutes: 25 },
  { id: 'deep50', label: 'Deep 50m', minutes: 50 },
  { id: 'break5', label: 'Break 5m', minutes: 5 },
] as const;

export function FocusCompanion({
  soundEnabled,
  onToggleSound,
  soundLevels,
  onChangeSoundLevels,
  zenMode,
  onToggleZen,
  cityName,
  tempLabel,
}: FocusCompanionProps) {
  const [presetId, setPresetId] = useState<'focus25' | 'deep50' | 'break5'>('focus25');
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [task, setTask] = useState('Deep work session');
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompletedCount((c) => c + 1);
          soundEngine.playChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  function selectPreset(id: 'focus25' | 'deep50' | 'break5', minutes: number) {
    setRunning(false);
    setPresetId(id);
    setTotalSeconds(minutes * 60);
    setRemaining(minutes * 60);
  }

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const progress = 1 - remaining / Math.max(1, totalSeconds);
  const r = 92;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - progress);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`grid grid-cols-1 ${zenMode ? 'max-w-xl mx-auto' : 'lg:grid-cols-12'} gap-5 items-stretch`}
    >
      {/* Pomodoro Ring Studio */}
      <section className={`${zenMode ? 'col-span-1' : 'lg:col-span-7'} aether-glass rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-between gap-5`}>
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono-tech uppercase tracking-widest text-purple-300">
              Keep-It-Open Studio
            </p>
            <h2 className="font-display text-lg font-semibold text-white">
              Focus &amp; Study Companion · {cityName} {tempLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onToggleZen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition cursor-pointer"
          >
            {zenMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{zenMode ? 'Exit Zen' : 'Zen Screen'}</span>
          </button>
        </div>

        {/* Presets */}
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white/8 border border-white/12">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPreset(p.id, p.minutes)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                presetId === p.id ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Circular SVG Timer */}
        <div className="relative flex items-center justify-center">
          <svg viewBox="0 0 220 220" className="w-52 h-52 sm:w-56 sm:h-56">
            <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
            <circle
              cx="110"
              cy="110"
              r={r}
              fill="none"
              stroke="url(#focusGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 110 110)"
              className="transition-all duration-700"
            />
            <defs>
              <linearGradient id="focusGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="55%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#fb7185" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
            <span className="font-display text-5xl sm:text-6xl font-light text-white tabular tracking-tight">
              {mm}:{ss}
            </span>
            <input
              type="text"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              aria-label="Current focus task"
              className="w-40 text-center bg-transparent text-xs text-white/75 border-b border-transparent focus:border-white/30 focus:outline-none truncate"
            />
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r0) => !r0)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-slate-900 font-semibold text-sm hover:scale-105 active:scale-95 transition cursor-pointer shadow-lg"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'Pause' : remaining === 0 ? 'Restart' : 'Start Focus'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemaining(totalSeconds);
            }}
            className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            aria-label="Reset timer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-white/65 font-mono-tech">
          Sessions completed today: <strong className="text-white">{completedCount}</strong>
        </p>
      </section>

      {/* Procedural Web Audio Soundscape Mixer */}
      {!zenMode && (
        <section className="lg:col-span-5 aether-glass rounded-3xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono-tech uppercase tracking-widest text-sky-300">
                Web Audio API · Zero MP3s
              </p>
              <h3 className="font-display text-lg font-semibold text-white">Living Soundscape Mixer</h3>
              <p className="text-xs text-white/65 mt-0.5">
                Real-time synthesized rain, wind &amp; thunder synced to lightning.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              className={`p-3 rounded-2xl border transition cursor-pointer shrink-0 ${
                soundEnabled
                  ? 'bg-sky-400/25 border-sky-300/50 text-sky-100'
                  : 'bg-white/10 border-white/15 text-white/75 hover:bg-white/20'
              }`}
              aria-label={soundEnabled ? 'Mute soundscapes' : 'Enable soundscapes'}
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
          </div>

          <div className="space-y-4">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-white">
                  <CloudRain className="w-3.5 h-3.5 text-sky-300" />
                  Soft Rain Patter
                </span>
                <span className="font-mono-tech text-white/70 tabular">
                  {Math.round(soundLevels.rain * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={soundLevels.rain}
                onChange={(e) => onChangeSoundLevels({ rain: Number(e.target.value) })}
                className="aether-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-white">
                  <Wind className="w-3.5 h-3.5 text-cyan-300" />
                  Breeze &amp; Gusts
                </span>
                <span className="font-mono-tech text-white/70 tabular">
                  {Math.round(soundLevels.wind * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={soundLevels.wind}
                onChange={(e) => onChangeSoundLevels({ wind: Number(e.target.value) })}
                className="aether-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-white">
                  <Sparkles className="w-3.5 h-3.5 text-purple-300" />
                  Harmonic Ambient Pad
                </span>
                <span className="font-mono-tech text-white/70 tabular">
                  {Math.round(soundLevels.ambience * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={soundLevels.ambience}
                onChange={(e) => onChangeSoundLevels({ ambience: Number(e.target.value) })}
                className="aether-slider w-full"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!soundEnabled) onToggleSound();
              window.setTimeout(() => soundEngine.triggerThunder(), 180);
            }}
            className="w-full py-2.5 rounded-2xl bg-purple-500/25 hover:bg-purple-500/35 border border-purple-300/35 text-xs font-semibold text-purple-100 inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-amber-300" />
            <span>Preview Rolling Thunder</span>
          </button>
        </section>
      )}
    </motion.div>
  );
}
