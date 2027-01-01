import type {
  DailyLifeInsights,
  FullWeatherData,
  HealthShieldCard,
  HourlyPoint,
  LifestyleScore,
  OutfitChecklist,
  QueryResponse,
  TimeWindowCard,
  Unit,
} from '../types/weather';
import { describeWeatherCode, formatTemp, windDegreesToCompass } from './weatherApi';

function hhmm(iso: string): string {
  if (!iso || iso.length < 16) return '--:--';
  return iso.slice(11, 16);
}

function minutesOfDay(iso: string): number {
  if (!iso || iso.length < 16) return 12 * 60;
  const h = parseInt(iso.slice(11, 13), 10);
  const m = parseInt(iso.slice(14, 16), 10);
  return h * 60 + m;
}

function formatMinutes(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function getAqiCategory(aqi: number | null): {
  label: string;
  status: 'great' | 'caution' | 'avoid' | 'info';
  advice: string;
} {
  if (aqi === null) {
    return {
      label: 'N/A',
      status: 'info',
      advice: 'Air quality feed unavailable right now; check back shortly.',
    };
  }
  if (aqi <= 50) {
    return {
      label: 'Good',
      status: 'great',
      advice: 'Clean air — safe for outdoor cardio, cycling, and open windows.',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate',
      status: 'info',
      advice: 'Fine for most people; sensitive groups should ease peak exertion.',
    };
  }
  if (aqi <= 150) {
    return {
      label: 'Sensitive',
      status: 'caution',
      advice: 'Wear a light mask on bike commutes and shorten intense outdoor runs.',
    };
  }
  if (aqi <= 200) {
    return {
      label: 'Unhealthy',
      status: 'avoid',
      advice: 'Wear an N95 mask outdoors, keep windows shut, and prefer indoor workouts.',
    };
  }
  return {
    label: 'Very Poor',
    status: 'avoid',
    advice: 'Avoid outdoor exercise, run air purifiers indoors, and keep windows sealed.',
  };
}

export function computeInsights(
  weather: FullWeatherData,
  hourOffset: number,
  unit: Unit,
): DailyLifeInsights {
  const idx = Math.min(
    Math.max(0, weather.currentIndex + hourOffset),
    Math.max(0, weather.hourly.length - 1),
  );
  const now = weather.hourly[idx];
  const today = weather.daily[0];
  const next18 = weather.hourly.slice(idx, Math.min(weather.hourly.length, idx + 18));
  const next24 = weather.hourly.slice(idx, Math.min(weather.hourly.length, idx + 24));
  const next48 = weather.hourly.slice(idx, Math.min(weather.hourly.length, idx + 48));

  // ---------------- 1. Best Workout / Run Window ----------------
  let bestRunStart = idx;
  let bestRunScore = -1;
  for (let i = 0; i < Math.max(1, next18.length - 1); i++) {
    const a = next18[i];
    const b = next18[i + 1] ?? a;
    const avgTemp = (a.apparentTemperature + b.apparentTemperature) / 2;
    const maxPop = Math.max(a.precipitationProbability, b.precipitationProbability);
    const avgAqi = a.usAqi ?? 55;
    const avgWind = (a.windSpeed + b.windSpeed) / 2;
    const avgUv = (a.uvIndex + b.uvIndex) / 2;

    let s = 100;
    s -= Math.abs(avgTemp - 18) * 3.2;
    s -= maxPop * 1.1;
    s -= Math.max(0, avgAqi - 50) * 0.65;
    s -= Math.max(0, avgWind - 18) * 1.2;
    s -= Math.max(0, avgUv - 5) * 4;
    if (s > bestRunScore) {
      bestRunScore = s;
      bestRunStart = idx + i;
    }
  }
  const runA = weather.hourly[bestRunStart];
  const runB = weather.hourly[Math.min(bestRunStart + 2, weather.hourly.length - 1)];
  const runScoreClamped = clamp(bestRunScore);
  const workoutWindow: TimeWindowCard = {
    id: 'workout',
    title: 'Best Workout / Run',
    windowLabel: `${hhmm(runA.time)} – ${hhmm(runB.time)}`,
    headline:
      runScoreClamped >= 75
        ? 'Ideal outdoor cardio window'
        : runScoreClamped >= 50
          ? 'Decent window with mild trade-offs'
          : 'Consider an indoor session today',
    detail: `${formatTemp(runA.apparentTemperature, unit)} feels-like · ${runA.precipitationProbability}% rain · ${
      runA.usAqi !== null ? `AQI ${runA.usAqi}` : `UV ${runA.uvIndex.toFixed(1)}`
    }`,
    status: runScoreClamped >= 72 ? 'great' : runScoreClamped >= 48 ? 'caution' : 'avoid',
    metric: `${runScoreClamped}/100`,
  };

  // ---------------- 2. Laundry Drying Estimator ----------------
  const dryHours = next18.filter((p) => {
    const h = parseInt(p.time.slice(11, 13), 10);
    return h >= 7 && h <= 19;
  });
  let bestDry: HourlyPoint | null = null;
  let bestDryRate = 0;
  for (const p of dryHours) {
    if (p.precipitationProbability > 45 || p.precipitation > 0.2) continue;
    const radFactor = Math.min(1.6, 0.35 + p.directRadiation / 550);
    const windFactor = Math.min(1.4, 0.7 + p.windSpeed / 25);
    const humFactor = Math.max(0.15, (100 - p.humidity) / 60);
    const rate = radFactor * windFactor * humFactor;
    if (rate > bestDryRate) {
      bestDryRate = rate;
      bestDry = p;
    }
  }
  const upcomingRainSoon = next18.find((p) => p.precipitationProbability >= 55);
  const estDryHrs = bestDryRate > 0 ? Math.max(1.2, Math.min(8, 2.9 / bestDryRate)) : 0;
  const laundryWindow: TimeWindowCard =
    bestDry && (!upcomingRainSoon || upcomingRainSoon.time > bestDry.time)
      ? {
          id: 'laundry',
          title: 'Laundry Drying',
          windowLabel: `Hang around ${hhmm(bestDry.time)}`,
          headline: `Dries in ~${estDryHrs.toFixed(1)} hrs outdoors`,
          detail: `${bestDry.humidity}% RH · ${Math.round(bestDry.windSpeed)} km/h wind${
            upcomingRainSoon ? ` · Bring in before ${hhmm(upcomingRainSoon.time)}` : ' · Clear drying stretch'
          }`,
          status: estDryHrs <= 3.2 ? 'great' : 'caution',
          metric: `~${estDryHrs.toFixed(1)}h`,
        }
      : {
          id: 'laundry',
          title: 'Laundry Drying',
          windowLabel: upcomingRainSoon ? `Rain risk ${hhmm(upcomingRainSoon.time)}` : 'High humidity',
          headline: 'Dry indoors or use a fan today',
          detail: upcomingRainSoon
            ? `${upcomingRainSoon.precipitationProbability}% rain probability makes outdoor drying risky.`
            : `Humidity is ${now.humidity}% with weak sunlight — drying would take 7+ hours.`,
          status: 'avoid',
          metric: 'Skip',
        };

  // ---------------- 3. Car Wash & Two-Wheeler Commute Alert ----------------
  const maxRain48 = Math.max(...next48.map((p) => p.precipitationProbability), 0);
  const firstRain48 = next48.find((p) => p.precipitationProbability >= 50);
  const eveningCommute = next18.filter((p) => {
    const h = parseInt(p.time.slice(11, 13), 10);
    return h >= 17 && h <= 21;
  });
  const maxCommuteGust = eveningCommute.length
    ? Math.max(...eveningCommute.map((p) => Math.max(p.windGusts, p.windSpeed)))
    : now.windGusts;
  const maxCommutePop = eveningCommute.length
    ? Math.max(...eveningCommute.map((p) => p.precipitationProbability))
    : now.precipitationProbability;

  const carWashGood = maxRain48 < 35;
  const commuteWarn = maxCommutePop >= 45 || maxCommuteGust >= 32;
  const carWashCommute: TimeWindowCard = {
    id: 'commute',
    title: 'Car Wash & Commute',
    windowLabel: carWashGood ? 'Safe 48h window' : `Rain in ${hhmm(firstRain48?.time ?? '')}`,
    headline: carWashGood
      ? commuteWarn
        ? 'Okay to wash · Watch evening gusts'
        : 'Great day for a car wash & smooth ride'
      : 'Hold off on the car wash',
    detail: carWashGood
      ? `Max rain risk next 48h is ${maxRain48}%. Evening gusts up to ${Math.round(maxCommuteGust)} km/h.`
      : `Up to ${maxRain48}% rain risk in next 48h. Two-wheeler riders: ${
          commuteWarn ? `expect ${Math.round(maxCommuteGust)} km/h gusts / wet roads.` : 'roads dry until then.'
        }`,
    status: !carWashGood || commuteWarn ? (maxRain48 >= 65 ? 'avoid' : 'caution') : 'great',
    metric: `${maxRain48}% 48h`,
  };

  // ---------------- 4. Golden Hour & Stargazing Countdown ----------------
  const sunsetMin = minutesOfDay(today.sunset);
  const nowMin = minutesOfDay(now.time);
  const goldenStartMin = sunsetMin - 50;
  const blueStartMin = sunsetMin + 6;
  const diffGolden = goldenStartMin - nowMin;

  let countdown = 'Passed for today';
  let goldenLabel = 'Blue Hour / Night';
  if (diffGolden > 0) {
    const hrs = Math.floor(diffGolden / 60);
    const mins = diffGolden % 60;
    countdown = hrs > 0 ? `in ${hrs}h ${mins}m` : `in ${mins}m`;
    goldenLabel = 'Golden Hour';
  } else if (nowMin <= sunsetMin) {
    countdown = 'Happening now';
    goldenLabel = 'Golden Hour Live';
  } else if (nowMin <= sunsetMin + 30) {
    countdown = 'Happening now';
    goldenLabel = 'Blue Hour Live';
  }

  const nightHours = next24.filter((p) => {
    const h = parseInt(p.time.slice(11, 13), 10);
    return h >= 21 || h <= 4;
  });
  const avgNightCloud = nightHours.length
    ? nightHours.reduce((sum, p) => sum + p.cloudCover, 0) / nightHours.length
    : now.cloudCover;
  const avgNightVis = nightHours.length
    ? nightHours.reduce((sum, p) => sum + p.visibility, 0) / nightHours.length
    : now.visibility;
  const stargazeScore = clamp(
    100 - avgNightCloud * 0.85 - Math.max(0, 10 - avgNightVis / 1000) * 5 - (now.precipitationProbability > 30 ? 25 : 0),
  );

  const goldenStargaze: TimeWindowCard = {
    id: 'golden',
    title: 'Golden Hour & Stars',
    windowLabel: `${formatMinutes(goldenStartMin)} – ${hhmm(today.sunset)}`,
    headline: `${goldenLabel} · ${countdown}`,
    detail: `Blue hour ${formatMinutes(blueStartMin)}. Tonight's stargazing: ${stargazeScore}/100 (${Math.round(avgNightCloud)}% cloud cover).`,
    status: stargazeScore >= 65 ? 'great' : stargazeScore >= 40 ? 'info' : 'caution',
    metric: `${stargazeScore}★`,
  };

  // ---------------- Health Shield ----------------
  const aqiCat = getAqiCategory(now.usAqi);
  const aqiGuide: HealthShieldCard = {
    id: 'aqi',
    title: 'Air Quality Action',
    badge: aqiCat.label,
    headline: aqiCat.advice,
    detail:
      now.pm25 !== null
        ? `PM2.5: ${now.pm25.toFixed(1)} µg/m³ · PM10: ${(now.pm10 ?? 0).toFixed(1)} µg/m³ · O₃: ${(now.ozone ?? 0).toFixed(0)} µg/m³`
        : 'Real-time particulate telemetry temporarily offline.',
    status: aqiCat.status,
    value: now.usAqi !== null ? `${now.usAqi}` : '--',
    subValue: 'US AQI',
  };

  const peakUv = Math.max(today.uvIndexMax, ...next18.map((p) => p.uvIndex));
  const hydrationLiters = (2.0 + Math.max(0, (today.tempMax - 22) * 0.08) + Math.max(0, (peakUv - 5) * 0.05)).toFixed(1);
  const spf =
    peakUv >= 8 ? 'SPF 50+ (reapply 2h)' : peakUv >= 5 ? 'SPF 30–50 recommended' : peakUv >= 3 ? 'SPF 15–30 optional' : 'No sunscreen needed';
  const uvHydration: HealthShieldCard = {
    id: 'uv',
    title: 'UV & Hydration',
    badge: peakUv >= 8 ? 'Very High' : peakUv >= 6 ? 'High' : peakUv >= 3 ? 'Moderate' : 'Low',
    headline: `${spf} · Aim for ${hydrationLiters}L water today`,
    detail: `Current UV ${now.uvIndex.toFixed(1)} (peak ${peakUv.toFixed(1)}). ${
      peakUv >= 6 ? 'Seek shade between 11:30–15:30.' : 'Safe direct sunlight outside midday.'
    }`,
    status: peakUv >= 8 ? 'avoid' : peakUv >= 6 ? 'caution' : 'great',
    value: `${now.uvIndex.toFixed(1)}`,
    subValue: `Peak ${peakUv.toFixed(0)}`,
  };

  const prev3 = weather.hourly[Math.max(0, idx - 3)] ?? now;
  const future3 = weather.hourly[Math.min(weather.hourly.length - 1, idx + 3)] ?? now;
  const pastDrop = now.pressure - prev3.pressure;
  const futureDrop = future3.pressure - now.pressure;
  const strongestDrop = Math.min(pastDrop, futureDrop);
  const pressureAlert: HealthShieldCard = {
    id: 'pressure',
    title: 'Headache / Pressure Alert',
    badge: strongestDrop <= -4 ? 'Drop Alert' : strongestDrop <= -2 ? 'Shifting' : 'Stable',
    headline:
      strongestDrop <= -4
        ? 'Noticeable pressure drop — migraine trigger watch'
        : strongestDrop <= -2
          ? 'Gentle barometric dip ahead — stay hydrated'
          : 'Steady barometric pressure — low sinus risk',
    detail: `Current ${Math.round(now.pressure)} hPa (${futureDrop >= 0 ? '+' : ''}${futureDrop.toFixed(1)} hPa expected over next 3h).`,
    status: strongestDrop <= -4 ? 'caution' : 'great',
    value: `${Math.round(now.pressure)}`,
    subValue: 'hPa',
  };

  const sleepMinTemp = nightHours.length
    ? Math.min(...nightHours.map((p) => p.temperature))
    : today.tempMin;
  const sleepDew = nightHours.length
    ? nightHours.reduce((s, p) => s + p.dewPoint, 0) / nightHours.length
    : now.dewPoint;
  let sleepScore = 100;
  sleepScore -= Math.abs(sleepMinTemp - 17.5) * 4.5;
  sleepScore -= Math.max(0, sleepDew - 16) * 5;
  sleepScore = clamp(sleepScore);
  const sleepHeadline =
    sleepDew >= 19
      ? 'Humid night ahead — fan or AC recommended'
      : sleepMinTemp <= 11
        ? 'Crisp cold night — keep windows closed, warm blanket'
        : sleepMinTemp >= 23
          ? 'Warm evening — cool room before bedtime'
          : 'Ideal sleep comfort — crack a window for fresh air';
  const sleepIndex: HealthShieldCard = {
    id: 'sleep',
    title: "Tonight's Sleep Index",
    badge: sleepScore >= 75 ? 'Optimal' : sleepScore >= 52 ? 'Fair' : 'Muggy/Chilly',
    headline: sleepHeadline,
    detail: `Overnight low ${formatTemp(sleepMinTemp, unit)} · Dew point ${Math.round(sleepDew)}°C.`,
    status: sleepScore >= 72 ? 'great' : sleepScore >= 50 ? 'info' : 'caution',
    value: `${sleepScore}`,
    subValue: '/100',
  };

  // ---------------- Smart Outfit & Gear Checklist ----------------
  const swing = today.tempMax - today.tempMin;
  const wear: string[] = [];
  const carry: string[] = [];
  const skip: string[] = [];

  if (now.temperature >= 29) {
    wear.push('Breathable cotton/linen tee', 'Light trousers or shorts');
  } else if (now.temperature >= 21) {
    wear.push('Light T-shirt or casual shirt', 'Comfortable sneakers');
  } else if (now.temperature >= 13) {
    wear.push('Long-sleeve top or knit layer', 'Light overshirt / denim jacket');
  } else if (now.temperature >= 5) {
    wear.push('Warm sweater or fleece', 'Insulated jacket', 'Closed shoes');
  } else {
    wear.push('Thermal base layer', 'Heavy parka', 'Gloves & beanie');
  }

  if (swing >= 9 && now.temperature >= 18 && today.tempMin <= 18) {
    carry.push('Packable light jacket for evening dip');
  }
  const maxPop24 = Math.max(...next24.map((p) => p.precipitationProbability), 0);
  if (maxPop24 >= 45) carry.push('Compact umbrella / rain shell');
  else skip.push('Umbrella');

  if (peakUv >= 4) carry.push('UV sunglasses', 'Sunscreen');
  else skip.push('Heavy sun gear');

  if ((now.usAqi ?? 0) >= 120) carry.push('N95 mask for commute');
  if (now.temperature >= 25) carry.push('Refillable water bottle');
  if (today.tempMin >= 20) skip.push('Heavy winter coat');

  const outfit: OutfitChecklist = {
    swingSummary: `${formatTemp(now.temperature, unit)} now → ${formatTemp(today.tempMax, unit)} high → ${formatTemp(today.tempMin, unit)} tonight (${Math.round(unit === 'F' ? swing * 1.8 : swing)}° swing)`,
    tempNow: now.temperature,
    tempHigh: today.tempMax,
    tempNight: today.tempMin,
    wear,
    carry,
    skip,
  };

  // ---------------- Lifestyle Score Rings ----------------
  const photoScore = clamp(
    (now.precipitationProbability > 50 ? 52 : 82) +
      (now.visibility >= 10000 ? 12 : -15) +
      (now.cloudCover >= 15 && now.cloudCover <= 55 ? 8 : 0) -
      (now.windSpeed > 32 ? 12 : 0),
  );
  const commuteScore = clamp(
    100 -
      maxCommutePop * 0.7 -
      Math.max(0, maxCommuteGust - 18) * 1.1 -
      Math.max(0, 8 - now.visibility / 1000) * 6,
  );

  const lifestyleScores: LifestyleScore[] = [
    {
      id: 'run',
      label: 'Run',
      score: runScoreClamped,
      color: '#34d399',
      tip: `Best window ${workoutWindow.windowLabel}`,
    },
    {
      id: 'photo',
      label: 'Photo',
      score: photoScore,
      color: '#fbbf24',
      tip: `Golden hr ${formatMinutes(goldenStartMin)}`,
    },
    {
      id: 'commute',
      label: 'Commute',
      score: commuteScore,
      color: '#38bdf8',
      tip: commuteWarn ? `Gusts ${Math.round(maxCommuteGust)} km/h` : 'Clear roads ahead',
    },
    {
      id: 'stargaze',
      label: 'Stargaze',
      score: stargazeScore,
      color: '#c084fc',
      tip: `${Math.round(avgNightCloud)}% night clouds`,
    },
  ];

  // ---------------- Daily Narrative Briefing ----------------
  const condText = describeWeatherCode(now.weatherCode);
  const briefing = `${condText} right now (${formatTemp(now.temperature, unit)}, feels ${formatTemp(
    now.apparentTemperature,
    unit,
  )}). ${
    runScoreClamped >= 70
      ? `Best outdoor window is ${workoutWindow.windowLabel}.`
      : maxPop24 >= 50
        ? `Rain peaks near ${maxPop24}% — plan errands accordingly.`
        : `Air is ${aqiCat.label.toLowerCase()} with ${Math.round(now.windSpeed)} km/h ${windDegreesToCompass(now.windDirection)} breeze.`
  } Overnight cools to ${formatTemp(today.tempMin, unit)}.`;

  return {
    briefing,
    lifestyleScores,
    timeWindows: [workoutWindow, laundryWindow, carWashCommute, goldenStargaze],
    healthShield: [aqiGuide, uvHydration, pressureAlert, sleepIndex],
    outfit,
    goldenHour: {
      start: formatMinutes(goldenStartMin),
      end: hhmm(today.sunset),
      blueStart: formatMinutes(blueStartMin),
      countdown,
      label: goldenLabel,
    },
    pressureDelta3h: futureDrop,
  };
}

export function answerWeatherQuery(
  rawQuery: string,
  insights: DailyLifeInsights,
  now: HourlyPoint,
  unit: Unit,
): QueryResponse {
  const q = rawQuery.toLowerCase().trim();

  // Direct scene/mode voice or text commands
  if (/(storm|thunder|lightning)/.test(q) && !/will it|any|rain/.test(q)) {
    return {
      answer: 'Switching Atmosphere Lab to live Thunderstorm mode (enable Soundscapes for synced thunder!).',
      category: 'Command',
      action: { type: 'mood', value: 'storm' },
    };
  }
  if (/\bsnow\b/.test(q) && /mode|switch|show|demo|lab/.test(q)) {
    return {
      answer: 'Switching Atmosphere Lab to Alpine Snowfall mode.',
      category: 'Command',
      action: { type: 'mood', value: 'snow' },
    };
  }
  if (/\brain\b/.test(q) && /mode|switch|show|demo|lab/.test(q)) {
    return {
      answer: 'Switching Atmosphere Lab to Rain mode.',
      category: 'Command',
      action: { type: 'mood', value: 'rain' },
    };
  }
  if (/\bfog\b/.test(q) && /mode|switch|show|demo|lab/.test(q)) {
    return {
      answer: 'Switching Atmosphere Lab to Misty Fog mode.',
      category: 'Command',
      action: { type: 'mood', value: 'fog' },
    };
  }
  if (/(night|stars)/.test(q) && /mode|switch|show|demo|lab/.test(q)) {
    return {
      answer: 'Switching Atmosphere Lab to Starlit Night mode.',
      category: 'Command',
      action: { type: 'mood', value: 'night' },
    };
  }
  if (/(live|reset|real)/.test(q) && /mode|weather|sky/.test(q)) {
    return {
      answer: 'Restoring live real-time weather atmosphere.',
      category: 'Command',
      action: { type: 'live', value: 'live' },
    };
  }
  if (/focus|pomodoro|study|timer/.test(q)) {
    return {
      answer: 'Opening the Focus & Study Companion studio.',
      category: 'Command',
      action: { type: 'tab', value: 'focus' },
    };
  }
  if (/compare|trip|escape|battle/.test(q)) {
    return {
      answer: 'Opening Weekend Trip & City Escape Finder.',
      category: 'Command',
      action: { type: 'tab', value: 'compare' },
    };
  }
  if (/postcard|share|export|download/.test(q)) {
    return {
      answer: 'Generating your shareable high-res weather postcard.',
      category: 'Command',
      action: { type: 'postcard', value: 'open' },
    };
  }

  // Natural-language meteorological answers
  if (/umbrella|rain|wet|shower/.test(q)) {
    const needUmbrella = now.precipitationProbability >= 45 || insights.outfit.carry.some((c) => c.toLowerCase().includes('umbrella'));
    return {
      category: 'Rain & Umbrella',
      answer: needUmbrella
        ? `Yes — bring an umbrella. Rain chance is currently ${now.precipitationProbability}% (${describeWeatherCode(now.weatherCode)}). ${insights.timeWindows[2].detail}`
        : `No umbrella needed right now (${now.precipitationProbability}% rain chance). ${insights.timeWindows[2].headline}.`,
    };
  }
  if (/wear|outfit|cloth|jacket|dress|cold|hot/.test(q)) {
    return {
      category: 'Outfit Advisor',
      answer: `${insights.outfit.swingSummary}. Wear: ${insights.outfit.wear.join(', ')}. Carry: ${
        insights.outfit.carry.length ? insights.outfit.carry.join(', ') : 'just the essentials'
      }.`,
    };
  }
  if (/run|workout|jog|walk|exercise|gym|cycle/.test(q)) {
    const w = insights.timeWindows[0];
    return {
      category: 'Workout Window',
      answer: `Best slot is ${w.windowLabel} (score ${w.metric}) — ${w.headline}. ${w.detail}.`,
    };
  }
  if (/laundry|dry|wash clothes|hang/.test(q)) {
    const w = insights.timeWindows[1];
    return {
      category: 'Laundry Drying',
      answer: `${w.headline} (${w.windowLabel}). ${w.detail}`,
    };
  }
  if (/car|wash|bike|commute|ride|traffic/.test(q)) {
    const w = insights.timeWindows[2];
    return {
      category: 'Car Wash & Commute',
      answer: `${w.headline}. ${w.detail}`,
    };
  }
  if (/photo|golden|blue|sunset|star|sky/.test(q)) {
    const w = insights.timeWindows[3];
    return {
      category: 'Photography & Sky',
      answer: `${w.headline} (${w.windowLabel}). ${w.detail}`,
    };
  }
  if (/aqi|air|pollution|mask|pm2|breathe/.test(q)) {
    const h = insights.healthShield[0];
    return {
      category: 'Air Quality',
      answer: `AQI ${h.value} (${h.badge}) — ${h.headline} ${h.detail}`,
    };
  }
  if (/uv|sun|sunscreen|spf|hydrat|water/.test(q)) {
    const h = insights.healthShield[1];
    return {
      category: 'UV & Hydration',
      answer: `${h.headline}. ${h.detail}`,
    };
  }
  if (/headache|migraine|pressure|sinus/.test(q)) {
    const h = insights.healthShield[2];
    return {
      category: 'Pressure Alert',
      answer: `${h.headline}. ${h.detail}`,
    };
  }
  if (/sleep|bed|night|window/.test(q)) {
    const h = insights.healthShield[3];
    return {
      category: 'Sleep Comfort',
      answer: `Sleep score ${h.value}/100 (${h.badge}) — ${h.headline}. ${h.detail}`,
    };
  }

  return {
    category: 'SkyPulse Insight',
    answer: `Currently ${formatTemp(now.temperature, unit)} (${describeWeatherCode(now.weatherCode)}), ${now.humidity}% humidity, ${Math.round(now.windSpeed)} km/h wind. ${insights.briefing}`,
  };
}
