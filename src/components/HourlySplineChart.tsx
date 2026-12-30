import { useState } from 'react';
import { Droplets } from 'lucide-react';
import type { HourlyPoint, Unit } from '../types/weather';
import { formatTemp, formatTempNumber } from '../services/weatherApi';
import { WeatherGlyph } from './WeatherGlyph';

interface HourlySplineChartProps {
  hourlySlice: HourlyPoint[];
  activeOffset: number;
  onSelectOffset: (offset: number) => void;
  unit: Unit;
}

export function HourlySplineChart({
  hourlySlice,
  activeOffset,
  onSelectOffset,
  unit,
}: HourlySplineChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const data = hourlySlice.slice(0, 18);
  if (data.length < 2) return null;

  const temps = data.map((p) => formatTempNumber(p.temperature, unit));
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(1, maxT - minT);

  const W = 720;
  const H = 170;
  const padX = 24;
  const padTop = 30;
  const padBot = 36;

  const pts = data.map((p, i) => ({
    x: padX + (i / (data.length - 1)) * (W - padX * 2),
    y: padTop + (1 - (temps[i] - minT) / span) * (H - padTop - padBot),
    p,
    t: temps[i],
  }));

  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const cx = (pts[i - 1].x + pts[i].x) / 2;
    linePath += ` C ${cx.toFixed(1)} ${pts[i - 1].y.toFixed(1)}, ${cx.toFixed(1)} ${pts[i].y.toFixed(1)}, ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H - padBot} L ${pts[0].x.toFixed(1)} ${H - padBot} Z`;

  const focusIdx = hoverIdx ?? Math.min(activeOffset, pts.length - 1);
  const focus = pts[focusIdx] ?? pts[0];

  return (
    <section className="aether-glass rounded-3xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Hourly Curve & Rain Risk</h3>
          <p className="text-xs text-white/65">Hover or click any hour to jump the sky & metrics</p>
        </div>
        <div className="flex items-center gap-3 text-xs bg-white/8 border border-white/12 rounded-full px-3 py-1">
          <WeatherGlyph code={focus.p.weatherCode} isDay={focus.p.isDay} size={18} />
          <span className="font-mono-tech text-white/80">
            {focusIdx === 0 ? 'Now' : focus.p.time.slice(11, 16)}
          </span>
          <span className="font-semibold text-white tabular">{formatTemp(focus.p.temperature, unit)}</span>
          <span className="inline-flex items-center gap-1 text-sky-300 tabular">
            <Droplets className="w-3 h-3" />
            {focus.p.precipitationProbability}%
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto no-scrollbar">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px] h-auto select-none">
          <defs>
            <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="tempStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#fb7185" />
            </linearGradient>
          </defs>

          {/* Precipitation probability subtle background bars */}
          {pts.map((pt, i) => {
            const barH = (pt.p.precipitationProbability / 100) * 34;
            if (barH < 1) return null;
            return (
              <rect
                key={`rain-${i}`}
                x={pt.x - 7}
                y={H - padBot - barH}
                width={14}
                height={barH}
                rx={3}
                fill="rgba(56,189,248,0.22)"
              />
            );
          })}

          <path d={areaPath} fill="url(#tempFill)" />
          <path d={linePath} fill="none" stroke="url(#tempStroke)" strokeWidth="2.8" strokeLinecap="round" />

          {/* Focus vertical guide */}
          <line
            x1={focus.x}
            y1={padTop - 8}
            x2={focus.x}
            y2={H - padBot}
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Interactive nodes */}
          {pts.map((pt, i) => {
            const isSel = i === focusIdx;
            const showLabel = i % 2 === 0 || isSel;
            return (
              <g
                key={pt.p.time}
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onClick={() => onSelectOffset(i)}
              >
                <rect x={pt.x - 18} y={0} width={36} height={H} fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSel ? 5.5 : 2.5}
                  fill={isSel ? '#ffffff' : 'rgba(255,255,255,0.7)'}
                  stroke={isSel ? '#38bdf8' : 'none'}
                  strokeWidth={isSel ? 2.5 : 0}
                />
                {showLabel && (
                  <>
                    <text
                      x={pt.x}
                      y={pt.y - 11}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight={isSel ? '700' : '500'}
                      fill={isSel ? '#ffffff' : 'rgba(255,255,255,0.8)'}
                      className="tabular"
                    >
                      {pt.t}°
                    </text>
                    <text
                      x={pt.x}
                      y={H - 12}
                      textAnchor="middle"
                      fontSize="11"
                      fill={isSel ? '#7dd3fc' : 'rgba(255,255,255,0.62)'}
                      className="font-mono-tech"
                    >
                      {i === 0 ? 'Now' : pt.p.time.slice(11, 16)}
                    </text>
                  </>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}
