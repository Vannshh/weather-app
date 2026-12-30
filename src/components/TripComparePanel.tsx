import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Compass, Plus, Search, Trash2, Trophy } from 'lucide-react';
import type { FullWeatherData, Place, TripCitySummary, Unit } from '../types/weather';
import {
  describeWeatherCode,
  fetchFullWeather,
  formatTemp,
  PRESET_GETAWAYS,
  searchCities,
  weatherCodeToMood,
} from '../services/weatherApi';
import { WeatherGlyph } from './WeatherGlyph';

interface TripComparePanelProps {
  homePlace: Place;
  homeWeather: FullWeatherData;
  unit: Unit;
  onJumpToCity: (place: Place) => void;
}

function scoreEscape(w: FullWeatherData): {
  score: number;
  avgTemp: number;
  maxRainProb: number;
  aqi: number | null;
  verdict: string;
} {
  const days = w.daily.slice(0, 3);
  const avgTemp =
    days.reduce((sum, d) => sum + (d.tempMax + d.tempMin) / 2, 0) / Math.max(1, days.length);
  const maxRainProb = Math.max(...days.map((d) => d.precipitationProbabilityMax), 0);
  const aqi = w.hourly[w.currentIndex]?.usAqi ?? null;

  let s = 100;
  s -= Math.abs(avgTemp - 22) * 2.5;
  s -= maxRainProb * 0.5;
  if (aqi !== null) s -= Math.max(0, aqi - 35) * 0.4;
  const score = Math.max(10, Math.min(100, Math.round(s)));

  const verdict =
    score >= 80
      ? 'Prime weekend getaway'
      : score >= 62
        ? 'Comfortable & pleasant'
        : maxRainProb >= 65
          ? 'Rainy stretch ahead'
          : 'Pack for extremes';
  return { score, avgTemp, maxRainProb, aqi, verdict };
}

