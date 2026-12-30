import type {
  DailyPoint,
  FullWeatherData,
  HourlyPoint,
  Place,
  Unit,
  WeatherMood,
} from '../types/weather';

export const DEFAULT_PLACE: Place = {
  id: '28.9845_77.7064',
  name: 'Meerut',
  country: 'India',
  admin1: 'Uttar Pradesh',
  latitude: 28.9845,
  longitude: 77.7064,
};

export const PRESET_GETAWAYS: Place[] = [
  {
    id: '31.1048_77.1734',
    name: 'Shimla',
    country: 'India',
    admin1: 'Himachal Pradesh',
    latitude: 31.1048,
    longitude: 77.1734,
  },
  {
    id: '15.2993_74.1240',
    name: 'Goa',
    country: 'India',
    admin1: 'Goa',
    latitude: 15.2993,
    longitude: 74.124,
  },
  {
    id: '35.6762_139.6503',
    name: 'Tokyo',
    country: 'Japan',
    admin1: 'Tokyo',
    latitude: 35.6762,
    longitude: 139.6503,
  },
];

export function makePlaceId(lat: number, lon: number): string {
  return `${lat.toFixed(4)}_${lon.toFixed(4)}`;
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1) return 'Mainly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Misty fog';
  if (code <= 55) return 'Light drizzle';
  if (code <= 57) return 'Freezing drizzle';
  if (code <= 63) return 'Steady rain';
  if (code <= 65) return 'Heavy rain';
  if (code <= 67) return 'Freezing rain';
  if (code <= 75) return 'Snowfall';
  if (code <= 77) return 'Snow grains';
  if (code <= 82) return 'Rain showers';
  if (code <= 86) return 'Snow showers';
  if (code === 95) return 'Thunderstorm';
  return 'Severe thunderstorm';
}

export function weatherCodeToMood(code: number, isDay: boolean): WeatherMood {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code >= 45 && code <= 48) return 'fog';
  if (code >= 2 && code <= 3) return 'clouds';
  if (!isDay) return 'night';
  return 'clear';
}

export function formatTemp(tempC: number, unit: Unit): string {
  const value = unit === 'F' ? tempC * (9 / 5) + 32 : tempC;
  return `${Math.round(value)}°`;
}

export function formatTempNumber(tempC: number, unit: Unit): number {
  return Math.round(unit === 'F' ? tempC * (9 / 5) + 32 : tempC);
}

