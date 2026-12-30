import { useEffect, useRef } from 'react';
import type { Place } from '../types/weather';

interface WeatherGlobeProps {
  activePlace: Place;
  pinnedPlaces: Place[];
  onSelectPlace: (place: Place) => void;
  reducedMotion?: boolean;
}

interface Dot {
  lat: number;
  lon: number;
}

// Precompute evenly distributed Fibonacci sphere dots
const SPHERE_DOTS: Dot[] = (() => {
  const dots: Dot[] = [];
  const N = 420;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const lat = Math.asin(y);
    const lon = goldenAngle * i;
    dots.push({ lat, lon });
  }
  return dots;
})();

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

// Approximate subsolar longitude from current UTC time
function getSubsolarLon(): number {
  const now = new Date();
  const utcHours = now.getUTCHours() + now.getUTCMinutes() / 60;
  return toRad((12 - utcHours) * 15);
}

export function WeatherGlobe({
  activePlace,
  pinnedPlaces,
  onSelectPlace,
  reducedMotion = false,
}: WeatherGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotRef = useRef({
    lon: -toRad(activePlace.longitude),
    lat: toRad(activePlace.latitude) * 0.65,
    targetLon: -toRad(activePlace.longitude),
    targetLat: toRad(activePlace.latitude) * 0.65,
    dragging: false,
    lastX: 0,
    lastY: 0,
    autoLock: true,
  });

  const dataRef = useRef({ activePlace, pinnedPlaces, onSelectPlace, reducedMotion });
  dataRef.current = { activePlace, pinnedPlaces, onSelectPlace, reducedMotion };

  // Smoothly spin to activePlace when changed
  useEffect(() => {
    rotRef.current.targetLon = -toRad(activePlace.longitude);
    rotRef.current.targetLat = Math.max(-0.9, Math.min(0.9, toRad(activePlace.latitude) * 0.7));
    rotRef.current.autoLock = true;
  }, [activePlace.id, activePlace.latitude, activePlace.longitude]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const R = size * 0.4;
    let rafId = 0;

    function project(lat: number, lon: number, rotLon: number, rotLat: number) {
      const lam = lon + rotLon;
      const cosLat = Math.cos(lat);
      const x = cosLat * Math.sin(lam);
      const y0 = Math.sin(lat);
      const z0 = cosLat * Math.cos(lam);
      const cosR = Math.cos(rotLat);
      const sinR = Math.sin(rotLat);
      const y = y0 * cosR - z0 * sinR;
      const z = y0 * sinR + z0 * cosR;
      return { x: cx + x * R, y: cy - y * R, z };
    }

    function draw(now: number) {
      const st = rotRef.current;
      const { activePlace: active, pinnedPlaces: pinned, reducedMotion: rm } = dataRef.current;
      const t = now / 1000;

      if (!st.dragging) {
        if (st.autoLock) {
          let diffLon = st.targetLon - st.lon;
          while (diffLon > Math.PI) diffLon -= Math.PI * 2;
          while (diffLon < -Math.PI) diffLon += Math.PI * 2;
          st.lon += diffLon * (rm ? 1 : 0.08);
          st.lat += (st.targetLat - st.lat) * (rm ? 1 : 0.08);
        } else if (!rm) {
          st.lon += 0.0022;
        }
      }

      ctx!.clearRect(0, 0, size, size);

      // Atmospheric outer glow
      const halo = ctx!.createRadialGradient(cx, cy, R * 0.72, cx, cy, R * 1.24);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx!.fillStyle = halo;
      ctx!.fillRect(0, 0, size, size);

      // Core dark sphere
      const bodyGrad = ctx!.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
      bodyGrad.addColorStop(0, 'rgba(30, 58, 108, 0.85)');
      bodyGrad.addColorStop(1, 'rgba(7, 13, 28, 0.94)');
      ctx!.fillStyle = bodyGrad;
      ctx!.beginPath();
      ctx!.arc(cx, cy, R, 0, Math.PI * 2);
      ctx!.fill();

      // Dotted globe with real-time solar day/night terminator
      const subsolar = getSubsolarLon();
      for (const dot of SPHERE_DOTS) {
        const p = project(dot.lat, dot.lon, st.lon, st.lat);
        if (p.z < -0.02) continue;
        const lit = Math.cos(dot.lon - subsolar) * Math.cos(dot.lat);
        const isDaySide = lit > 0;
        const alpha = (0.16 + Math.max(0, p.z) * 0.72) * (isDaySide ? 1 : 0.35);
        ctx!.fillStyle = isDaySide
          ? `rgba(125, 211, 252, ${alpha.toFixed(2)})`
          : `rgba(148, 163, 184, ${(alpha * 0.85).toFixed(2)})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, 0.9 + p.z * 0.95, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Globe rim
      ctx!.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx!.lineWidth = 1.2;
      ctx!.beginPath();
      ctx!.arc(cx, cy, R, 0, Math.PI * 2);
      ctx!.stroke();

      // City pins (deduped)
      const uniquePins = new Map<string, Place>();
      pinned.forEach((p) => uniquePins.set(p.id, p));
      uniquePins.set(active.id, active);

      for (const place of uniquePins.values()) {
        const p = project(toRad(place.latitude), toRad(place.longitude), st.lon, st.lat);
        if (p.z <= 0) continue;
        const isActive = place.id === active.id;
        if (isActive) {
          const pulse = 7 + Math.sin(t * 3.5) * 3;
          ctx!.strokeStyle = 'rgba(251, 191, 36, 0.75)';
          ctx!.lineWidth = 1.5;
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, pulse, 0, Math.PI * 2);
          ctx!.stroke();
          ctx!.fillStyle = '#fbbf24';
        } else {
          ctx!.fillStyle = '#38bdf8';
        }
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, isActive ? 4 : 2.8, 0, Math.PI * 2);
        ctx!.fill();
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function onPointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    rotRef.current.dragging = true;
    rotRef.current.autoLock = false;
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!rotRef.current.dragging) return;
    const dx = e.clientX - rotRef.current.lastX;
    const dy = e.clientY - rotRef.current.lastY;
    rotRef.current.lastX = e.clientX;
    rotRef.current.lastY = e.clientY;
    rotRef.current.lon += dx * 0.008;
    rotRef.current.lat = Math.max(-1.05, Math.min(1.05, rotRef.current.lat + dy * 0.008));
  }
  function onPointerUp() {
    rotRef.current.dragging = false;
  }

  return (
    <section className="aether-glass rounded-3xl p-5 flex flex-col items-center gap-3">
      <div className="w-full flex items-center justify-between">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Live Earth Globe</h3>
          <p className="text-xs text-white/65">Drag to orbit · Bright side = live daylight</p>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-amber-400/18 border border-amber-300/30 text-[11px] font-mono-tech text-amber-200 tabular">
          {activePlace.latitude.toFixed(1)}°, {activePlace.longitude.toFixed(1)}°
        </span>
      </div>

      <canvas
        ref={canvasRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{ width: 250, height: 250 }}
        className="cursor-grab active:cursor-grabbing touch-none"
        aria-label="Interactive 3D weather globe"
      />

      {pinnedPlaces.length > 0 && (
        <div className="w-full flex flex-wrap justify-center gap-1.5 pt-1">
          {pinnedPlaces.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPlace(p)}
              className={`px-2.5 py-1 rounded-full text-xs transition cursor-pointer ${
                p.id === activePlace.id
                  ? 'bg-amber-400/25 border border-amber-300/50 text-amber-100 font-semibold'
                  : 'bg-white/8 border border-white/12 text-white/80 hover:bg-white/15'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
