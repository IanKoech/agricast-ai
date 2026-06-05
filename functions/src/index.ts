import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import * as logger from "firebase-functions/logger";

const weatherAiApiKey = defineSecret("WEATHERAI_API_KEY");
const weatherAiBaseUrl = "https://api.weather-ai.co";

export const api = onRequest({ secrets: [weatherAiApiKey] }, async (request, response) => {
  response.set("Access-Control-Allow-Origin", "*");
  response.set("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (request.method === "OPTIONS") {
    response.status(204).send("");
    return;
  }

  if (request.method !== "GET") {
    response.status(405).json({ message: "Method not allowed" });
    return;
  }

  const route = normalizeRoute(request.path);

  if (route === "/weather") {
    await proxyWeather(request.url, response);
    return;
  }

  if (route === "/geocode") {
    await proxyGeocode(request.url, response);
    return;
  }

  response.status(404).json({ message: "Unknown API route" });
});

async function proxyWeather(requestUrl: string, response: FirebaseFunctionResponse) {
  const apiKey = getApiKey();
  if (!apiKey) {
    response.status(500).json({
      message: "Missing WEATHERAI_API_KEY. Set it as a Firebase Functions secret.",
    });
    return;
  }

  const url = new URL(requestUrl, "https://agricast.local");
  const lat = url.searchParams.get("lat");
  const lon = url.searchParams.get("lon");

  if (!lat || !lon) {
    response.status(400).json({ message: "lat and lon query parameters are required." });
    return;
  }

  url.searchParams.set("days", url.searchParams.get("days") || "7");
  url.searchParams.set("units", url.searchParams.get("units") || "metric");

  await callWeatherAi(`/v1/weather?${url.searchParams.toString()}`, apiKey, response);
}

async function proxyGeocode(requestUrl: string, response: FirebaseFunctionResponse) {
  const url = new URL(requestUrl, "https://agricast.local");
  const query = url.searchParams.get("q")?.trim();

  if (!query) {
    response.status(400).json({ message: "q query parameter is required." });
    return;
  }

  try {
    const geocodeUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
    geocodeUrl.searchParams.set("name", query);
    geocodeUrl.searchParams.set("count", "6");
    geocodeUrl.searchParams.set("language", "en");
    geocodeUrl.searchParams.set("format", "json");

    const geocodeResponse = await fetch(geocodeUrl);
    const data = (await geocodeResponse.json().catch(() => ({}))) as {
      results?: Array<Record<string, unknown>>;
    };

    response.status(geocodeResponse.status).json({
      results: (data.results || []).map((item) => ({
        name: item.name,
        country: item.country,
        admin1: item.admin1,
        latitude: item.latitude,
        longitude: item.longitude,
      })),
    });
  } catch (error) {
    logger.error("Geocoding proxy error", error);
    response.status(502).json({
      message: "Unable to search locations.",
      detail: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

async function callWeatherAi(path: string, apiKey: string, response: FirebaseFunctionResponse) {
  try {
    const weatherResponse = await fetch(`${weatherAiBaseUrl}${path}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });

    const data = await weatherResponse.json().catch(() => ({}));

    response.status(weatherResponse.status).json({
      data,
      rateLimit: {
        limit: weatherResponse.headers.get("X-RateLimit-Limit"),
        remaining: weatherResponse.headers.get("X-RateLimit-Remaining"),
        reset: weatherResponse.headers.get("X-RateLimit-Reset"),
      },
    });
  } catch (error) {
    logger.error("WeatherAI proxy error", error);
    response.status(502).json({
      message: "Unable to reach WeatherAI.",
      detail: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

function normalizeRoute(path: string): string {
  const clean = path.replace(/^\/api/, "");
  return clean === "" ? "/" : clean;
}

function getApiKey(): string | undefined {
  return weatherAiApiKey.value() || process.env.WEATHERAI_API_KEY;
}

type FirebaseFunctionResponse = Parameters<Parameters<typeof onRequest>[0]>[1];
