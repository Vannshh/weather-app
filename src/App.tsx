import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  ExternalLink,
  Headphones,
  LayoutDashboard,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  FullWeatherData,
  Place,
  QueryResponse,
  Unit,
  WeatherMood,
  WorkspaceTab,
} from './types/weather';
import {
  DEFAULT_PLACE,
  detectUserLocation,
  fetchFullWeather,
  formatTemp,
  weatherCodeToMood,
} from './services/weatherApi';
import { answerWeatherQuery, computeInsights } from './services/lifeInsights';
import { soundEngine, type SoundLevels } from './services/soundEngine';
import { AtmosphereCanvas } from './components/AtmosphereCanvas';
import { CommandBar } from './components/CommandBar';
import { HeroCard } from './components/HeroCard';
import { TimeTravelScrubber } from './components/TimeTravelScrubber';
import { HourlySplineChart } from './components/HourlySplineChart';
import { DailyLifePlanner } from './components/DailyLifePlanner';
import { TelemetryGrid } from './components/TelemetryGrid';
import { ForecastList } from './components/ForecastList';
import { WeatherGlobe } from './components/WeatherGlobe';
import { TripComparePanel } from './components/TripComparePanel';
import { FocusCompanion } from './components/FocusCompanion';
import { AtmosphereLab } from './components/AtmosphereLab';
import { PostcardModal } from './components/PostcardModal';

const PINNED_KEY = 'aether_pinned_cities_v1';
const UNIT_KEY = 'aether_unit_v1';

function loadPinned(): Place[] {
  try {
    const raw = localStorage.getItem(PINNED_KEY);
    if (!raw) return [DEFAULT_PLACE];
    const parsed = JSON.parse(raw) as Place[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_PLACE];
  } catch {
    return [DEFAULT_PLACE];
  }
}

