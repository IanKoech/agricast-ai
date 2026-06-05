export type Crop = "maize" | "tea" | "beans" | "vegetables" | "coffee" | "wheat" | "sorghum";

export interface FormState {
  lat: string;
  lon: string;
  crop: Crop;
  label: string;
}

export interface Recommendation {
  type: "good" | "warning" | "danger" | "info";
  title: string;
  body: string;
}

export interface ForecastResponse {
  data: Record<string, unknown>;
  rateLimit?: {
    limit?: string | null;
    remaining?: string | null;
    reset?: string | null;
  };
}

export interface GeocodeResult {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface GeocodeResponse {
  results: GeocodeResult[];
}
