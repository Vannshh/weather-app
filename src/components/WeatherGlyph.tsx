import type { WeatherMood } from '../types/weather';
import { weatherCodeToMood } from '../services/weatherApi';

interface WeatherGlyphProps {
  code?: number;
  isDay?: boolean;
  mood?: WeatherMood;
  size?: number;
  className?: string;
}

export function WeatherGlyph({
  code = 0,
  isDay = true,
  mood,
  size = 24,
  className = '',
}: WeatherGlyphProps) {
  const m = mood ?? weatherCodeToMood(code, isDay);

  if (m === 'clear') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill="#fde047" fillOpacity="0.9" />
        <g stroke="#fde047" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.2v2.4M12 19.4v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.2 12h2.4M19.4 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7" />
        </g>
      </svg>
    );
  }
  if (m === 'night') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M20.4 14.5A8.4 8.4 0 1 1 9.5 3.6a6.7 6.7 0 0 0 10.9 10.9z"
          fill="#c7d2fe"
          fillOpacity="0.88"
        />
        <circle cx="17.5" cy="6.2" r="1" fill="#e0e7ff" />
      </svg>
    );
  }
  if (m === 'clouds') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <circle cx="9" cy="8.5" r="3" fill="#fde047" fillOpacity="0.85" />
        <path
          d="M7 17h10.2a3.8 3.8 0 0 0 .4-7.58A5.2 5.2 0 0 0 7.6 10a3.4 3.4 0 0 0-.6 7z"
          fill="#e2e8f0"
          fillOpacity="0.92"
        />
      </svg>
    );
  }
  if (m === 'fog') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M4 9h16M3 13h18M5 17h14" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (m === 'rain') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          d="M6.8 14.5h10.4a3.8 3.8 0 0 0 .5-7.57A5.3 5.3 0 0 0 7.3 8.2a3.2 3.2 0 0 0-.5 6.3z"
          fill="#cbd5e1"
          fillOpacity="0.9"
        />
        <path d="M8.5 17.5l-1 3.2M12.5 17.5l-1 3.2M16.5 17.5l-1 3.2" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (m === 'snow') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="12" cy="12" r="2.2" fill="#7dd3fc" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 14h11a3.8 3.8 0 0 0 .5-7.57A5.3 5.3 0 0 0 7.2 7.8a3.2 3.2 0 0 0-.7 6.2z"
        fill="#94a3b8"
        fillOpacity="0.9"
      />
      <path d="M13 12.5l-2.6 4.8h2.8L11.5 22" stroke="#facc15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
