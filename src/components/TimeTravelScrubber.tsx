import { useEffect } from 'react';
import { Clock, Pause, Play, RotateCcw } from 'lucide-react';
import type { HourlyPoint, Unit } from '../types/weather';
import { formatTemp } from '../services/weatherApi';

interface TimeTravelScrubberProps {
  hourlySlice: HourlyPoint[]; // 24 points starting from currentIndex
  offset: number;
  onChangeOffset: (next: number) => void;
  playing: boolean;
  onTogglePlay: () => void;
  unit: Unit;
}

export function TimeTravelScrubber({
  hourlySlice,
  offset,
  onChangeOffset,
  playing,
  onTogglePlay,
  unit,
}: TimeTravelScrubberProps) {
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      onChangeOffset((offset + 1) % Math.max(1, hourlySlice.length));
    }, 900);
    return () => window.clearInterval(id);
  }, [playing, offset, hourlySlice.length, onChangeOffset]);

  const active = hourlySlice[offset] ?? hourlySlice[0];
  if (!active) return null;

  const maxIdx = Math.max(1, hourlySlice.length - 1);

  return (
    <section className="aether-glass rounded-2xl px-4 sm:px-5 py-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Clock className="w-3.5 h-3.5 text-sky-300" />
          <span className="font-semibold text-white">24-Hour Time-Travel Sky Scrubber</span>
          <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono-tech text-[11px] text-sky-200 tabular">
            {offset === 0 ? 'NOW' : `+${offset}h · ${active.time.slice(11, 16)}`} · {formatTemp(active.temperature, unit)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition cursor-pointer"
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{playing ? 'Pause' : 'Play Day'}</span>
          </button>
          {offset > 0 && (
            <button
              type="button"
              onClick={() => onChangeOffset(0)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/25 border border-sky-400/40 text-xs font-medium text-sky-100 hover:bg-sky-500/35 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Live</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <input
          type="range"
          min={0}
          max={maxIdx}
          step={1}
          value={offset}
          onChange={(e) => onChangeOffset(Number(e.target.value))}
          aria-label="Scrub through the next 24 hours"
          className="aether-slider w-full"
        />
        <div className="flex justify-between text-[11px] font-mono-tech text-white/65 tabular">
          {[0, 4, 8, 12, 16, 20, maxIdx].map((i, idx) => {
            const pt = hourlySlice[i];
            if (!pt) return null;
            return (
              <span key={`${idx}-${i}`} className={i === offset ? 'text-sky-300 font-semibold' : ''}>
                {i === 0 ? 'Now' : pt.time.slice(11, 16)}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
