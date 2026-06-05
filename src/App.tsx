import { useEffect, useMemo, useState } from "react";
import { fetchForecast, searchLocations } from "./api";
import {
  actionForScore,
  buildRecommendations,
  calculateFarmScore,
  formatDate,
  formatPercent,
  formatRainRisk,
  formatTemp,
  formatWind,
  getCurrent,
  getDaily,
  getSummary,
  numberValue,
  readValue,
  riskClass,
} from "./risk";
import type { Crop, FormState, GeocodeResult, Recommendation } from "./types";

const sampleLocations = [
  { label: "Bomet, Kenya", value: "Bomet", lat: "-0.7813", lon: "35.3416" },
  { label: "Nairobi, Kenya", value: "Nairobi", lat: "-1.2921", lon: "36.8219" },
  { label: "Kisumu, Kenya", value: "Kisumu", lat: "-0.0917", lon: "34.7680" },
  { label: "Kilifi, Kenya", value: "Kilifi", lat: "-3.2192", lon: "40.1169" },
];

const crops: Array<{ value: Crop; label: string; focus: string }> = [
  { value: "maize", label: "Maize", focus: "Rain timing, heat stress, and nitrogen application windows" },
  { value: "tea", label: "Tea", focus: "Moisture consistency, heat stress, and plucking conditions" },
  { value: "beans", label: "Beans", focus: "Rain interruption, disease pressure, and drying windows" },
  { value: "vegetables", label: "Vegetables", focus: "Irrigation demand, heat stress, and short-cycle field work" },
  { value: "coffee", label: "Coffee", focus: "Flowering moisture, disease pressure, and harvest drying windows" },
  { value: "wheat", label: "Wheat", focus: "Wind exposure, lodging risk, and harvest drying windows" },
  { value: "sorghum", label: "Sorghum", focus: "Heat tolerance, moisture stress, and planting windows" },
];

const initialForm: FormState = {
  lat: sampleLocations[0].lat,
  lon: sampleLocations[0].lon,
  crop: "maize",
  label: sampleLocations[0].value,
};

