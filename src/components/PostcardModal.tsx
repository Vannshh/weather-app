import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, X } from 'lucide-react';
import type { DailyLifeInsights, HourlyPoint, Place, Unit, WeatherMood } from '../types/weather';
import { describeWeatherCode, formatTemp } from '../services/weatherApi';
import { ORB_COLORS } from './WeatherOrb';

interface PostcardModalProps {
  open: boolean;
  onClose: () => void;
  place: Place;
  hourPoint: HourlyPoint;
  mood: WeatherMood;
  unit: Unit;
  insights: DailyLifeInsights;
}

const CARD_BG: Record<WeatherMood, [string, string]> = {
  clear: ['#0f3e8c', '#4ca1e8'],
  clouds: ['#1f3045', '#5d7691'],
  fog: ['#313f4d', '#768694'],
  rain: ['#0f1c2e', '#325270'],
  snow: ['#2a3f57', '#7f9cb8'],
  storm: ['#080c17', '#272f4a'],
  night: ['#050816', '#182b5e'],
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function PostcardModal({
  open,
  onClose,
  place,
  hourPoint,
  mood,
  unit,
  insights,
}: PostcardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const [bg1, bg2] = CARD_BG[mood];
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative orb glow on right
    const cols = ORB_COLORS[mood];
    const cx = 920;
    const cy = 280;
    const halo = ctx.createRadialGradient(cx, cy, 40, cx, cy, 320);
    halo.addColorStop(0, `${cols[0]}AA`);
    halo.addColorStop(0.5, `${cols[1]}55`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - 320, cy - 320, 640, 640);

    // Glass frame
    roundRect(ctx, 56, 56, W - 112, H - 112, 36);
    ctx.fillStyle = 'rgba(10, 16, 30, 0.42)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText('SKYPULSE · ATMOSPHERIC POSTCARD', 104, 128);
    ctx.textAlign = 'right';
    ctx.fillText(new Date().toLocaleDateString('en-US', { dateStyle: 'medium' }).toUpperCase(), W - 104, 128);
    ctx.textAlign = 'left';

    // City & Temp
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 58px "Space Grotesk", "Inter", sans-serif';
    ctx.fillText(place.name, 104, 240);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '400 26px "Inter", sans-serif';
    ctx.fillText(
      `${place.country ? place.country + ' · ' : ''}${describeWeatherCode(hourPoint.weatherCode)}`,
      104,
      284,
    );

    // Giant temp on right
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '300 132px "Space Grotesk", "Inter", sans-serif';
    ctx.fillText(formatTemp(hourPoint.temperature, unit), cx, cy + 44);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '500 22px "Inter", sans-serif';
    ctx.fillText(`Feels like ${formatTemp(hourPoint.apparentTemperature, unit)}`, cx, cy + 90);
    ctx.textAlign = 'left';

    // Lifestyle scores row
    const baseY = 395;
    insights.lifestyleScores.forEach((s, i) => {
      const bx = 104 + i * 165;
      roundRect(ctx, bx, baseY, 148, 86, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '500 16px "Inter", sans-serif';
      ctx.fillText(s.label, bx + 18, baseY + 32);
      ctx.fillStyle = s.color;
      ctx.font = '700 32px "Space Grotesk", "Inter", sans-serif';
      ctx.fillText(`${s.score}`, bx + 18, baseY + 68);
    });

    // Outfit summary strip (clean pixel-width truncation at word boundary)
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '500 21px "Inter", sans-serif';
    const rawOutfit = `Wear: ${insights.outfit.wear.slice(0, 2).join(', ')}${
      insights.outfit.carry.length ? `  ·  Carry: ${insights.outfit.carry[0]}` : ''
    }`;
    const maxLineW = W - 208;
    let outfitLine = rawOutfit;
    if (ctx.measureText(outfitLine).width > maxLineW) {
      const words = rawOutfit.split(' ');
      outfitLine = '';
      for (const word of words) {
        const next = outfitLine ? `${outfitLine} ${word}` : word;
        if (ctx.measureText(`${next}…`).width > maxLineW) break;
        outfitLine = next;
      }
      outfitLine = `${outfitLine}…`;
    }
    ctx.fillText(outfitLine, 104, 536);

    // Footer
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '400 18px "JetBrains Mono", monospace';
    ctx.fillText('Crafted by Vansh · github.com/Vannshh · Open-Meteo Live', 104, 586);

    setDataUrl(canvas.toDataURL('image/png'));
  }, [open, place, hourPoint, mood, unit, insights]);

  function handleDownload() {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.download = `skypulse-${place.name.toLowerCase().replace(/\s+/g, '-')}-postcard.png`;
    link.href = dataUrl;
    link.click();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Shareable Weather Postcard"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            className="aether-glass-strong rounded-3xl p-5 sm:p-6 max-w-3xl w-full space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-white">Shareable Weather Postcard</h3>
                <p className="text-xs text-white/65">High-resolution 1200×675 PNG rendered locally in your browser</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/15 bg-black/30">
              <canvas ref={canvasRef} className="w-full h-auto block" />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white text-slate-900 hover:opacity-90 text-xs font-semibold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
