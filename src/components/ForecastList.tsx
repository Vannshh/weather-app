import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Droplets, Sun, Sunrise, Sunset, Wind } from 'lucide-react';
import type { DailyPoint, Unit } from '../types/weather';
import { describeWeatherCode, formatSpeed, formatTemp } from '../services/weatherApi';
import { WeatherGlyph } from './WeatherGlyph';

interface ForecastListProps {
  daily: DailyPoint[];
  unit: Unit;
}

export function ForecastList({ daily, unit }: ForecastListProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (daily.length === 0) return null;

  const minAll = Math.min(...daily.map((d) => d.tempMin));
  const maxAll = Math.max(...daily.map((d) => d.tempMax));
  const rangeAll = Math.max(1, maxAll - minAll);

  return (
    <section className="aether-glass rounded-3xl p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-white">7-Day Forecast</h3>
          <p className="text-xs text-white/65">Tap any day for UV, gusts &amp; daylight details</p>
        </div>
      </div>

      <ul className="divide-y divide-white/10">
        {daily.map((day, idx) => {
          const isOpen = expanded === day.date;
          const label =
            idx === 0
              ? 'Today'
              : new Date(day.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' });
          const left = ((day.tempMin - minAll) / rangeAll) * 100;
          const width = Math.max(10, ((day.tempMax - day.tempMin) / rangeAll) * 100);

          return (
            <li key={day.date} className="py-2.5">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : day.date)}
                className="w-full flex items-center gap-3 text-left cursor-pointer group"
              >
                <span className="w-12 text-sm font-semibold text-white shrink-0">{label}</span>
                <div className="flex items-center gap-1.5 w-16 shrink-0">
                  <WeatherGlyph code={day.weatherCode} isDay size={22} />
                  {day.precipitationProbabilityMax > 0 && (
                    <span className="text-[11px] font-mono-tech text-sky-300 tabular">
                      {day.precipitationProbabilityMax}%
                    </span>
                  )}
                </div>

                <span className="w-8 text-right text-xs text-white/70 tabular shrink-0">
                  {formatTemp(day.tempMin, unit)}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-white/12 relative overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 rounded-full"
                    style={{
                      left: `${left}%`,
                      width: `${width}%`,
                      background: 'linear-gradient(90deg, #38bdf8, #fde047, #fb7185)',
                    }}
                  />
                </div>
                <span className="w-8 text-xs font-semibold text-white tabular shrink-0">
                  {formatTemp(day.tempMax, unit)}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-white/50 group-hover:text-white transition-transform shrink-0 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2.5 pt-2.5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-white/80">
                      <span className="inline-flex items-center gap-1.5">
                        <Droplets className="w-3.5 h-3.5 text-sky-300" />
                        {describeWeatherCode(day.weatherCode)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular">
                        <Sun className="w-3.5 h-3.5 text-amber-300" />
                        UV max {day.uvIndexMax.toFixed(1)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular">
                        <Wind className="w-3.5 h-3.5 text-cyan-300" />
                        Gusts {formatSpeed(day.windGustsMax, unit)}
                      </span>
                      <span className="inline-flex items-center gap-2 font-mono-tech text-[11px]">
                        <span className="inline-flex items-center gap-0.5">
                          <Sunrise className="w-3 h-3 text-amber-200" />
                          {day.sunrise.slice(11, 16)}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Sunset className="w-3 h-3 text-orange-300" />
                          {day.sunset.slice(11, 16)}
                        </span>
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