export default function App() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [selectedLocation, setSelectedLocation] = useState(sampleLocations[0].value);
  const [locationQuery, setLocationQuery] = useState("");
  const [locationResults, setLocationResults] = useState<GeocodeResult[]>([]);
  const [locationStatus, setLocationStatus] = useState("");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [status, setStatus] = useState("Ready");
  const [error, setError] = useState("");

  const current = useMemo(() => (data ? getCurrent(data) : {}), [data]);
  const daily = useMemo(() => (data ? getDaily(data) : []), [data]);
  const score = useMemo(() => calculateFarmScore(current, daily[0]), [current, daily]);
  const recommendations = useMemo<Recommendation[]>(
    () => (data ? buildRecommendations(current, daily, form.crop) : []),
    [current, daily, data, form.crop],
  );
  const rainWindow = useMemo(() => summarizeRainWindow(daily), [daily]);
  const riskBreakdown = useMemo(() => buildRiskBreakdown(current, daily), [current, daily]);
  const selectedCrop = crops.find((crop) => crop.value === form.crop) || crops[0];
  const isSearchingLocation = locationStatus === "Searching";
  const isAnalyzing = status === "Loading";

  useEffect(() => {
    void loadForecast(initialForm);
  }, []);

  async function loadForecast(nextForm = form) {
    setStatus("Loading");
    setError("");

    try {
      const params = new URLSearchParams({
        lat: nextForm.lat,
        lon: nextForm.lon,
        days: "7",
        units: "metric",
        ai: "true",
      });
      const payload = await fetchForecast(params);
      setData(payload.data);
      setStatus("Updated");
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : "Forecast request failed";
      setError(message);
      setStatus("Error");
    }
  }

  async function handleLocationSearch() {
    if (!locationQuery.trim()) return;

    setLocationStatus("Searching");
    setLocationResults([]);

    try {
      const payload = await searchLocations(locationQuery);
      setLocationResults(payload.results);
      setLocationStatus(payload.results.length ? "Select a result" : "No matches found");
    } catch (requestError) {
      setLocationStatus(requestError instanceof Error ? requestError.message : "Location search failed");
    }
  }

  function applyGeocodeResult(result: GeocodeResult) {
    const label = [result.name, result.admin1, result.country].filter(Boolean).join(", ");
    const nextForm = {
      ...form,
      lat: String(result.latitude),
      lon: String(result.longitude),
      label,
    };

    setForm(nextForm);
    setSelectedLocation("custom");
    setLocationResults([]);
    setLocationQuery(label);
    setLocationStatus("Location selected");
  }

  function updateSample(value: string) {
    setSelectedLocation(value);
    const selected = sampleLocations.find((location) => location.value === value);

    if (selected) {
      setLocationResults([]);
      setLocationQuery("");
      setForm((previous) => ({
        ...previous,
        lat: selected.lat,
        lon: selected.lon,
        label: selected.value,
      }));
    }
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    const isCoordinateField = key === "lat" || key === "lon";
    if (isCoordinateField) setSelectedLocation("custom");
    setForm((previous) => ({ ...previous, [key]: value, label: isCoordinateField ? "Custom farm" : previous.label }));
  }

  function scrollToSection(sectionId: string) {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 48 48" role="img">
              <path d="M24 5c7.7 6.2 13 14.7 13 23.1C37 36 32 42 24 42S11 36 11 28.1C11 19.7 16.3 11.2 24 5Z" />
              <path d="M15.5 29.5c5.5-5.9 12.3-8.4 20-7.5" />
              <path d="M20.5 34.5c3.1-5.1 7.4-8.2 12.8-9.3" />
            </svg>
          </span>
          <div>
            <h1>AgriCast AI</h1>
            <p className="brand-slogan">Weather intelligence for every field.</p>
          </div>
        </div>
        <nav className="page-tabs" aria-label="Primary">
          <button className="tab" type="button" onClick={() => scrollToSection("overview")}>Overview</button>
          <button className="tab" type="button" onClick={() => scrollToSection("insights")}>Insights</button>
          <button className="tab" type="button" onClick={() => scrollToSection("forecast")}>Forecast</button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Farm weather intelligence</p>
            <h2>Forecasts translated into field decisions.</h2>
            <p>
              Search a farm area, inspect WeatherAI forecast data, and turn rain, heat, wind,
              and humidity signals into practical crop operations.
            </p>
          </div>

          <form
            className="location-panel"
            onSubmit={(event) => {
              event.preventDefault();
              void loadForecast();
            }}
          >
            <div className="search-row">
              <div>
                <label htmlFor="locationSearch">Search location</label>
                <input
                  id="locationSearch"
                  placeholder="Try Bomet, Eldoret, Nakuru..."
                  value={locationQuery}
                  onChange={(event) => setLocationQuery(event.target.value)}
                />
              </div>
              <button className="secondary-button" type="button" disabled={isSearchingLocation} onClick={() => void handleLocationSearch()}>
                {isSearchingLocation ? "Searching..." : "Search"}
              </button>
            </div>

            {isSearchingLocation && <ProgressBar label="Resolving farm location" />}
            {locationStatus && <p className="form-note">{locationStatus}</p>}
            {locationResults.length > 0 && (
              <div className="result-list">
                {locationResults.map((result) => (
                  <button
                    className="result-button"
                    key={`${result.name}-${result.latitude}-${result.longitude}`}
                    type="button"
                    onClick={() => applyGeocodeResult(result)}
                  >
                    <span className="result-icon">Pin</span>
                    <span className="result-copy">
                      <strong>{result.name}</strong>
                      <small>{[result.admin1, result.country].filter(Boolean).join(", ")}</small>
                    </span>
                    <span className="result-meta">
                      {Number(result.latitude).toFixed(2)}, {Number(result.longitude).toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="selected-location">
              <span>Selected farm area</span>
              <strong>{form.label}</strong>
              <p>
                {Number(form.lat).toFixed(4)}, {Number(form.lon).toFixed(4)}
              </p>
            </div>

            <label htmlFor="sampleLocation">Sample farm area</label>
            <select id="sampleLocation" value={selectedLocation} onChange={(event) => updateSample(event.target.value)}>
              {sampleLocations.map((location) => (
                <option key={location.value} value={location.value}>
                  {location.label}
                </option>
              ))}
              <option value="custom">Custom coordinates</option>
            </select>

            <div className="coordinate-grid">
              <Field label="Latitude" id="lat" value={form.lat} onChange={(value) => updateField("lat", value)} />
              <Field label="Longitude" id="lon" value={form.lon} onChange={(value) => updateField("lon", value)} />
            </div>

            <div>
              <label htmlFor="crop">Crop focus</label>
              <select id="crop" value={form.crop} onChange={(event) => updateField("crop", event.target.value as Crop)}>
                {crops.map((crop) => (
                  <option key={crop.value} value={crop.value}>
                    {crop.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="crop-note">
              <span>{selectedCrop.label} focus</span>
              <p>{selectedCrop.focus}</p>
            </div>

            {isAnalyzing && <ProgressBar label="Analyzing WeatherAI forecast" />}
            <button type="submit" disabled={isAnalyzing}>
              {isAnalyzing ? "Analyzing..." : "Analyze farm weather"}
            </button>
            <p className="form-note">Location search resolves place names to coordinates before calling WeatherAI.</p>
          </form>
        </section>

        <section className="quick-grid" id="overview">
          <SignalCard label="Farm score" value={data ? `${score}/100` : "--"} detail={actionForScore(score)} />
          <SignalCard label="Rain window" value={rainWindow.title} detail={rainWindow.detail} />
          <SignalCard label="Current temp" value={formatTemp(readValue(current, ["temperature", "temp", "temperature_2m"]))} detail={form.label} />
          <SignalCard label="Wind" value={formatWind(readValue(current, ["wind_speed", "windspeed", "windSpeed"]))} detail="Spraying drift indicator" />
        </section>

        <section className="content-grid">
          <article className="panel current-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Current conditions</p>
                <h3>{form.label}</h3>
              </div>
              <div className="temp-reading">{formatTemp(readValue(current, ["temperature", "temp", "temperature_2m"]))}</div>
            </div>
            <div className="metric-grid">
              <Metric label="Rain risk" value={daily[0] ? formatRainRisk(daily[0]) : "--"} />
              <Metric label="Wind" value={formatWind(readValue(current, ["wind_speed", "windspeed", "windSpeed"]))} />
              <Metric label="Humidity" value={formatPercent(readValue(current, ["humidity", "relative_humidity", "relativeHumidity"]))} />
              <Metric label="Farm score" value={data ? `${score}/100` : "--"} />
            </div>
          </article>

          <article className="panel summary-panel">
            <p className="eyebrow">WeatherAI summary</p>
            <h3>Operational brief</h3>
            <p>{error || normalizeSummary(getSummary(data || {})) || "Run an analysis to load the WeatherAI forecast summary."}</p>
          </article>
        </section>

        <section className="decision-grid" id="insights">
          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Decision intelligence</p>
                <h3>What is going on in the field?</h3>
              </div>
              <span className="status-pill">{status}</span>
            </div>
            <div className="insight-grid">
              {riskBreakdown.map((item) => (
                <div className="insight-card" key={item.title}>
                  <span>{item.label}</span>
                  <strong className={item.className}>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Recommended actions</p>
                <h3>Next field moves</h3>
              </div>
            </div>
            <div className="action-stack">
              {error ? (
                <div className="recommendation danger">{error}</div>
              ) : recommendations.length ? (
                recommendations.map((item) => (
                  <div className={`recommendation ${item.type}`} key={item.title}>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                  </div>
                ))
              ) : (
                <div className="recommendation muted">Forecast recommendations will appear here.</div>
              )}
            </div>
          </article>
        </section>

        <section className="panel" id="forecast">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">7-day outlook</p>
              <h3>Daily farm risk</h3>
            </div>
          </div>
          <div className="forecast-list">
            {daily.map((day, index) => (
              <ForecastRow day={day} index={index} key={`${index}-${String(readValue(day, ["date", "time", "day"]))}`} />
            ))}
          </div>
        </section>

      </main>
    </>
  );
}

function Field({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" step="0.0001" value={value} required onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function ProgressBar({ label }: { label: string }) {
  return (
    <div className="progress-block" role="status" aria-live="polite">
      <div className="progress-label">
        <span>{label}</span>
        <strong>Working</strong>
      </div>
      <div className="progress-track">
        <span />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SignalCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <article className="signal-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

function ForecastRow({ day, index }: { day: Record<string, unknown>; index: number }) {
  const dayScore = calculateFarmScore({}, day);
  const temp =
    numberValue(day, ["temperature_max", "max_temp", "temp_max"]) ??
    numberValue(day, ["temperature", "temp", "temperature_2m"]);

  return (
    <div className="forecast-item">
      <div>
        <span>Day</span>
        <strong>{index === 0 ? "Today" : formatDate(readValue(day, ["date", "time", "day"]))}</strong>
      </div>
      <div>
        <span>Temp</span>
        <strong>{formatTemp(temp)}</strong>
      </div>
      <div>
        <span>Rain</span>
        <strong>{formatRainRisk(day)}</strong>
      </div>
      <div>
        <span>Wind</span>
        <strong>{formatWind(numberValue(day, ["wind_speed", "windspeed", "windSpeed", "wind_speed_max"]))}</strong>
      </div>
      <div>
        <span>Score</span>
        <strong className={riskClass(dayScore)}>{dayScore}/100</strong>
      </div>
      <div>
        <span>Best action</span>
        <strong>{actionForScore(dayScore)}</strong>
      </div>
    </div>
  );
}

function summarizeRainWindow(days: Record<string, unknown>[]) {
  const firstWetIndex = days.findIndex((day) => {
    const probability = numberValue(day, ["precipitation_probability", "rain_probability", "precipitationProbability"]);
    const rainMm = numberValue(day, ["precipitation", "rain", "rain_mm", "precipitation_sum"]);
    return (probability ?? 0) >= 55 || (rainMm ?? 0) >= 8;
  });

  if (firstWetIndex === -1) return { title: "Low", detail: "No strong rain signal in the visible forecast." };
  if (firstWetIndex === 0) return { title: "Today", detail: "Rain may interrupt field work today." };
  return { title: `Day ${firstWetIndex + 1}`, detail: "Plan spraying and drying work before this window." };
}

function buildRiskBreakdown(current: Record<string, unknown>, days: Record<string, unknown>[]) {
  const today = days[0] || {};
  const rain = formatRainRisk(today);
  const wind = numberValue(today, ["wind_speed", "windspeed", "windSpeed", "wind_speed_max"]) ?? numberValue(current, ["wind_speed", "windspeed", "windSpeed"]);
  const temp = numberValue(today, ["temperature_max", "max_temp", "temp_max", "temperature"]) ?? numberValue(current, ["temperature", "temp"]);
  const humidity = readValue(current, ["humidity", "relative_humidity", "relativeHumidity"]);

  return [
    {
      label: "Rain impact",
      title: rain,
      detail: "Used to decide whether spraying, fertilizer application, or drying should wait.",
      className: "risk-medium",
    },
    {
      label: "Wind drift",
      title: formatWind(wind),
      detail: "Higher wind increases spray drift and makes light field work less predictable.",
      className: (wind ?? 0) >= 28 ? "risk-high" : "risk-low",
    },
    {
      label: "Heat stress",
      title: formatTemp(temp),
      detail: "High heat can stress seedlings and increase irrigation demand.",
      className: (temp ?? 0) >= 31 ? "risk-high" : "risk-low",
    },
    {
      label: "Moisture signal",
      title: formatPercent(humidity),
      detail: "Humidity gives context for disease pressure, drying speed, and crop stress.",
      className: Number(humidity) >= 80 ? "risk-medium" : "risk-low",
    },
  ];
}

function normalizeSummary(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "0") return "";
  return trimmed;
}