export function formatSpeed(kmh: number, unit: Unit): string {
  if (unit === 'F') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export function windDegreesToCompass(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}

export async function searchCities(query: string, signal?: AbortSignal): Promise<Place[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=${encodeURIComponent(trimmed)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('City lookup failed');
  const data = (await res.json()) as {
    results?: Array<{
      name: string;
      country?: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  if (!data.results) return [];
  return data.results.map((r) => ({
    id: makePlaceId(r.latitude, r.longitude),
    name: r.name,
    country: r.country ?? '',
    admin1: r.admin1,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

interface ForecastApiResponse {
  timezone: string;
  utc_offset_seconds: number;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    precipitation: number;
    weather_code: number;
    cloud_cover: number;
    pressure_msl: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
    is_day: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    pressure_msl: number[];
    cloud_cover: number[];
    visibility: number[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    wind_gusts_10m: number[];
    uv_index: number[];
    is_day: number[];
    direct_radiation: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_probability_max: number[];
    uv_index_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
  };
}

interface AirQualityApiResponse {
  hourly?: {
    time: string[];
    us_aqi?: Array<number | null>;
    pm2_5?: Array<number | null>;
    pm10?: Array<number | null>;
    ozone?: Array<number | null>;
  };
}

export async function fetchFullWeather(lat: number, lon: number): Promise<FullWeatherData> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day` +
    `&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day,direct_radiation` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max` +
    `&timezone=auto&forecast_days=7`;

  const aqUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&hourly=us_aqi,pm2_5,pm10,ozone&timezone=auto&forecast_days=4`;

  const [forecastRes, aqRes] = await Promise.allSettled([
    fetch(forecastUrl).then((r) => {
      if (!r.ok) throw new Error('Weather service unavailable');
      return r.json() as Promise<ForecastApiResponse>;
    }),
    fetch(aqUrl).then((r) => {
      if (!r.ok) throw new Error('Air quality unavailable');
      return r.json() as Promise<AirQualityApiResponse>;
    }),
  ]);

  if (forecastRes.status === 'rejected') {
    throw new Error('Could not reach Open-Meteo weather service. Please try again.');
  }

  const fc = forecastRes.value;
  const aqMap = new Map<string, { aqi: number | null; pm25: number | null; pm10: number | null; ozone: number | null }>();
  let aqAvailable = false;

  if (aqRes.status === 'fulfilled' && aqRes.value.hourly?.time) {
    aqAvailable = true;
    const ah = aqRes.value.hourly;
    ah.time.forEach((t, i) => {
      aqMap.set(t, {
        aqi: ah.us_aqi?.[i] ?? null,
        pm25: ah.pm2_5?.[i] ?? null,
        pm10: ah.pm10?.[i] ?? null,
        ozone: ah.ozone?.[i] ?? null,
      });
    });
  }

  const h = fc.hourly;
  const hourly: HourlyPoint[] = h.time.map((time, i) => {
    const aq = aqMap.get(time);
    return {
      time,
      temperature: h.temperature_2m[i] ?? 0,
      apparentTemperature: h.apparent_temperature[i] ?? h.temperature_2m[i] ?? 0,
      humidity: h.relative_humidity_2m[i] ?? 50,
      dewPoint: h.dew_point_2m[i] ?? 10,
      precipitationProbability: h.precipitation_probability[i] ?? 0,
      precipitation: h.precipitation[i] ?? 0,
      weatherCode: h.weather_code[i] ?? 0,
      pressure: h.pressure_msl[i] ?? 1013,
      cloudCover: h.cloud_cover[i] ?? 0,
      visibility: h.visibility[i] ?? 10000,
      windSpeed: h.wind_speed_10m[i] ?? 0,
      windDirection: h.wind_direction_10m[i] ?? 0,
      windGusts: h.wind_gusts_10m[i] ?? 0,
      uvIndex: h.uv_index[i] ?? 0,
      isDay: (h.is_day[i] ?? 1) === 1,
      directRadiation: h.direct_radiation[i] ?? 0,
      usAqi: aq?.aqi ?? null,
      pm25: aq?.pm25 ?? null,
      pm10: aq?.pm10 ?? null,
      ozone: aq?.ozone ?? null,
    };
  });

  const d = fc.daily;
  const daily: DailyPoint[] = d.time.map((date, i) => ({
    date,
    weatherCode: d.weather_code[i] ?? 0,
    tempMax: d.temperature_2m_max[i] ?? 0,
    tempMin: d.temperature_2m_min[i] ?? 0,
    sunrise: d.sunrise[i] ?? '',
    sunset: d.sunset[i] ?? '',
    precipitationProbabilityMax: d.precipitation_probability_max[i] ?? 0,
    uvIndexMax: d.uv_index_max[i] ?? 0,
    windSpeedMax: d.wind_speed_10m_max[i] ?? 0,
    windGustsMax: d.wind_gusts_10m_max[i] ?? 0,
  }));

  const currentHourKey = fc.current.time.slice(0, 13) + ':00';
  let currentIndex = hourly.findIndex((p) => p.time === currentHourKey);
  if (currentIndex < 0) currentIndex = 0;

  return {
    timezone: fc.timezone,
    utcOffsetSeconds: fc.utc_offset_seconds,
    currentIndex,
    current: {
      temperature: fc.current.temperature_2m,
      apparentTemperature: fc.current.apparent_temperature,
      humidity: fc.current.relative_humidity_2m,
      precipitation: fc.current.precipitation,
      weatherCode: fc.current.weather_code,
      cloudCover: fc.current.cloud_cover,
      pressure: fc.current.pressure_msl,
      windSpeed: fc.current.wind_speed_10m,
      windDirection: fc.current.wind_direction_10m,
      windGusts: fc.current.wind_gusts_10m,
      isDay: fc.current.is_day === 1,
      time: fc.current.time,
    },
    airQualityAvailable: aqAvailable,
    hourly,
    daily,
    fetchedAt: Date.now(),
  };
}

async function reverseGeocode(lat: number, lon: number): Promise<Place> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    const data = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryName?: string;
    };
    return {
      id: makePlaceId(lat, lon),
      name: data.city || data.locality || 'Your location',
      country: data.countryName || '',
      admin1: data.principalSubdivision,
      latitude: lat,
      longitude: lon,
    };
  } catch {
    return {
      id: makePlaceId(lat, lon),
      name: 'Your location',
      country: '',
      latitude: lat,
      longitude: lon,
    };
  }
}

async function detectViaIp(): Promise<Place | null> {
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
    const d = (await res.json()) as {
      latitude: string;
      longitude: string;
      city?: string;
      country?: string;
    };
    const lat = Number(d.latitude);
    const lon = Number(d.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return {
        id: makePlaceId(lat, lon),
        name: d.city || 'Your area',
        country: d.country || '',
        latitude: lat,
        longitude: lon,
      };
    }
  } catch {
    // ignore and fall through
  }
  return null;
}

export async function detectUserLocation(): Promise<Place> {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 6500,
          maximumAge: 300000,
        });
      });
      return await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
    } catch {
      // fall through to IP geolocation
    }
  }
  const ipPlace = await detectViaIp();
  return ipPlace ?? DEFAULT_PLACE;
}
