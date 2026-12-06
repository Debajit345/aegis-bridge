import { TtlCache } from "../cache";
import { fetchJsonWithTimeout } from "../http";
import { WeatherTelemetry } from "../schemas";

const WMO_WEATHER_CODES: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  71: "Slight snow",
  73: "Moderate snow",
  75: "Heavy snow",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

interface OpenMeteoResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
  };
}

const weatherCache = new TtlCache<WeatherTelemetry>({
  ttlMs: 5 * 60 * 1000,
  maxEntries: 200,
});

function computeSevereWeatherFlags(
  temperatureC: number,
  precipitationMm: number,
  windKmh: number,
  windGustKmh: number | null,
  weatherCode: number
): string[] {
  const flags: string[] = [];
  if (precipitationMm >= 10) {
    flags.push(`Heavy active precipitation (${precipitationMm} mm/h) — flash flood risk`);
  } else if (precipitationMm >= 2) {
    flags.push(`Active rainfall (${precipitationMm} mm/h) — slick roads / visibility hazard`);
  }
  const peakWind = windGustKmh ?? windKmh;
  if (peakWind >= 60) {
    flags.push(`Severe wind gusts (${peakWind} km/h) — downed wire/tree risk`);
  } else if (windKmh >= 35) {
    flags.push(`High sustained winds (${windKmh} km/h)`);
  }
  if (weatherCode >= 95) {
    flags.push("Thunderstorm / lightning activity detected");
  }
  if (temperatureC >= 40) {
    flags.push(`Extreme heat (${temperatureC}°C) — heatstroke risk`);
  }
  return flags;
}

export async function fetchLiveWeather(
  latitude: number,
  longitude: number
): Promise<{ weather: WeatherTelemetry | null; warning: string | null }> {
  const cacheKey = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (cached) {
    return { weather: cached, warning: null };
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", latitude.toFixed(4));
  url.searchParams.set("longitude", longitude.toFixed(4));
  url.searchParams.set(
    "current",
    "temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m"
  );
  url.searchParams.set("timezone", "auto");

  const res = await fetchJsonWithTimeout<OpenMeteoResponse>(url.toString(), {}, 4000);
  if (!res.ok) {
    return { weather: null, warning: `Live weather lookup unavailable (${res.error}).` };
  }

  const current = res.data.current;
  if (!current) {
    return { weather: null, warning: "Open-Meteo response missing current weather block." };
  }

  const temperatureC = Number(current.temperature_2m ?? 0);
  const precipitationMm = Number(current.precipitation ?? 0);
  const windKmh = Number(current.wind_speed_10m ?? 0);
  const windGustKmh =
    current.wind_gusts_10m !== undefined ? Number(current.wind_gusts_10m) : null;
  const weatherCode = Number(current.weather_code ?? 0);

  const weather: WeatherTelemetry = {
    temperatureC,
    precipitationMm,
    windKmh,
    windGustKmh,
    weatherCode,
    conditionLabel: WMO_WEATHER_CODES[weatherCode] ?? `Weather code ${weatherCode}`,
    severeWeatherFlags: computeSevereWeatherFlags(
      temperatureC,
      precipitationMm,
      windKmh,
      windGustKmh,
      weatherCode
    ),
    observedAt: current.time ?? new Date().toISOString(),
    source: "Open-Meteo",
  };

  weatherCache.set(cacheKey, weather);
  return { weather, warning: null };
}
