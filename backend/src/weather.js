import { ApiError } from './errors.js';

export const CITIES = {
  karachi: [24.86, 67.01], hyderabad: [25.39, 68.37], sukkur: [27.7, 68.86], larkana: [27.56, 68.21],
  lahore: [31.55, 74.34], islamabad: [33.69, 73.05], faisalabad: [31.42, 73.09], multan: [30.2, 71.47],
  peshawar: [34.01, 71.58], quetta: [30.18, 67.0],
};
const FRESH = 30 * 60_000;
const cache = new Map();

async function json(url, fetcher) {
  const r = await fetcher(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`weather ${r.status}`);
  return r.json();
}

export async function weather(city, fetcher = fetch) {
  if (!Object.hasOwn(CITIES, city)) throw new ApiError(400, 'VALIDATION_FAILED', 'unknown city');
  const hit = cache.get(city);
  if (hit && Date.now() - hit.at < FRESH) return hit.data;
  const [lat, lon] = CITIES[city];
  const place = `latitude=${lat}&longitude=${lon}&timezone=Asia%2FKarachi`;
  try {
    const [w, a] = await Promise.all([
      json(`https://api.open-meteo.com/v1/forecast?${place}&current=temperature_2m,apparent_temperature,relative_humidity_2m&daily=temperature_2m_max,apparent_temperature_max&forecast_days=2`, fetcher),
      json(`https://air-quality-api.open-meteo.com/v1/air-quality?${place}&current=pm2_5,us_aqi`, fetcher).catch(() => null),
    ]);
    const data = {
      city, at: Date.now(), temp: w.current.temperature_2m, feels: w.current.apparent_temperature, humidity: w.current.relative_humidity_2m,
      maxToday: w.daily.temperature_2m_max[0], feelsMaxToday: w.daily.apparent_temperature_max[0], feelsMaxTomorrow: w.daily.apparent_temperature_max[1],
      aqi: a?.current?.us_aqi ?? null, pm25: a?.current?.pm2_5 ?? null,
    };
    cache.set(city, { at: Date.now(), data });
    return data;
  } catch (e) {
    if (hit) return hit.data; // purani maloomat apne waqt ke saath, khali screen se behtar
    throw new ApiError(502, 'WEATHER_UNAVAILABLE', 'weather service did not answer');
  }
}
