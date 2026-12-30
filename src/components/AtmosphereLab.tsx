import { CloudFog, CloudRain, CloudSnow, Moon, Radio, Snowflake, Sun, Zap } from 'lucide-react';
import type { WeatherMood } from '../types/weather';

interface AtmosphereLabProps {
  moodOverride: WeatherMood | null;
  onChangeMood: (mood: WeatherMood | null) => void;
  reducedMotion: boolean;
  onToggleMotion: () => void;
}

const LAB_ITEMS: Array<{ id: WeatherMood | 'live'; label: string; icon: React.ReactNode }> = [
  { id: 'live', label: 'Live', icon: <Radio className="w-3.5 h-3.5" /> },
  { id: 'clear', label: 'Sun', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'rain', label: 'Rain', icon: <CloudRain className="w-3.5 h-3.5" /> },
  { id: 'storm', label: 'Storm', icon: <Zap className="w-3.5 h-3.5" /> },
  { id: 'snow', label: 'Snow', icon: <CloudSnow className="w-3.5 h-3.5" /> },
  { id: 'fog', label: 'Fog', icon: <CloudFog className="w-3.5 h-3.5" /> },
  { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5" /> },
];

export function AtmosphereLab({
  moodOverride,
  onChangeMood,
  reducedMotion,
  onToggleMotion,
}: AtmosphereLabProps) {
  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 max-w-[96vw]">
      <div className="aether-glass-strong rounded-full px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <span className="hidden sm:inline-block text-[11px] font-mono-tech uppercase tracking-wider text-white/55 px-2 shrink-0">
          Lab
        </span>
        {LAB_ITEMS.map((item) => {
          const active = item.id === 'live' ? moodOverride === null : moodOverride === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeMood(item.id === 'live' ? null : item.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap cursor-pointer shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
        <span className="w-px h-5 bg-white/15 mx-0.5 shrink-0" />
        <button
          type="button"
          onClick={onToggleMotion}
          title={reducedMotion ? 'Enable animations' : 'Reduce motion'}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap cursor-pointer shrink-0 ${
            reducedMotion ? 'bg-amber-400/25 text-amber-200' : 'text-white/75 hover:text-white hover:bg-white/10'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{reducedMotion ? 'Still' : 'Motion'}</span>
        </button>
      </div>
    </div>
  );
}
