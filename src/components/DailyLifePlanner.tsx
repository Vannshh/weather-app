import { motion } from 'framer-motion';
import {
  Activity,
  Bike,
  Camera,
  CheckCircle2,
  Droplets,
  Gauge,
  MoonStar,
  ShieldAlert,
  Shirt,
  Sun,
  Wind,
  XCircle,
} from 'lucide-react';
import type { DailyLifeInsights } from '../types/weather';

interface DailyLifePlannerProps {
  insights: DailyLifeInsights;
}

const STATUS_STYLE: Record<'great' | 'caution' | 'avoid' | 'info', string> = {
  great: 'bg-emerald-400/18 text-emerald-200 border-emerald-400/35',
  caution: 'bg-amber-400/18 text-amber-200 border-amber-400/35',
  avoid: 'bg-rose-400/18 text-rose-200 border-rose-400/35',
  info: 'bg-sky-400/18 text-sky-200 border-sky-400/35',
};

const WINDOW_ICON: Record<string, React.ReactNode> = {
  workout: <Activity className="w-4 h-4 text-emerald-300" />,
  laundry: <Wind className="w-4 h-4 text-sky-300" />,
  commute: <Bike className="w-4 h-4 text-amber-300" />,
  golden: <Camera className="w-4 h-4 text-purple-300" />,
};

const HEALTH_ICON: Record<string, React.ReactNode> = {
  aqi: <ShieldAlert className="w-4 h-4 text-emerald-300" />,
  uv: <Sun className="w-4 h-4 text-amber-300" />,
  pressure: <Gauge className="w-4 h-4 text-sky-300" />,
  sleep: <MoonStar className="w-4 h-4 text-indigo-300" />,
};

export function DailyLifePlanner({ insights }: DailyLifePlannerProps) {
  return (
    <div className="space-y-5">
      {/* 1. Best Time Window Daily Planner */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.05 }}
        className="space-y-3"
      >
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <p className="text-[11px] font-mono-tech uppercase tracking-widest text-sky-300">01 · Daily Planner</p>
            <h3 className="font-display text-lg sm:text-xl font-semibold text-white">Best Time Windows Today</h3>
          </div>
          <span className="text-xs text-white/65 hidden sm:inline">Computed live from hourly weather &amp; solar data</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {insights.timeWindows.map((card) => (
            <article
              key={card.id}
              className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-white/30 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                    {WINDOW_ICON[card.id]}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono-tech font-semibold border ${STATUS_STYLE[card.status]}`}
                  >
                    {card.metric}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-white/70">{card.title}</p>
                  <p className="font-display text-sm font-semibold text-white mt-0.5">{card.windowLabel}</p>
                </div>
                <p className="text-xs font-medium text-white/95 leading-snug">{card.headline}</p>
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed border-t border-white/10 pt-2">{card.detail}</p>
            </article>
          ))}
        </div>
      </motion.section>

      {/* 2. Personal Health & Comfort Shield */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="space-y-3"
      >
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <p className="text-[11px] font-mono-tech uppercase tracking-widest text-emerald-300">02 · Health Shield</p>
            <h3 className="font-display text-lg sm:text-xl font-semibold text-white">Personal Health &amp; Comfort</h3>
          </div>
          <span className="text-xs text-white/65 hidden sm:inline">PM2.5, UV, pressure swings &amp; sleep comfort</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {insights.healthShield.map((card) => (
            <article
              key={card.id}
              className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-3 hover:border-white/30 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center">
                      {HEALTH_ICON[card.id]}
                    </div>
                    <span className="text-xs font-medium text-white/80">{card.title}</span>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-2xl font-bold text-white tabular">{card.value}</span>
                    <span className="text-[11px] font-mono-tech text-white/60">{card.subValue}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLE[card.status]}`}
                  >
                    {card.badge}
                  </span>
                </div>
                <p className="text-xs font-medium text-white/92 leading-snug">{card.headline}</p>
              </div>
              <p className="text-[11px] text-white/70 leading-relaxed border-t border-white/10 pt-2">{card.detail}</p>
            </article>
          ))}
        </div>
      </motion.section>

      {/* 3. Smart "Leave-the-House" Outfit & Gear Checklist */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14 }}
        className="aether-glass rounded-3xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-400/20 border border-amber-300/30 flex items-center justify-center">
              <Shirt className="w-4 h-4 text-amber-200" />
            </div>
            <div>
              <p className="text-[11px] font-mono-tech uppercase tracking-widest text-amber-200">03 · Leave-the-House Check</p>
              <h3 className="font-display text-base sm:text-lg font-semibold text-white">Smart Outfit &amp; Gear Checklist</h3>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono-tech text-white/90 tabular">
            {insights.outfit.swingSummary}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 space-y-2">
            <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Wear Today
            </p>
            <div className="flex flex-wrap gap-1.5">
              {insights.outfit.wear.map((item) => (
                <span key={item} className="px-2.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/25 text-xs text-white">
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 space-y-2">
            <p className="text-xs font-semibold text-sky-200 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5" />
              Carry With You
            </p>
            <div className="flex flex-wrap gap-1.5">
              {insights.outfit.carry.length > 0 ? (
                insights.outfit.carry.map((item) => (
                  <span key={item} className="px-2.5 py-1 rounded-full bg-sky-400/15 border border-sky-400/25 text-xs text-white">
                    {item}
                  </span>
                ))
              ) : (
                <span className="text-xs text-white/65">Nothing extra needed — travel light!</span>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 space-y-2">
            <p className="text-xs font-semibold text-white/75 flex items-center gap-1.5">
              <XCircle className="w-3.5 h-3.5" />
              Okay to Skip
            </p>
            <div className="flex flex-wrap gap-1.5">
              {insights.outfit.skip.length > 0 ? (
                insights.outfit.skip.map((item) => (
                  <span key={item} className="px-2.5 py-1 rounded-full bg-white/8 border border-white/12 text-xs text-white/75">
                    {item}
                  </span>
                ))
              ) : (
                <span className="text-xs text-white/65">Be prepared for shifting conditions.</span>
              )}
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
