import { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Bookmark, BookmarkCheck, Share2, Sparkles } from 'lucide-react';
import type {
  DailyLifeInsights,
  DailyPoint,
  HourlyPoint,
  Place,
  Unit,
  WeatherMood,
} from '../types/weather';
import { describeWeatherCode, formatTemp } from '../services/weatherApi';
import { WeatherOrb } from './WeatherOrb';

interface HeroCardProps {
  place: Place;
  hourPoint: HourlyPoint;
  today: DailyPoint;
  mood: WeatherMood;
  unit: Unit;
  insights: DailyLifeInsights;
  isScrubbed: boolean;
  isMoodOverridden: boolean;
  isPinned: boolean;
  reducedMotion: boolean;
  onTogglePin: () => void;
  onOpenPostcard: () => void;
}

export function HeroCard({
  place,
  hourPoint,
  today,
  mood,
  unit,
  insights,
  isScrubbed,
  isMoodOverridden,
  isPinned,
  reducedMotion,
  onTogglePin,
  onOpenPostcard,
}: HeroCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rotY = useSpring(useTransform(mx, [-0.5, 0.5], [-4.5, 4.5]), { stiffness: 180, damping: 24 });
  const rotX = useSpring(useTransform(my, [-0.5, 0.5], [4.5, -4.5]), { stiffness: 180, damping: 24 });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }
  function handleLeave() {
    mx.set(0);
    my.set(0);
  }

  return (
    <motion.section
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={reducedMotion ? undefined : { rotateX: rotX, rotateY: rotY, transformPerspective: 1000 }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="aether-glass rounded-3xl p-5 sm:p-7 relative overflow-hidden"
    >
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-xs font-medium text-white">
            <span
              className={`w-2 h-2 rounded-full ${
                isMoodOverridden
                  ? 'bg-amber-300'
                  : isScrubbed
                    ? 'bg-sky-300'
                    : 'bg-emerald-300 animate-pulse'
              }`}
            />
            {isMoodOverridden
              ? `Lab · ${mood.toUpperCase()}`
              : isScrubbed
                ? `Time-Travel · ${hourPoint.time.slice(11, 16)}`
                : 'Live Atmosphere'}
          </span>
          <span className="text-xs text-white/75 truncate">
            {place.name}
            {place.country ? `, ${place.country}` : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePin}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white transition cursor-pointer"
          >
            {isPinned ? (
              <>
                <BookmarkCheck className="w-3.5 h-3.5 text-emerald-300" />
                <span>Pinned</span>
              </>
            ) : (
              <>
                <Bookmark className="w-3.5 h-3.5" />
                <span>Pin</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenPostcard}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs text-white transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Postcard</span>
          </button>
        </div>
      </div>

      {/* Main Split: Breathing Orb + Briefing + Lifestyle Score Rings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left: Lumina Orb + Hero Temp */}
        <div className="lg:col-span-5 flex flex-col sm:flex-row items-center gap-4">
          <WeatherOrb mood={mood} size={156} reducedMotion={reducedMotion}>
            <span className="font-display text-5xl font-light tracking-tight text-white tabular drop-shadow-md">
              {formatTemp(hourPoint.temperature, unit)}
            </span>
            <span className="text-xs font-medium text-white/90 mt-0.5 capitalize">{mood}</span>
          </WeatherOrb>

          <div className="text-center sm:text-left space-y-1">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              {place.name}
            </h2>
            <p className="text-sm text-white/90 font-medium">
              {describeWeatherCode(hourPoint.weatherCode)}
            </p>
            <p className="text-xs text-white/75 tabular">
              Feels {formatTemp(hourPoint.apparentTemperature, unit)} · H {formatTemp(today.tempMax, unit)} · L{' '}
              {formatTemp(today.tempMin, unit)}
            </p>
          </div>
        </div>

        {/* Right: Daily Briefing + 4 Lifestyle Score Rings */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-white/8 border border-white/12 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Meteorological Briefing</span>
            </div>
            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">{insights.briefing}</p>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {insights.lifestyleScores.map((item) => {
              const r = 24;
              const circ = 2 * Math.PI * r;
              const offset = circ * (1 - item.score / 100);
              return (
                <div
                  key={item.id}
                  title={item.tip}
                  className="rounded-2xl bg-white/6 border border-white/10 py-2.5 px-1.5 flex flex-col items-center text-center gap-1"
                >
                  <svg viewBox="0 0 60 60" className="w-12 h-12 sm:w-14 sm:h-14">
                    <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4.2" />
                    <motion.circle
                      cx="30"
                      cy="30"
                      r={r}
                      fill="none"
                      stroke={item.color}
                      strokeWidth="4.2"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      initial={{ strokeDashoffset: circ }}
                      animate={{ strokeDashoffset: offset }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                      transform="rotate(-90 30 30)"
                    />
                    <text
                      x="30"
                      y="34"
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="700"
                      fill="#ffffff"
                      className="tabular"
                    >
                      {item.score}
                    </text>
                  </svg>
                  <span className="text-xs font-semibold text-white">{item.label}</span>
                  <span className="hidden sm:block text-[11px] text-white/65 leading-tight truncate max-w-full px-1">
                    {item.tip}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
