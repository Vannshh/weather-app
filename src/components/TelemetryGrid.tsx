import { Cloud, Droplets, Eye, Gauge, Sunrise, Sunset, Wind } from 'lucide-react';
import type { DailyPoint, HourlyPoint, Unit } from '../types/weather';
import { formatSpeed, formatTemp, windDegreesToCompass } from '../services/weatherApi';

interface TelemetryGridProps {
  hourPoint: HourlyPoint;
  today: DailyPoint;
  unit: Unit;
}

function minutesOfDay(iso: string): number {
  if (!iso || iso.length < 16) return 720;
  return parseInt(iso.slice(11, 13), 10) * 60 + parseInt(iso.slice(14, 16), 10);
}

export function TelemetryGrid({ hourPoint, today, unit }: TelemetryGridProps) {
  const sunriseM = minutesOfDay(today.sunrise);
  const sunsetM = minutesOfDay(today.sunset);
  const nowM = minutesOfDay(hourPoint.time);
  const sunProg = Math.max(0, Math.min(1, (nowM - sunriseM) / Math.max(1, sunsetM - sunriseM)));
  const angle = Math.PI - sunProg * Math.PI;
  const r = 46;
  const cx = 64;
  const cy = 54;
  const sx = cx + r * Math.cos(angle);
  const sy = cy - r * Math.sin(angle);
  const visKm = (hourPoint.visibility / 1000).toFixed(1);

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {/* Sun / Daylight Arc */}
      <div className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-white/75">
          <Sunrise className="w-3.5 h-3.5 text-amber-300" />
          <span>Daylight Arc</span>
        </div>
        <div className="flex justify-center">
          <svg viewBox="0 0 128 62" className="w-full max-w-[140px] h-auto">
            <path
              d="M 18 54 A 46 46 0 0 1 110 54"
              fill="none"
              stroke="rgba(255,255,255,0.2)"
              strokeWidth="2"
              strokeDasharray="3 3"
            />
            {nowM >= sunriseM && nowM <= sunsetM && (
              <path
                d={`M 18 54 A 46 46 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}`}
                fill="none"
                stroke="#fde047"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
            <line x1="8" y1="54" x2="120" y2="54" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            <circle cx={sx} cy={sy} r="5" fill={hourPoint.isDay ? '#fde047' : '#a5b4fc'} />
            <circle cx={sx} cy={sy} r="10" fill={hourPoint.isDay ? '#fde047' : '#a5b4fc'} fillOpacity="0.22" />
          </svg>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono-tech text-white/80">
          <span className="inline-flex items-center gap-1">
            <Sunrise className="w-3 h-3 text-amber-200" />
            {today.sunrise.slice(11, 16)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Sunset className="w-3 h-3 text-orange-300" />
            {today.sunset.slice(11, 16)}
          </span>
        </div>
      </div>

      {/* Wind Compass */}
      <div className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-white/75">
          <Wind className="w-3.5 h-3.5 text-sky-300" />
          <span>Wind Vector</span>
        </div>
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0">
            <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
            <text x="32" y="13" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.65)">N</text>
            <text x="32" y="57" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.5)">S</text>
            <text x="54" y="35" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.5)">E</text>
            <text x="10" y="35" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.5)">W</text>
            <g transform={`rotate(${hourPoint.windDirection} 32 32)`}>
              <polygon points="32,12 36,32 32,28 28,32" fill="#38bdf8" />
              <polygon points="32,50 36,32 32,36 28,32" fill="rgba(255,255,255,0.32)" />
            </g>
            <circle cx="32" cy="32" r="2.5" fill="#fff" />
          </svg>
          <div>
            <p className="font-display text-xl font-bold text-white tabular">{formatSpeed(hourPoint.windSpeed, unit)}</p>
            <p className="text-xs text-sky-200">{windDegreesToCompass(hourPoint.windDirection)}</p>
            <p className="text-[11px] text-white/65 tabular">Gusts {formatSpeed(hourPoint.windGusts, unit)}</p>
          </div>
        </div>
      </div>

      {/* Humidity & Dew Point */}
      <div className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-white/75">
          <Droplets className="w-3.5 h-3.5 text-cyan-300" />
          <span>Humidity &amp; Dew</span>
        </div>
        <div>
          <p className="font-display text-3xl font-bold text-white tabular">{hourPoint.humidity}%</p>
          <p className="text-xs text-white/75 mt-1 tabular">Dew point {formatTemp(hourPoint.dewPoint, unit)}</p>
        </div>
        <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-200 transition-all duration-500"
            style={{ width: `${Math.min(100, Math.max(0, hourPoint.humidity))}%` }}
          />
        </div>
      </div>

      {/* Pressure, Visibility & Clouds */}
      <div className="aether-glass rounded-2xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-white/75">
          <Gauge className="w-3.5 h-3.5 text-purple-300" />
          <span>Atmosphere</span>
        </div>
        <div>
          <p className="font-display text-2xl font-bold text-white tabular">
            {Math.round(hourPoint.pressure)} <span className="text-xs font-normal text-white/65">hPa</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px] text-white/80 pt-1 border-t border-white/10">
          <span className="inline-flex items-center gap-1 tabular">
            <Eye className="w-3 h-3 text-sky-300" />
            {visKm} km
          </span>
          <span className="inline-flex items-center gap-1 tabular">
            <Cloud className="w-3 h-3 text-slate-200" />
            {hourPoint.cloudCover}%
          </span>
        </div>
      </div>
    </section>
  );
}
