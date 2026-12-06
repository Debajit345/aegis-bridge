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

export async function fetchLiveWeather(
  latitude: number,
  longitude: number
): Promise<{ weather: WeatherTelemetry | null; warning: string | null }> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", latitude.toFixed(4));
  url.searchParams.set("longitude", longitude.toFixed(4));
  url.searchParams.set(
    "current",
    "temperature_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m"
  );
  url.searchParams.set("timezone", "auto");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        weather: null,
        warning: `Open-Meteo weather query returned HTTP ${res.status}.`,
      };
    }

    const data = (await res.json()) as {
      current?: {
        time?: string;
        temperature_2m?: number;
        precipitation?: number;
        weather_code?: number;
        wind_speed_10m?: number;
        wind_gusts_10m?: number;
      };
    };

    if (!data.current) {
      return {
        weather: null,
        warning: "Open-Meteo response missing current weather block.",
      };
    }

    const temperatureC = Number(data.current.temperature_2m ?? 0);
    const precipitationMm = Number(data.current.precipitation ?? 0);
    const windKmh = Number(data.current.wind_speed_10m ?? 0);
    const windGustKmh =
      data.current.wind_gusts_10m !== undefined
        ? Number(data.current.wind_gusts_10m)
        : null;
    const weatherCode = Number(data.current.weather_code ?? 0);
    const conditionLabel = WMO_WEATHER_CODES[weatherCode] ?? `Weather code ${weatherCode}`;

    const severeWeatherFlags: string[] = [];
    if (precipitationMm >= 10) {
      severeWeatherFlags.push(`Heavy active precipitation (${precipitationMm} mm/h) — flash flood risk`);
    } else if (precipitationMm >= 2) {
      severeWeatherFlags.push(`Active rainfall (${precipitationMm} mm/h) — slick roads / visibility hazard`);
    }
    if ((windGustKmh ?? windKmh) >= 60) {
      severeWeatherFlags.push(`Severe wind gusts (${windGustKmh ?? windKmh} km/h) — downed wire/tree risk`);
    } else if (windKmh >= 35) {
      severeWeatherFlags.push(`High sustained winds (${windKmh} km/h)`);
    }
    if (weatherCode >= 95) {
      severeWeatherFlags.push("Thunderstorm / lightning activity detected");
    }
    if (temperatureC >= 40) {
      severeWeatherFlags.push(`Extreme heat (${temperatureC}°C) — heatstroke risk`);
    }

    return {
      weather: {
        temperatureC,
        precipitationMm,
        windKmh,
        windGustKmh,
        weatherCode,
        conditionLabel,
        severeWeatherFlags,
        observedAt: data.current.time ?? new Date().toISOString(),
        source: "Open-Meteo",
      },
      warning: null,
    };
  } catch (err) {
    return {
      weather: null,
      warning: `Live weather lookup unavailable (${err instanceof Error ? err.message : "network error"}).`,
    };
  }
}
