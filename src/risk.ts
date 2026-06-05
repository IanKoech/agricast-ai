import type { Crop, Recommendation } from "./types";

type UnknownRecord = Record<string, unknown>;

export function getCurrent(data: UnknownRecord): UnknownRecord {
  return (
    readValue(data, ["current", "current_weather", "currentWeather", "weather.current"]) as
      | UnknownRecord
      | null
  ) || data;
}

export function getDaily(data: UnknownRecord): UnknownRecord[] {
  const candidates = [
    data.daily,
    readValue(data, ["forecast.daily"]),
    data.forecast,
    data.days,
    readValue(data, ["weather.daily"]),
    readValue(data, ["data.daily"]),
  ];

  const daily = candidates.find(Array.isArray) as UnknownRecord[] | undefined;
  if (daily) return daily.slice(0, 7);

  const current = getCurrent(data);
  return [
    {
      date: new Date().toISOString(),
      temperature: readValue(current, ["temperature", "temp", "temperature_2m"]),
      wind_speed: readValue(current, ["wind_speed", "windspeed", "windSpeed"]),
      precipitation_probability: readValue(current, ["precipitation_probability", "rain_probability"]),
      precipitation: readValue(current, ["precipitation", "rain", "rain_mm"]),
      humidity: readValue(current, ["humidity", "relative_humidity", "relativeHumidity"]),
    },
  ];
}

export function getSummary(data: UnknownRecord): string {
  const value = readValue(data, [
    "ai_summary",
    "summary",
    "aiSummary",
    "insight",
    "analysis",
    "weather_summary",
    "forecast.summary",
  ]);

  if (Array.isArray(value)) return value.join(" ");
  if (isRecord(value)) return String(value.text || value.summary || "");
  return typeof value === "string" ? value : "";
}

export function buildRecommendations(
  current: UnknownRecord,
  daily: UnknownRecord[],
  crop: Crop,
): Recommendation[] {
  const today = daily[0] || {};
  const rainMm = numberValue(today, ["precipitation", "rain", "rain_mm", "precipitation_sum"]);
  const rainProbability = numberValue(today, [
    "precipitation_probability",
    "rain_probability",
    "precipitationProbability",
  ]);
  const wind =
    numberValue(today, ["wind_speed", "windspeed", "windSpeed", "wind_speed_max"]) ??
    numberValue(current, ["wind_speed", "windspeed", "windSpeed"]);
  const temp =
    numberValue(today, ["temperature", "temp", "temperature_max", "max_temp"]) ??
    numberValue(current, ["temperature", "temp"]);

  const recommendations: Recommendation[] = [];

  if ((rainMm ?? 0) >= 12 || (rainProbability ?? 0) >= 65) {
    recommendations.push({
      type: "warning",
      title: "Delay spraying",
      body: "Rain risk is high enough that pesticide or fertilizer application may wash off.",
    });
  } else {
    recommendations.push({
      type: "good",
      title: "Spraying window is usable",
      body: "Rain risk is manageable. Confirm wind conditions before applying chemicals.",
    });
  }

  if ((wind ?? 0) >= 28) {
    recommendations.push({
      type: "danger",
      title: "Wind risk",
      body: "Avoid spraying and secure light field equipment until winds ease.",
    });
  }

  if ((temp ?? 0) >= 31) {
    recommendations.push({
      type: "warning",
      title: "Heat stress watch",
      body: `${capitalize(crop)} may need early-morning irrigation or shade checks during peak heat.`,
    });
  }

  if ((rainMm ?? 0) < 3 && (rainProbability ?? 0) < 35) {
    recommendations.push({
      type: "info",
      title: "Irrigation planning",
      body: "Low rain signal today. Prioritize recently planted or shallow-rooted sections.",
    });
  }

  return recommendations.slice(0, 4);
}

export function calculateFarmScore(current: UnknownRecord, today: UnknownRecord = {}): number {
  let score = 100;
  const rainMm = numberValue(today, ["precipitation", "rain", "rain_mm", "precipitation_sum"]);
  const rainProbability = numberValue(today, [
    "precipitation_probability",
    "rain_probability",
    "precipitationProbability",
  ]);
  const wind =
    numberValue(today, ["wind_speed", "windspeed", "windSpeed", "wind_speed_max"]) ??
    numberValue(current, ["wind_speed", "windspeed", "windSpeed"]);
  const temp =
    numberValue(today, ["temperature", "temp", "temperature_max", "max_temp"]) ??
    numberValue(current, ["temperature", "temp"]);

  if ((rainMm ?? 0) > 20) score -= 28;
  else if ((rainMm ?? 0) > 8) score -= 16;
  if ((rainProbability ?? 0) > 70) score -= 16;
  if ((wind ?? 0) > 30) score -= 18;
  if ((temp ?? 0) > 32) score -= 14;
  if ((temp ?? 0) < 8) score -= 14;

  return Math.max(30, Math.min(100, Math.round(score)));
}

export function readValue(source: unknown, keys: string[]): unknown {
  for (const key of keys) {
    const value = key.split(".").reduce<unknown>((obj, part) => {
      if (!isRecord(obj)) return undefined;
      return obj[part];
    }, source);

    if (value !== undefined && value !== null && value !== "") return value;
  }

  return null;
}

export function numberValue(source: UnknownRecord, keys: string[]): number | null {
  const value = readValue(source, keys);
  if (value === null) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function formatTemp(value: unknown): string {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}C` : "--";
}

export function formatWind(value: unknown): string {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)} km/h` : "--";
}

export function formatPercent(value: unknown): string {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number)}%` : "--";
}

export function formatRainRisk(day: UnknownRecord = {}): string {
  const probability = numberValue(day, [
    "precipitation_probability",
    "rain_probability",
    "precipitationProbability",
  ]);
  const rainMm = numberValue(day, ["precipitation", "rain", "rain_mm", "precipitation_sum"]);

  if (probability !== null) return `${Math.round(probability)}%`;
  if (rainMm !== null) return `${Math.round(rainMm)} mm`;
  return "--";
}

export function formatDate(value: unknown): string {
  if (!value) return "Forecast day";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export function actionForScore(score: number): string {
  if (score >= 78) return "Good field-work window";
  if (score >= 58) return "Proceed with caution";
  return "Prioritize protection and monitoring";
}

export function riskClass(score: number): string {
  if (score >= 78) return "risk-low";
  if (score >= 58) return "risk-medium";
  return "risk-high";
}

function capitalize(value: string): string {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
