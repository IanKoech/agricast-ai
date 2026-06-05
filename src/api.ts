import type { ForecastResponse, GeocodeResponse } from "./types";

export async function fetchForecast(params: URLSearchParams): Promise<ForecastResponse> {
  const response = await fetch(`/api/weather?${params.toString()}`);
  const payload = (await response.json()) as ForecastResponse & { message?: string };

  if (!response.ok) {
    throw new Error(payload.message || "WeatherAI request failed");
  }

  return payload;
}

export async function searchLocations(query: string): Promise<GeocodeResponse> {
  const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
  const payload = (await response.json()) as GeocodeResponse & { message?: string };

  if (!response.ok) {
    throw new Error(payload.message || "Location search failed");
  }

  return payload;
}
