/** Types for optional live data (current weather and ISS position). */

export type WeatherConditionKey =
  | 'clear'
  | 'mainly-clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'freezing-rain'
  | 'snow'
  | 'showers'
  | 'snow-showers'
  | 'thunderstorm';

export interface HourlyForecastPoint {
  /** Local model time (ISO without offset). */
  time: string;
  temperatureC: number | null;
  precipitationProbabilityPct: number | null;
  weatherCode: number | null;
}

export interface CurrentWeather {
  cityId: string;
  /** Model time of the current conditions (ISO, local time without timezone offset as returned by Open-Meteo). */
  observedAt: string | null;
  temperatureC: number | null;
  apparentC: number | null;
  humidityPct: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  windSpeedKmh: number | null;
  windDirectionDeg: number | null;
  isDay: boolean | null;
  sunrise: string | null;
  sunset: string | null;
  timezone: string | null;
  /** Client time when the response was received. */
  fetchedAt: string;
  modelLatitude: number | null;
  modelLongitude: number | null;
  elevationM: number | null;
  /** Hourly forecast points for the rest of the local day (present when the provider returns them). */
  hourly?: HourlyForecastPoint[];
}

export interface IssPosition {
  latitude: number;
  longitude: number;
  altitudeKm: number | null;
  velocityKmh: number | null;
  visibility: string | null;
  /** Unix timestamp reported by the service, in milliseconds. */
  timestampMs: number | null;
  fetchedAt: string;
}