export function TripComparePanel({
  homePlace,
  homeWeather,
  unit,
  onJumpToCity,
}: TripComparePanelProps) {
  const [targets, setTargets] = useState<Place[]>(() =>
    PRESET_GETAWAYS.filter((p) => p.name.toLowerCase() !== homePlace.name.toLowerCase()).slice(0, 3),
  );
  const [summaries, setSummaries] = useState<TripCitySummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    async function load() {
      const homeMetrics = scoreEscape(homeWeather);
      const list: TripCitySummary[] = [
        {
          place: homePlace,
          weather: homeWeather,
          escapeScore: homeMetrics.score,
          avgTemp: homeMetrics.avgTemp,
          maxRainProb: homeMetrics.maxRainProb,
          aqi: homeMetrics.aqi,
          mood: weatherCodeToMood(homeWeather.current.weatherCode, homeWeather.current.isDay),
          verdict: homeMetrics.verdict,
        },
      ];

      const settled = await Promise.allSettled(
        targets.map((p) => fetchFullWeather(p.latitude, p.longitude).then((w) => ({ p, w }))),
      );
      for (const r of settled) {
        if (r.status === 'fulfilled') {
          const { p, w } = r.value;
          const m = scoreEscape(w);
          list.push({
            place: p,
            weather: w,
            escapeScore: m.score,
            avgTemp: m.avgTemp,
            maxRainProb: m.maxRainProb,
            aqi: m.aqi,
            mood: weatherCodeToMood(w.current.weatherCode, w.current.isDay),
            verdict: m.verdict,
          });
        }
      }
      if (!cancelled) {
        setSummaries(list);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [homePlace, homeWeather, targets]);

  const winner = summaries.reduce<TripCitySummary | null>(
    (best, cur) => (!best || cur.escapeScore > best.escapeScore ? cur : best),
    null,
  );

  async function handleAddCity(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setAdding(true);
    setAddError(null);
    try {
      const res = await searchCities(trimmed);
      if (res.length === 0) {
        setAddError(`No city found for "${trimmed}"`);
      } else {
        const picked = res[0];
        if (!targets.some((t) => t.id === picked.id) && picked.id !== homePlace.id) {
          setTargets((prev) => [...prev.slice(-2), picked]);
        }
        setQuery('');
      }
    } catch {
      setAddError('Lookup failed — try again.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      {/* Header + Add City Bar */}
      <div className="aether-glass rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-widest text-amber-200">
            <Compass className="w-3.5 h-3.5" />
            <span>Weekend Trip &amp; City Battle Mode</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-white">
            Compare Home vs. Getaway Cities
          </h2>
          <p className="text-xs text-white/70">
            Ranks the cleanest air, ideal temperature, and lowest 3-day rain risk automatically.
          </p>
        </div>

        <form onSubmit={handleAddCity} className="flex flex-col gap-1.5 w-full md:w-auto md:min-w-[280px]">
          <div className="flex items-center gap-2 rounded-full bg-white/10 border border-white/16 px-3 py-1.5">
            <Search className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Add city (e.g. Manali, Paris)..."
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/80 hover:bg-sky-400 text-xs font-semibold text-white transition cursor-pointer shrink-0"
            >
              <Plus className="w-3 h-3" />
              <span>{adding ? '...' : 'Add'}</span>
            </button>
          </div>
          {addError && <p className="text-[11px] text-rose-300 px-2">{addError}</p>}
        </form>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaries.map((item, idx) => {
          const isWinner = winner?.place.id === item.place.id && summaries.length > 1;
          const isHome = idx === 0;
          return (
            <article
              key={item.place.id}
              className={`aether-glass rounded-3xl p-5 flex flex-col justify-between gap-4 relative transition ${
                isWinner ? 'border-amber-300/60 ring-2 ring-amber-300/25' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono-tech uppercase tracking-wider text-white/60">
                      {isHome ? 'HOME CITY' : 'GETAWAY'}
                    </span>
                    <h3 className="font-display text-lg font-bold text-white">{item.place.name}</h3>
                    <p className="text-xs text-white/65">{item.place.country}</p>
                  </div>
                  {!isHome && (
                    <button
                      type="button"
                      onClick={() => setTargets((prev) => prev.filter((p) => p.id !== item.place.id))}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/25 text-white/60 hover:text-rose-200 transition cursor-pointer"
                      aria-label={`Remove ${item.place.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="min-h-[28px] flex items-center">
                  {isWinner ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-xs font-semibold text-amber-200">
                      <Trophy className="w-3.5 h-3.5" />
                      Best Weekend Escape
                    </div>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/6 border border-white/10 text-[11px] font-mono-tech text-white/60">
                      {isHome ? 'Baseline' : `#${idx + 1} Contender`}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2.5">
                    <WeatherGlyph
                      code={item.weather.current.weatherCode}
                      isDay={item.weather.current.isDay}
                      size={36}
                    />
                    <span className="font-display text-4xl font-light text-white tabular">
                      {formatTemp(item.weather.current.temperature, unit)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-mono-tech text-white/60 block">SCORE</span>
                    <span className="font-display text-xl font-bold text-emerald-300 tabular">
                      {item.escapeScore}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-white/85">{describeWeatherCode(item.weather.current.weatherCode)} · {item.verdict}</p>

                {/* Comparison Bars */}
                <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <div className="flex justify-between text-white/75 mb-0.5 tabular">
                      <span>Escape Score</span>
                      <span className="font-semibold text-white">{item.escapeScore}/100</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-300 transition-all duration-500"
                        style={{ width: `${item.escapeScore}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-white/80 tabular">
                    <span>3-Day Rain Risk</span>
                    <span className={item.maxRainProb >= 60 ? 'text-amber-300 font-semibold' : 'text-sky-200'}>
                      {item.maxRainProb}%
                    </span>
                  </div>
                  <div className="flex justify-between text-white/80 tabular">
                    <span>Air Quality</span>
                    <span className={item.aqi !== null && item.aqi <= 60 ? 'text-emerald-300 font-semibold' : 'text-white'}>
                      {item.aqi !== null ? `AQI ${item.aqi}` : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>

              {!isHome && (
                <button
                  type="button"
                  onClick={() => onJumpToCity(item.place)}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Open Live View →
                </button>
              )}
            </article>
          );
        })}

        {loading && summaries.length <= 1 && (
          <div className="aether-glass rounded-3xl p-6 col-span-full sm:col-span-2 lg:col-span-3 flex items-center justify-center text-sm text-white/75">
            Fetching live getaway forecasts...
          </div>
        )}
      </div>
    </motion.div>
  );
}
