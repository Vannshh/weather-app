import { useEffect, useRef } from 'react';
import type { WeatherMood } from '../types/weather';

export const ORB_COLORS: Record<WeatherMood, [string, string, string]> = {
  clear: ['#fbbf24', '#fb7185', '#38bdf8'],
  clouds: ['#94a3b8', '#60a5fa', '#cbd5e1'],
  fog: ['#94a3b8', '#64748b', '#e2e8f0'],
  rain: ['#38bdf8', '#0ea5e9', '#6366f1'],
  snow: ['#e0f2fe', '#7dd3fc', '#818cf8'],
  storm: ['#a855f7', '#38bdf8', '#f43f5e'],
  night: ['#818cf8', '#38bdf8', '#c084fc'],
};

interface WeatherOrbProps {
  mood: WeatherMood;
  size?: number;
  reducedMotion?: boolean;
  children?: React.ReactNode;
}

export function WeatherOrb({ mood, size = 168, reducedMotion = false, children }: WeatherOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef({ mood, reducedMotion });
  moodRef.current = { mood, reducedMotion };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;

    function draw(now: number) {
      const t = moodRef.current.reducedMotion ? 1.5 : now / 1000;
      const cols = ORB_COLORS[moodRef.current.mood];
      const cx = size / 2;
      const cy = size / 2;
      const r = size * 0.34;

      ctx!.clearRect(0, 0, size, size);

      // Ambient outer glow
      const halo = ctx!.createRadialGradient(cx, cy, r * 0.25, cx, cy, size * 0.5);
      halo.addColorStop(0, `${cols[0]}66`);
      halo.addColorStop(0.55, `${cols[1]}28`);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx!.fillStyle = halo;
      ctx!.fillRect(0, 0, size, size);

      // Orbiting fluid plasma blobs
      for (let i = 0; i < 3; i++) {
        const a = t * (0.75 + i * 0.22) + i * 2.094;
        const ox = cx + Math.cos(a) * r * 0.24;
        const oy = cy + Math.sin(a * 1.15) * r * 0.22;
        const br = r * (0.82 + Math.sin(t * 1.6 + i) * 0.08);
        const g = ctx!.createRadialGradient(ox, oy, 2, ox, oy, br);
        g.addColorStop(0, `${cols[i]}D9`);
        g.addColorStop(1, `${cols[i]}00`);
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(ox, oy, br, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Specular glass shell rim
      const rim = ctx!.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rim.addColorStop(0, 'rgba(255,255,255,0.58)');
      rim.addColorStop(0.5, 'rgba(255,255,255,0.14)');
      rim.addColorStop(1, 'rgba(255,255,255,0.34)');
      ctx!.strokeStyle = rim;
      ctx!.lineWidth = 1.4;
      ctx!.beginPath();
      ctx!.arc(cx, cy, r, 0, Math.PI * 2);
      ctx!.stroke();

      if (!moodRef.current.reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" aria-hidden="true" />
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {children}
      </div>
    </div>
  );
}
