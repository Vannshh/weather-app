import { useEffect, useRef } from 'react';
import type { WeatherMood } from '../types/weather';

interface AtmosphereCanvasProps {
  mood: WeatherMood;
  hourOfDay: number; // 0..23
  reducedMotion: boolean;
  onLightning?: () => void;
}

const SKY_PALETTES: Record<WeatherMood, { top: string; mid: string; bot: string }> = {
  clear: { top: '#134e9e', mid: '#2f82d8', bot: '#6db3e8' },
  clouds: { top: '#2b3f57', mid: '#4e6780', bot: '#7a90a6' },
  fog: { top: '#3c4a57', mid: '#63717d', bot: '#8b97a2' },
  rain: { top: '#142230', mid: '#273c52', bot: '#465d75' },
  snow: { top: '#2e4359', mid: '#56708c', bot: '#8ea5bd' },
  storm: { top: '#090d16', mid: '#171f33', bot: '#2f3750' },
  night: { top: '#050814', mid: '#0d1a3d', bot: '#1b2e61' },
};

const LAND_PALETTES: Record<WeatherMood, [string, string, string]> = {
  clear: ['#2d567c', '#1e424a', '#0f282a'],
  clouds: ['#334556', '#26383d', '#152427'],
  fog: ['#4f5c66', '#3f4b54', '#2d3940'],
  rain: ['#223140', '#18282b', '#0d181c'],
  snow: ['#6e859c', '#53687f', '#36485e'],
  storm: ['#181f2c', '#121922', '#090d14'],
  night: ['#111c36', '#0c1628', '#060c18'],
};

function getTimePalette(mood: WeatherMood, hour: number): { top: string; mid: string; bot: string } {
  if (mood === 'storm' || mood === 'fog') return SKY_PALETTES[mood];
  if (mood === 'night' || hour < 5 || hour >= 20) {
    return SKY_PALETTES.night;
  }
  // Dawn (5..7)
  if (hour >= 5 && hour < 7) {
    return { top: '#1e2b58', mid: '#6d4570', bot: '#d47c5d' };
  }
  // Golden Sunset (17..19)
  if (hour >= 17 && hour <= 19) {
    return { top: '#1f2854', mid: '#804163', bot: '#d97a4a' };
  }
  return SKY_PALETTES[mood];
}

