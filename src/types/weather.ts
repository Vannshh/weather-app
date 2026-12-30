export type Unit = 'C' | 'F';

export type WeatherMood =
  | 'clear'
  | 'clouds'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm'
  | 'night';

export type WorkspaceTab = 'overview' | 'compare' | 'focus';

export interface Place {
  id: string;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  dewPoint: number;
  precipitationProbability: number;
  precipitation: number;
  weatherCode: number;
  pressure: number;
  cloudCover: number;
  visibility: number; // meters
  windSpeed: number; // km/h
  windDirection: number; // degrees
  windGusts: number; // km/h
  uvIndex: number;
  isDay: boolean;
  directRadiation: number; // W/m²
  usAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  sunrise: string;
  sunset: string;
  precipitationProbabilityMax: number;
  uvIndexMax: number;
  windSpeedMax: number;
  windGustsMax: number;
}

export interface FullWeatherData {
  timezone: string;
  utcOffsetSeconds: number;
  currentIndex: number;
  current: {
    temperature: number;
    apparentTemperature: number;
    humidity: number;
    precipitation: number;
    weatherCode: number;
    cloudCover: number;
    pressure: number;
    windSpeed: number;
    windDirection: number;
    windGusts: number;
    isDay: boolean;
    time: string;
  };
  airQualityAvailable: boolean;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  fetchedAt: number;
}

export interface TimeWindowCard {
  id: string;
  title: string;
  windowLabel: string;
  headline: string;
  detail: string;
  status: 'great' | 'caution' | 'avoid' | 'info';
  metric: string;
}

export interface HealthShieldCard {
  id: string;
  title: string;
  badge: string;
  headline: string;
  detail: string;
  status: 'great' | 'caution' | 'avoid' | 'info';
  value: string;
  subValue: string;
}

export interface OutfitChecklist {
  swingSummary: string;
  tempNow: number;
  tempHigh: number;
  tempNight: number;
  wear: string[];
  carry: string[];
  skip: string[];
}

export interface LifestyleScore {
  id: 'run' | 'photo' | 'commute' | 'stargaze';
  label: string;
  score: number;
  color: string;
  tip: string;
}

export interface DailyLifeInsights {
  briefing: string;
  lifestyleScores: LifestyleScore[];
  timeWindows: TimeWindowCard[];
  healthShield: HealthShieldCard[];
  outfit: OutfitChecklist;
  goldenHour: {
    start: string;
    end: string;
    blueStart: string;
    countdown: string;
    label: string;
  };
  pressureDelta3h: number;
}

export interface TripCitySummary {
  place: Place;
  weather: FullWeatherData;
  escapeScore: number;
  avgTemp: number;
  maxRainProb: number;
  aqi: number | null;
  mood: WeatherMood;
  verdict: string;
}

export interface QueryResponse {
  answer: string;
  category: string;
  action?: {
    type: 'mood' | 'tab' | 'postcard' | 'live';
    value: string;
  };
}