export default function App() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [weather, setWeather] = useState<FullWeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [unit, setUnit] = useState<Unit>(() => {
    try {
      return localStorage.getItem(UNIT_KEY) === 'F' ? 'F' : 'C';
    } catch {
      return 'C';
    }
  });
  const [pinned, setPinned] = useState<Place[]>(loadPinned);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [hourOffset, setHourOffset] = useState(0);
  const [playingDay, setPlayingDay] = useState(false);
  const [moodOverride, setMoodOverride] = useState<WeatherMood | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [postcardOpen, setPostcardOpen] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundLevels, setSoundLevels] = useState<SoundLevels>(() => soundEngine.getLevels());

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_KEY, JSON.stringify(pinned));
    } catch {
      // ignore storage quota errors
    }
  }, [pinned]);

  useEffect(() => {
    try {
      localStorage.setItem(UNIT_KEY, unit);
    } catch {
      // ignore
    }
  }, [unit]);

  const loadPlace = useCallback(async (target: Place) => {
    setPlace(target);
    setLoading(true);
    setError(null);
    setHourOffset(0);
    setPlayingDay(false);
    try {
      const data = await fetchFullWeather(target.latitude, target.longitude);
      setWeather(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch weather data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUseLocation = useCallback(async () => {
    setLocating(true);
    try {
      const detected = await detectUserLocation();
      await loadPlace(detected);
    } finally {
      setLocating(false);
    }
  }, [loadPlace]);

  // Initial load: detect user location (with IP + Meerut fallback)
  useEffect(() => {
    void handleUseLocation();
  }, [handleUseLocation]);

  const activeHourPoint = useMemo(() => {
    if (!weather) return null;
    const idx = Math.min(weather.currentIndex + hourOffset, weather.hourly.length - 1);
    return weather.hourly[idx] ?? weather.hourly[0];
  }, [weather, hourOffset]);

  const hourly24 = useMemo(() => {
    if (!weather) return [];
    return weather.hourly.slice(weather.currentIndex, weather.currentIndex + 24);
  }, [weather]);

  const derivedMood: WeatherMood = useMemo(() => {
    if (moodOverride) return moodOverride;
    if (!activeHourPoint) return 'clear';
    return weatherCodeToMood(activeHourPoint.weatherCode, activeHourPoint.isDay);
  }, [moodOverride, activeHourPoint]);

  const activeHourOfDay = useMemo(() => {
    if (moodOverride === 'night') return 23;
    if (moodOverride === 'clear') return 13;
    if (!activeHourPoint) return 13;
    return parseInt(activeHourPoint.time.slice(11, 13), 10) || 12;
  }, [moodOverride, activeHourPoint]);

  const insights = useMemo(() => {
    if (!weather) return null;
    return computeInsights(weather, hourOffset, unit);
  }, [weather, hourOffset, unit]);

  const isPinned = pinned.some((p) => p.id === place.id);

  function togglePin() {
    setPinned((prev) =>
      prev.some((p) => p.id === place.id)
        ? prev.filter((p) => p.id !== place.id)
        : [place, ...prev].slice(0, 6),
    );
  }

  async function toggleSound() {
    const next = !soundEnabled;
    setSoundEnabled(next);
    await soundEngine.setEnabled(next);
  }

  function updateSoundLevels(next: Partial<SoundLevels>) {
    const merged = { ...soundLevels, ...next };
    setSoundLevels(merged);
    soundEngine.setLevels(merged);
  }

  const handleLightning = useCallback(() => {
    soundEngine.triggerThunder();
  }, []);

  function handleAskQuestion(q: string): QueryResponse {
    if (!insights || !activeHourPoint) {
      return { category: 'Status', answer: 'Weather data is still loading — try again in a moment.' };
    }
    return answerWeatherQuery(q, insights, activeHourPoint, unit);
  }

  function handleCommandAction(action: NonNullable<QueryResponse['action']>) {
    if (action.type === 'mood') setMoodOverride(action.value as WeatherMood);
    else if (action.type === 'live') setMoodOverride(null);
    else if (action.type === 'tab') setActiveTab(action.value as WorkspaceTab);
    else if (action.type === 'postcard') setPostcardOpen(true);
  }

  return (
    <div className="min-h-screen relative text-white pb-32">
      <AtmosphereCanvas
        mood={derivedMood}
        hourOfDay={activeHourOfDay}
        reducedMotion={reducedMotion}
        onLightning={handleLightning}
      />

      <div className={`relative z-10 max-w-7xl mx-auto px-4 sm:px-6 ${zenMode ? 'pt-10' : 'pt-4 sm:pt-6'} space-y-5`}>
        {/* Top Navigation Chrome (Hidden in Zen Focus Mode) */}
        {!zenMode && (
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Brand */}
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400 via-indigo-400 to-amber-300 p-[1.5px] shadow-lg">
                  <div className="w-full h-full rounded-[14px] bg-[#0b1222] flex items-center justify-center">
                    <span className="font-display font-bold text-base bg-gradient-to-r from-sky-300 to-amber-200 bg-clip-text text-transparent">
                      S
                    </span>
                  </div>
                </div>
                <div>
                  <h1 className="font-display text-lg font-bold tracking-tight text-white leading-none">
                    SkyPulse
                  </h1>
                  <p className="text-[11px] font-mono-tech text-white/65">Atmospheric Life &amp; Focus OS</p>
                </div>
              </div>

              {/* Workspace Tabs */}
              <nav className="aether-glass rounded-full p-1 inline-flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
                {[
                  { id: 'overview', label: 'Overview & Planner', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
                  { id: 'compare', label: 'Trip & City Battle', icon: <Compass className="w-3.5 h-3.5" /> },
                  { id: 'focus', label: 'Focus Studio', icon: <Headphones className="w-3.5 h-3.5" /> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as WorkspaceTab)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>

              {/* Right Utility Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleSound()}
                  title={soundEnabled ? 'Mute living soundscape' : 'Enable living soundscape'}
                  aria-label={soundEnabled ? 'Mute living soundscape' : 'Enable living soundscape'}
                  className={`p-2 rounded-full border transition cursor-pointer ${
                    soundEnabled
                      ? 'bg-sky-400/25 border-sky-300/50 text-sky-100'
                      : 'aether-pill text-white/80 hover:text-white'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <div className="aether-pill rounded-full p-0.5 inline-flex items-center text-xs font-semibold">
                  {(['C', 'F'] as Unit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                        unit === u ? 'bg-white text-slate-900' : 'text-white/75 hover:text-white'
                      }`}
                    >
                      °{u}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadPlace(place)}
                  title="Refresh live weather"
                  aria-label="Refresh live weather"
                  className="aether-pill p-2 rounded-full text-white/80 hover:text-white transition cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-sky-300' : ''}`} />
                </button>
              </div>
            </div>

            {/* Shimmering Command & Voice Search Bar */}
            <CommandBar
              onSelectPlace={(p) => {
                void loadPlace(p);
                setActiveTab('overview');
              }}
              onUseLocation={() => void handleUseLocation()}
              onAskQuestion={handleAskQuestion}
              onCommandAction={handleCommandAction}
              locating={locating}
            />

            {/* Pinned Multi-City Dock */}
            {pinned.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-mono-tech uppercase tracking-wider text-white/55 mr-1 shrink-0">
                  Saved:
                </span>
                {pinned.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => void loadPlace(p)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition whitespace-nowrap cursor-pointer shrink-0 ${
                      p.id === place.id
                        ? 'bg-white/22 border border-white/40 text-white'
                        : 'aether-pill text-white/75 hover:text-white hover:bg-white/15'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </header>
        )}

        {/* Loading / Error State */}
        {error && (
          <div className="aether-glass rounded-2xl p-4 border-rose-400/40 flex items-center justify-between gap-3 text-sm text-rose-100">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadPlace(place)}
              className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {!weather || !activeHourPoint || !insights ? (
          <div className="aether-glass rounded-3xl p-12 text-center space-y-3">
            <div className="w-10 h-10 mx-auto rounded-full border-2 border-white/20 border-t-sky-300 animate-spin" />
            <p className="font-display text-lg font-medium text-white">Syncing live atmospheric data...</p>
            <p className="text-xs text-white/65">Fetching weather, solar radiation, UV &amp; air quality from Open-Meteo</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {activeTab === 'overview' && !zenMode && (
              <motion.main
                key="overview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-5"
              >
                <HeroCard
                  place={place}
                  hourPoint={activeHourPoint}
                  today={weather.daily[0]}
                  mood={derivedMood}
                  unit={unit}
                  insights={insights}
                  isScrubbed={hourOffset > 0}
                  isMoodOverridden={moodOverride !== null}
                  isPinned={isPinned}
                  reducedMotion={reducedMotion}
                  onTogglePin={togglePin}
                  onOpenPostcard={() => setPostcardOpen(true)}
                />

                <TimeTravelScrubber
                  hourlySlice={hourly24}
                  offset={hourOffset}
                  onChangeOffset={(next) => {
                    setHourOffset(next);
                    if (moodOverride) setMoodOverride(null);
                  }}
                  playing={playingDay}
                  onTogglePlay={() => setPlayingDay((p) => !p)}
                  unit={unit}
                />

                <HourlySplineChart
                  hourlySlice={hourly24}
                  activeOffset={hourOffset}
                  onSelectOffset={(i) => {
                    setPlayingDay(false);
                    setHourOffset(i);
                    if (moodOverride) setMoodOverride(null);
                  }}
                  unit={unit}
                />

                <TelemetryGrid hourPoint={activeHourPoint} today={weather.daily[0]} unit={unit} />

                <DailyLifePlanner insights={insights} />

                {/* 7-Day Forecast + Interactive 3D Globe */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7">
                    <ForecastList daily={weather.daily} unit={unit} />
                  </div>
                  <div className="lg:col-span-5">
                    <WeatherGlobe
                      activePlace={place}
                      pinnedPlaces={pinned}
                      onSelectPlace={(p) => void loadPlace(p)}
                      reducedMotion={reducedMotion}
                    />
                  </div>
                </div>
              </motion.main>
            )}

            {activeTab === 'compare' && !zenMode && (
              <motion.main key="compare" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <TripComparePanel
                  homePlace={place}
                  homeWeather={weather}
                  unit={unit}
                  onJumpToCity={(p) => {
                    void loadPlace(p);
                    setActiveTab('overview');
                  }}
                />
              </motion.main>
            )}

            {(activeTab === 'focus' || zenMode) && (
              <motion.main key="focus" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <FocusCompanion
                  soundEnabled={soundEnabled}
                  onToggleSound={() => void toggleSound()}
                  soundLevels={soundLevels}
                  onChangeSoundLevels={updateSoundLevels}
                  zenMode={zenMode}
                  onToggleZen={() => setZenMode((z) => !z)}
                  cityName={place.name}
                  tempLabel={formatTemp(activeHourPoint.temperature, unit)}
                />
              </motion.main>
            )}
          </AnimatePresence>
        )}

        {/* Footer */}
        {!zenMode && (
          <footer className="pt-4 pb-6 text-center text-xs text-white/65 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>
              Crafted by <strong className="text-white/90">Vansh</strong>
            </span>
            <span>·</span>
            <a
              href="https://github.com/Vannshh"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-200 hover:text-white transition underline underline-offset-2"
            >
              GitHub
              <ExternalLink className="w-3 h-3" />
            </a>
            <span>·</span>
            <span>Powered by Open-Meteo (100% Free &amp; Keyless)</span>
          </footer>
        )}
      </div>

      {/* Floating Atmosphere Lab Director Dock */}
      <AtmosphereLab
        moodOverride={moodOverride}
        onChangeMood={setMoodOverride}
        reducedMotion={reducedMotion}
        onToggleMotion={() => setReducedMotion((m) => !m)}
      />

      {/* Shareable PNG Weather Postcard Modal */}
      {activeHourPoint && insights && (
        <PostcardModal
          open={postcardOpen}
          onClose={() => setPostcardOpen(false)}
          place={place}
          hourPoint={activeHourPoint}
          mood={derivedMood}
          unit={unit}
          insights={insights}
        />
      )}
    </div>
  );
}