function makeCloudSprite(rgb: string): HTMLCanvasElement {
  const w = 420;
  const h = 200;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const blobs = [
    [0.28, 0.62, 0.2],
    [0.45, 0.45, 0.26],
    [0.62, 0.55, 0.22],
    [0.78, 0.64, 0.16],
    [0.5, 0.7, 0.24],
    [0.35, 0.5, 0.16],
    [0.68, 0.4, 0.14],
  ];
  for (const [bx, by, br] of blobs) {
    const x = bx * w;
    const y = by * h;
    const r = br * w * 0.6;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb}, 0.52)`);
    gr.addColorStop(0.6, `rgba(${rgb}, 0.2)`);
    gr.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function makeFogSprite(rgb: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 240;
  const g = c.getContext('2d')!;
  g.translate(300, 120);
  g.scale(1, 0.4);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 300);
  gr.addColorStop(0, `rgba(${rgb}, 0.46)`);
  gr.addColorStop(0.55, `rgba(${rgb}, 0.18)`);
  gr.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = gr;
  g.fillRect(-300, -300, 600, 600);
  return c;
}

function makeFlakeSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.68)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return c;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

interface Bolt {
  pts: Array<[number, number]>;
  branches: Array<Array<[number, number]>>;
  life: number;
}

export function AtmosphereCanvas({
  mood,
  hourOfDay,
  reducedMotion,
  onLightning,
}: AtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ mood, hourOfDay, reducedMotion, onLightning });
  stateRef.current = { mood, hourOfDay, reducedMotion, onLightning };

  const palette = getTimePalette(mood, hourOfDay);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprFlake = makeFlakeSprite();
    let sprCloud = makeCloudSprite('255,255,255');
    let sprFog = makeFogSprite('210,220,232');
    let W = window.innerWidth;
    let H = window.innerHeight;
    let rafId = 0;
    let lastT = performance.now();
    let lastMoodKey = '';

    let clouds: Array<{ x: number; y: number; s: number; v: number; a: number; p: number }> = [];
    let fogBands: Array<{ x: number; y: number; s: number; v: number; a: number }> = [];
    let rainL: Array<Array<{ x: number; y: number; len: number; v: number }>> = [[], [], []];
    let snowL: Array<Array<{ x: number; y: number; r: number; v: number; p: number; sw: number }>> = [[], [], []];
    let stars: Array<{ x: number; y: number; r: number; p: number; tw: number }> = [];
    let ripples: Array<{ x: number; y: number; r: number; a: number }> = [];
    let land: Array<{ c: HTMLCanvasElement; depth: number }> = [];
    let bolt: Bolt | null = null;
    let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    let nextBolt = 2.8;
    let nextShoot = 5.5;
    let px = 0;
    let tx = 0;

    function buildLandscape(activeMood: WeatherMood) {
      land = [];
      const pal = LAND_PALETTES[activeMood];
      const W2 = Math.ceil(W * 1.1) + 24;
      const defs = [
        { base: 0.74, depth: 0.4, mount: true, col: pal[0], trees: false },
        { base: 0.85, depth: 1, mount: false, col: pal[1], trees: false },
        { base: 0.94, depth: 1.8, mount: false, col: pal[2], trees: true },
      ];
      for (const d of defs) {
        const c = document.createElement('canvas');
        c.width = W2;
        c.height = H;
        const g = c.getContext('2d')!;
        const p1 = rand(0, 9);
        const p2 = rand(0, 9);
        const ridge = (x: number) =>
          H * d.base -
          (d.mount
            ? Math.abs(Math.sin(x * 0.0045 + p1)) * H * 0.12 +
              Math.abs(Math.sin(x * 0.012 + p2)) * H * 0.035
            : Math.sin(x * 0.006 + p1) * H * 0.025 + Math.sin(x * 0.015 + p2) * H * 0.012);
        g.fillStyle = d.col;
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W2; x += 6) g.lineTo(x, ridge(x));
        g.lineTo(W2, H);
        g.closePath();
        g.fill();

        if (d.trees) {
          g.fillStyle = activeMood === 'snow' ? '#253547' : '#081116';
          for (let x = 8; x < W2; x += rand(24, 42)) {
            const y = ridge(x) + 3;
            const th = rand(24, 48) * (H / 860 + 0.35);
            const tw = th * 0.36;
            for (let k = 0; k < 3; k++) {
              const ty = y - th * k * 0.28;
              const w = tw * (1 - k * 0.22);
              g.beginPath();
              g.moveTo(x, ty - th * 0.45);
              g.lineTo(x - w, ty);
              g.lineTo(x + w, ty);
              g.closePath();
              g.fill();
            }
          }
        }
        land.push({ c, depth: d.depth });
      }
    }

    function initScene(activeMood: WeatherMood, activeHour: number) {
      const isDark = activeMood === 'night' || activeHour < 6 || activeHour >= 19;
      const small = W < 700;
      const area = W * H;

      clouds = [];
      fogBands = [];
      rainL = [[], [], []];
      snowL = [[], [], []];
      stars = [];
      ripples = [];
      bolt = null;
      shoot = null;

      const cRgb =
        activeMood === 'storm'
          ? '46,54,74'
          : activeMood === 'rain'
            ? '92,108,130'
            : activeMood === 'snow'
              ? '216,228,242'
              : activeMood === 'fog'
                ? '188,198,210'
                : isDark
                  ? '120,140,192'
                  : '255,255,255';
      sprCloud = makeCloudSprite(cRgb);
      sprFog = makeFogSprite(cRgb);
      buildLandscape(activeMood);

      const cCount = { clear: 4, clouds: 8, rain: 8, storm: 10, snow: 7, fog: 0, night: 4 }[activeMood];
      const baseA = { storm: 0.85, rain: 0.72, clouds: 0.65, snow: 0.55, clear: 0.45, fog: 0, night: 0.28 }[activeMood];
      for (let i = 0; i < cCount; i++) {
        clouds.push({
          x: rand(-200, W),
          y: rand(-20, H * 0.48),
          s: rand(0.8, 1.8) * (small ? 0.68 : 1),
          v: rand(5, 18),
          a: baseA * rand(0.65, 1),
          p: rand(0, 6.28),
        });
      }

      if (activeMood === 'fog') {
        for (let i = 0; i < 8; i++) {
          fogBands.push({
            x: rand(-300, W),
            y: rand(H * 0.18, H * 0.92),
            s: rand(1.1, 2.5),
            v: rand(8, 22) * (Math.random() < 0.5 ? -1 : 1),
            a: rand(0.32, 0.62),
          });
        }
      }

      if (activeMood === 'rain' || activeMood === 'storm') {
        const n = clamp(area / 6800, 90, 290) * (activeMood === 'storm' ? 1.45 : 1);
        const f = [0.55, 0.85, 1.25];
        for (let i = 0; i < n; i++) {
          const li = i % 3;
          rainL[li].push({
            x: rand(-100, W + 100),
            y: rand(-H, H),
            len: rand(11, 22) * f[li],
            v: rand(680, 940) * f[li],
          });
        }
      }

      if (activeMood === 'snow') {
        const n = clamp(area / 7500, 60, 165);
        for (let i = 0; i < n; i++) {
          const li = i % 3;
          snowL[li].push({
            x: rand(0, W),
            y: rand(0, H),
            r: [rand(1, 2.2), rand(2.2, 3.8), rand(4, 7.2)][li],
            v: [rand(24, 42), rand(44, 72), rand(76, 118)][li],
            p: rand(0, 6.28),
            sw: rand(10, 28),
          });
        }
      }

      if (activeMood === 'night' || (activeMood === 'clear' && isDark)) {
        for (let i = 0; i < 120; i++) {
          stars.push({
            x: rand(0, W),
            y: rand(0, H * 0.78),
            r: rand(0.4, 1.6),
            p: rand(0, 6.28),
            tw: rand(0.6, 1.9),
          });
        }
      }
    }

    function makeBolt(): Bolt {
      const pts: Array<[number, number]> = [];
      let x = rand(W * 0.14, W * 0.86);
      let y = 0;
      pts.push([x, y]);
      const endY = H * rand(0.44, 0.7);
      while (y < endY) {
        y += rand(18, 38);
        x += rand(-28, 28);
        pts.push([x, y]);
      }
      const branches: Array<Array<[number, number]>> = [];
      for (let i = 3; i < pts.length - 2; i++) {
        if (Math.random() < 0.25) {
          let bx = pts[i][0];
          let by = pts[i][1];
          const b: Array<[number, number]> = [[bx, by]];
          const dir = Math.random() < 0.5 ? -1 : 1;
          const n = Math.round(rand(3, 6));
          for (let k = 0; k < n; k++) {
            bx += dir * rand(8, 26);
            by += rand(10, 26);
            b.push([bx, by]);
          }
          branches.push(b);
        }
      }
      return { pts, branches, life: 1 };
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      initScene(stateRef.current.mood, stateRef.current.hourOfDay);
      lastMoodKey = `${stateRef.current.mood}_${stateRef.current.hourOfDay < 6 || stateRef.current.hourOfDay >= 19 ? 'n' : 'd'}`;
    }

    const onPointerMove = (e: PointerEvent) => {
      tx = (e.clientX / (W || 1) - 0.5) * 2;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    resize();

    function strokePath(p: Array<[number, number]>) {
      if (p.length < 2) return;
      ctx!.beginPath();
      ctx!.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < p.length; i++) ctx!.lineTo(p[i][0], p[i][1]);
      ctx!.stroke();
    }

    function frame(t: number) {
      const dt = Math.min(0.05, Math.max(0, (t - lastT) / 1000));
      lastT = t;
      const ts = t / 1000;
      const { mood: activeMood, hourOfDay: h, reducedMotion: rm, onLightning: fireBolt } = stateRef.current;
      const isNight = activeMood === 'night' || h < 6 || h >= 19;
      const moodKey = `${activeMood}_${isNight ? 'n' : 'd'}`;
      if (moodKey !== lastMoodKey) {
        initScene(activeMood, h);
        lastMoodKey = moodKey;
      }

      const stepDt = rm ? 0 : dt;
      ctx!.clearRect(0, 0, W, H);

      // Sun position synced with hour of day (6 -> left, 12 -> top, 18 -> right)
      if ((activeMood === 'clear' || activeMood === 'clouds') && !isNight) {
        const dayProg = clamp((h - 6) / 12, 0, 1);
        const sx = W * (0.14 + dayProg * 0.72);
        const sy = H * (0.44 - Math.sin(dayProg * Math.PI) * 0.3);
        ctx!.save();
        ctx!.translate(sx, sy);
        ctx!.rotate(ts * (rm ? 0 : 0.035));
        ctx!.fillStyle = 'rgba(255, 240, 180, 0.075)';
        const L = Math.max(W, H) * 1.1;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          ctx!.beginPath();
          ctx!.moveTo(0, 0);
          ctx!.lineTo(Math.cos(a - 0.045) * L, Math.sin(a - 0.045) * L);
          ctx!.lineTo(Math.cos(a + 0.045) * L, Math.sin(a + 0.045) * L);
          ctx!.closePath();
          ctx!.fill();
        }
        ctx!.restore();

        const gr = 210 + (rm ? 0 : Math.sin(ts * 1.1) * 14);
        const g = ctx!.createRadialGradient(sx, sy, 8, sx, sy, gr);
        g.addColorStop(0, 'rgba(255,248,210,0.92)');
        g.addColorStop(0.24, 'rgba(255,220,120,0.4)');
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx!.fillStyle = g;
        ctx!.fillRect(sx - gr, sy - gr, gr * 2, gr * 2);
        ctx!.fillStyle = '#fff9de';
        ctx!.beginPath();
        ctx!.arc(sx, sy, 28, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Moon & stars
      if (isNight && activeMood !== 'rain' && activeMood !== 'storm' && activeMood !== 'fog') {
        for (const s of stars) {
          const a = 0.3 + 0.7 * Math.abs(Math.sin(ts * s.tw + s.p));
          ctx!.globalAlpha = rm ? 0.75 : a;
          ctx!.fillStyle = '#ffffff';
          ctx!.beginPath();
          ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx!.fill();
        }
        ctx!.globalAlpha = 1;
        const mx = W * 0.8;
        const my = Math.min(150, H * 0.19);
        const mg = ctx!.createRadialGradient(mx, my, 8, mx, my, 145);
        mg.addColorStop(0, 'rgba(205,225,255,0.34)');
        mg.addColorStop(1, 'rgba(205,225,255,0)');
        ctx!.fillStyle = mg;
        ctx!.fillRect(mx - 145, my - 145, 290, 290);
        const disc = ctx!.createRadialGradient(mx - 7, my - 7, 4, mx, my, 25);
        disc.addColorStop(0, '#fffdf2');
        disc.addColorStop(1, '#d3d8c6');
        ctx!.fillStyle = disc;
        ctx!.beginPath();
        ctx!.arc(mx, my, 25, 0, Math.PI * 2);
        ctx!.fill();

        if (!rm && stepDt > 0) {
          nextShoot -= stepDt;
          if (nextShoot <= 0 && !shoot) {
            shoot = {
              x: rand(W * 0.3, W * 0.94),
              y: rand(10, H * 0.28),
              vx: -rand(500, 760),
              vy: rand(190, 320),
              life: 1,
            };
            nextShoot = rand(6.5, 13);
          }
          if (shoot) {
            shoot.x += shoot.vx * stepDt;
            shoot.y += shoot.vy * stepDt;
            shoot.life -= stepDt * 1.45;
            if (shoot.life <= 0) {
              shoot = null;
            } else {
              const tx2 = shoot.x - shoot.vx * 0.12;
              const ty2 = shoot.y - shoot.vy * 0.12;
              const lg = ctx!.createLinearGradient(tx2, ty2, shoot.x, shoot.y);
              lg.addColorStop(0, 'rgba(255,255,255,0)');
              lg.addColorStop(1, `rgba(255,255,255,${shoot.life})`);
              ctx!.strokeStyle = lg;
              ctx!.lineWidth = 1.8;
              ctx!.beginPath();
              ctx!.moveTo(tx2, ty2);
              ctx!.lineTo(shoot.x, shoot.y);
              ctx!.stroke();
            }
          }
        }
      }

      // Clouds
      if (activeMood !== 'fog') {
        for (const c of clouds) {
          const cw = 420 * c.s;
          const ch = 200 * c.s;
          c.x += c.v * c.s * stepDt;
          if (c.x > W + 24) c.x = -cw;
          ctx!.globalAlpha = c.a;
          ctx!.drawImage(sprCloud, c.x, c.y + Math.sin(ts / 4 + c.p) * 5, cw, ch);
        }
        ctx!.globalAlpha = 1;
      }

      // Parallax mountains & pine trees
      px += (tx - px) * Math.min(1, stepDt * 3.5);
      for (const l of land) {
        ctx!.drawImage(l.c, -12 - px * l.depth * 10, 0);
      }

      // Fog bands
      if (activeMood === 'fog') {
        for (const b of fogBands) {
          const bw = 600 * b.s;
          const bh = 240 * b.s;
          b.x += b.v * stepDt;
          if (b.v > 0 && b.x > W) b.x = -bw;
          if (b.v < 0 && b.x < -bw) b.x = W;
          ctx!.globalAlpha = b.a;
          ctx!.drawImage(sprFog, b.x, b.y - bh / 2, bw, bh);
        }
        ctx!.globalAlpha = 1;
      }

      // Rain + ripples
      if (activeMood === 'rain' || activeMood === 'storm') {
        const slant = activeMood === 'storm' ? 0.36 : 0.2;
        const cols = ['rgba(186,214,242,0.28)', 'rgba(196,224,248,0.42)', 'rgba(215,235,255,0.58)'];
        const widths = [0.7, 1, 1.35];
        for (let li = 0; li < 3; li++) {
          ctx!.strokeStyle = cols[li];
          ctx!.lineWidth = widths[li];
          ctx!.beginPath();
          for (const d of rainL[li]) {
            ctx!.moveTo(d.x, d.y);
            ctx!.lineTo(d.x - d.len * slant, d.y + d.len);
            d.y += d.v * stepDt;
            d.x -= d.v * slant * stepDt;
            if (d.y > H + 20) {
              if (!rm && li === 2 && ripples.length < 36 && Math.random() < 0.35) {
                ripples.push({ x: d.x, y: H - rand(6, 56), r: 2, a: 0.48 });
              }
              d.y = -d.len;
              d.x = rand(-40, W + 140);
            }
          }
          ctx!.stroke();
        }
        ctx!.lineWidth = 1;
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 42 * stepDt;
          rp.a -= stepDt * 1.1;
          if (rp.a <= 0) {
            ripples.splice(i, 1);
            continue;
          }
          ctx!.strokeStyle = `rgba(220,238,255,${rp.a})`;
          ctx!.beginPath();
          ctx!.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
          ctx!.stroke();
        }
      }

      // Forked lightning + thunder callback
      if (activeMood === 'storm' && !rm) {
        nextBolt -= stepDt;
        if (nextBolt <= 0 && !bolt) {
          bolt = makeBolt();
          nextBolt = rand(3.2, 7.8);
          fireBolt?.();
        }
        if (bolt) {
          bolt.life -= stepDt * 2.1;
          if (bolt.life <= 0) {
            bolt = null;
          } else {
            const flick = bolt.life > 0.5 ? 1 : Math.random() < 0.5 ? 1 : 0.25;
            const a = bolt.life * flick;
            ctx!.fillStyle = `rgba(210,228,255,${a * 0.26})`;
            ctx!.fillRect(0, 0, W, H);
            ctx!.save();
            ctx!.strokeStyle = `rgba(255,255,255,${a})`;
            ctx!.shadowColor = 'rgba(155,200,255,1)';
            ctx!.shadowBlur = 24;
            ctx!.lineJoin = 'round';
            ctx!.lineWidth = 2.6;
            strokePath(bolt.pts);
            ctx!.lineWidth = 1.2;
            for (const b of bolt.branches) strokePath(b);
            ctx!.restore();
          }
        }
      }

      // Snow
      if (activeMood === 'snow') {
        const A = [0.45, 0.68, 0.9];
        for (let li = 0; li < 3; li++) {
          ctx!.globalAlpha = A[li];
          for (const f of snowL[li]) {
            f.y += f.v * stepDt;
            f.x += (Math.sin(ts * 1.1 + f.p) * f.sw + 10) * stepDt;
            if (f.y > H + 12) {
              f.y = -12;
              f.x = rand(0, W);
            }
            if (f.x > W + 12) f.x = -12;
            ctx!.drawImage(sprFlake, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
          }
        }
        ctx!.globalAlpha = 1;
      }

      if (!rm) {
        rafId = requestAnimationFrame(frame);
      }
    }

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden transition-all duration-1000"
      style={{
        background: `linear-gradient(165deg, ${palette.top} 0%, ${palette.mid} 55%, ${palette.bot} 100%)`,
      }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      {/* Subtle contrast scrim so frosted glass text is always crisp */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.06), transparent 45%), linear-gradient(180deg, rgba(6,10,20,0.18) 0%, rgba(6,10,20,0.28) 65%, rgba(6,10,20,0.52) 100%)',
        }}
      />
    </div>
  );
}
