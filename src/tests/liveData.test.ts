/** Unit tests for optional live data clients, current-weather parsing and asset URL resolution. */
import { describe, expect, it } from 'vitest';
import {
  CURRENT_WEATHER_VARIABLES,
  HOURLY_FORECAST_VARIABLES,
  LiveWeatherError,
  OPEN_METEO_FORECAST_ENDPOINT,
  buildForecastUrl,
  compassDirection,
  compassDirectionHi,
  describeWeatherCode,
  parseCurrentWeather,
} from '../services/data/liveWeather';
import {
  ISS_ENDPOINT,
  IssError,
  formatCoordinates,
  parseIssPosition,
} from '../services/data/issClient';
import { CARINA_NEBULA_URL, EARTH_TEXTURE_URL, assetUrl } from '../services/data/assets';

describe('Open-Meteo forecast URL builder', () => {
  const url = new URL(buildForecastUrl({ latitude: 22.8046, longitude: 86.2029 }));

  it('targets the keyless forecast endpoint with the required variables', () => {
    expect(`${url.origin}${url.pathname}`).toBe(OPEN_METEO_FORECAST_ENDPOINT);
    expect(url.searchParams.get('current')).toBe(CURRENT_WEATHER_VARIABLES.join(','));
    for (const variable of [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'precipitation',
      'weather_code',
      'wind_speed_10m',
      'wind_direction_10m',
      'is_day',
    ]) {
      expect(url.searchParams.get('current')).toContain(variable);
    }
  });

  it('requests the hourly forecast block alongside current conditions', () => {
    expect(url.searchParams.get('hourly')).toBe(HOURLY_FORECAST_VARIABLES.join(','));
    expect(url.searchParams.get('hourly')).toBe('temperature_2m,precipitation_probability,weather_code');
  });

  it('keeps coordinates, local timezone and daily sunrise/sunset', () => {
    expect(url.searchParams.get('latitude')).toBe('22.8046');
    expect(url.searchParams.get('longitude')).toBe('86.2029');
    expect(url.searchParams.get('daily')).toBe('sunrise,sunset');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('forecast_days')).toBe('1');
    expect(url.searchParams.get('wind_speed_unit')).toBe('kmh');
    expect(url.searchParams.get('temperature_unit')).toBe('celsius');
  });

  it('contains no API key or secret', () => {
    expect(url.searchParams.has('key')).toBe(false);
    expect(url.searchParams.has('apikey')).toBe(false);
  });
});

describe('parseCurrentWeather', () => {
  const payload = {
    latitude: 22.8,
    longitude: 86.2,
    elevation: 150,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-12-19T12:00',
      temperature_2m: 24.64,
      relative_humidity_2m: 58.4,
      apparent_temperature: 25.06,
      precipitation: 0.24,
      weather_code: 2,
      wind_speed_10m: 8.44,
      wind_direction_10m: 134.6,
      is_day: 1,
    },
    daily: {
      sunrise: ['2026-12-19T06:24'],
      sunset: ['2026-12-19T17:12'],
    },
  };

  it('parses and rounds values while keeping metadata', () => {
    const parsed = parseCurrentWeather(payload, 'jamshedpur', '2026-12-19T06:30:00.000Z');
    expect(parsed).toEqual({
      cityId: 'jamshedpur',
      observedAt: '2026-12-19T12:00',
      temperatureC: 24.6,
      apparentC: 25.1,
      humidityPct: 58,
      precipitationMm: 0.2,
      weatherCode: 2,
      windSpeedKmh: 8.4,
      windDirectionDeg: 135,
      isDay: true,
      sunrise: '2026-12-19T06:24',
      sunset: '2026-12-19T17:12',
      timezone: 'Asia/Kolkata',
      fetchedAt: '2026-12-19T06:30:00.000Z',
      modelLatitude: 22.8,
      modelLongitude: 86.2,
      elevationM: 150,
    });
  });

  it('preserves missing measurements as null, never zero', () => {
    const parsed = parseCurrentWeather(
      {
        current: {
          temperature_2m: 26,
          weather_code: 0,
          relative_humidity_2m: null,
          wind_speed_10m: 'not-a-number',
          is_day: 0,
        },
        daily: {},
      },
      'delhi',
    );
    expect(parsed.temperatureC).toBe(26);
    expect(parsed.humidityPct).toBeNull();
    expect(parsed.windSpeedKmh).toBeNull();
    expect(parsed.windDirectionDeg).toBeNull();
    expect(parsed.precipitationMm).toBeNull();
    expect(parsed.apparentC).toBeNull();
    expect(parsed.sunrise).toBeNull();
    expect(parsed.sunset).toBeNull();
    expect(parsed.timezone).toBeNull();
    expect(parsed.isDay).toBe(false);
  });

  it('throws a parse error when the current block or both key values are missing', () => {
    expect(() => parseCurrentWeather({}, 'x')).toThrow(LiveWeatherError);
    expect(() => parseCurrentWeather({ current: {} }, 'x')).toThrow(/temperature or weather code/i);
    expect(() => parseCurrentWeather({ current: { temperature_2m: null, weather_code: null } }, 'x')).toThrow(LiveWeatherError);
  });

  it('parses the optional hourly forecast, rounding values and keeping missing ones null', () => {
    const parsed = parseCurrentWeather(
      {
        ...payload,
        hourly: {
          time: ['2026-12-19T00:00', '2026-12-19T01:00', '2026-12-19T02:00'],
          temperature_2m: [22.04, null, 23.56],
          precipitation_probability: [12.6, 30, null],
          weather_code: [2.4, 61, 0],
        },
      },
      'jamshedpur',
    );
    expect(parsed.hourly).toEqual([
      { time: '2026-12-19T00:00', temperatureC: 22, precipitationProbabilityPct: 13, weatherCode: 2 },
      { time: '2026-12-19T01:00', temperatureC: null, precipitationProbabilityPct: 30, weatherCode: 61 },
      { time: '2026-12-19T02:00', temperatureC: 23.6, precipitationProbabilityPct: null, weatherCode: 0 },
    ]);
  });

  it('omits hourly entirely when the payload has no usable hourly block', () => {
    const withoutHourly = parseCurrentWeather(payload, 'jamshedpur');
    expect('hourly' in withoutHourly).toBe(false);
    expect(parseCurrentWeather({ ...payload, hourly: {} }, 'jamshedpur').hourly).toBeUndefined();
    expect(parseCurrentWeather({ ...payload, hourly: { time: ['', null] } }, 'jamshedpur').hourly).toBeUndefined();
  });

  it('caps hourly forecast points at 48 even if a longer series is returned', () => {
    const times = Array.from({ length: 60 }, (_, i) => `2026-12-19T${String(i % 24).padStart(2, '0')}:00`);
    const parsed = parseCurrentWeather(
      { ...payload, hourly: { time: times, temperature_2m: times.map(() => 20) } },
      'jamshedpur',
    );
    expect(parsed.hourly).toHaveLength(48);
  });
});

describe('WMO weather code mapping', () => {
  it('maps representative codes across every condition group', () => {
    expect(describeWeatherCode(0)?.key).toBe('clear');
    expect(describeWeatherCode(1)?.key).toBe('mainly-clear');
    expect(describeWeatherCode(2)?.key).toBe('partly-cloudy');
    expect(describeWeatherCode(3)?.key).toBe('overcast');
    expect(describeWeatherCode(45)?.key).toBe('fog');
    expect(describeWeatherCode(48)?.key).toBe('fog');
    expect(describeWeatherCode(51)?.key).toBe('drizzle');
    expect(describeWeatherCode(55)?.key).toBe('drizzle');
    expect(describeWeatherCode(56)?.key).toBe('freezing-rain');
    expect(describeWeatherCode(57)?.key).toBe('freezing-rain');
    expect(describeWeatherCode(61)?.key).toBe('rain');
    expect(describeWeatherCode(65)?.key).toBe('rain');
    expect(describeWeatherCode(66)?.key).toBe('freezing-rain');
    expect(describeWeatherCode(67)?.key).toBe('freezing-rain');
    expect(describeWeatherCode(71)?.key).toBe('snow');
    expect(describeWeatherCode(77)?.key).toBe('snow');
    expect(describeWeatherCode(80)?.key).toBe('showers');
    expect(describeWeatherCode(82)?.key).toBe('showers');
    expect(describeWeatherCode(85)?.key).toBe('snow-showers');
    expect(describeWeatherCode(86)?.key).toBe('snow-showers');
    expect(describeWeatherCode(95)?.key).toBe('thunderstorm');
    expect(describeWeatherCode(99)?.key).toBe('thunderstorm');
  });

  it('returns null for unknown, null, undefined and non-finite codes', () => {
    expect(describeWeatherCode(4)).toBeNull();
    expect(describeWeatherCode(49)).toBeNull();
    expect(describeWeatherCode(60)).toBeNull();
    expect(describeWeatherCode(100)).toBeNull();
    expect(describeWeatherCode(null)).toBeNull();
    expect(describeWeatherCode(undefined)).toBeNull();
    expect(describeWeatherCode(Number.NaN)).toBeNull();
  });

  it('carries English and Hindi labels', () => {
    expect(describeWeatherCode(0)?.en).toBe('Clear sky');
    expect(describeWeatherCode(0)?.hi).toBe('साफ़ आसमान');
    expect(describeWeatherCode(95)?.hi).toBe('गरज के साथ तूफ़ान');
  });
});

describe('compass direction helpers', () => {
  it('maps degrees to eight compass points with boundary rounding', () => {
    expect(compassDirection(0)).toBe('N');
    expect(compassDirection(359)).toBe('N');
    expect(compassDirection(360)).toBe('N');
    expect(compassDirection(22)).toBe('N');
    expect(compassDirection(23)).toBe('NE');
    expect(compassDirection(90)).toBe('E');
    expect(compassDirection(180)).toBe('S');
    expect(compassDirection(270)).toBe('W');
    expect(compassDirection(315)).toBe('NW');
    expect(compassDirection(-90)).toBe('W');
    expect(compassDirection(450)).toBe('E');
  });

  it('returns null for missing or non-finite input', () => {
    expect(compassDirection(null)).toBeNull();
    expect(compassDirection(undefined)).toBeNull();
    expect(compassDirection(Number.POSITIVE_INFINITY)).toBeNull();
    expect(compassDirection(Number.NaN)).toBeNull();
  });

  it('translates compass points to Hindi and passes through unknown values', () => {
    expect(compassDirectionHi('N')).toBe('उत्तर');
    expect(compassDirectionHi('SW')).toBe('दक्षिण-पश्चिम');
    expect(compassDirectionHi(null)).toBeNull();
    expect(compassDirectionHi('NNW')).toBe('NNW');
  });
});

describe('ISS position client', () => {
  it('uses the verified wheretheiss.at endpoint', () => {
    expect(ISS_ENDPOINT).toBe('https://api.wheretheiss.at/v1/satellites/25544');
  });

  it('parses valid coordinates, altitude, velocity and timestamp', () => {
    const parsed = parseIssPosition(
      {
        latitude: -12.5,
        longitude: 170.25,
        altitude: 420.8,
        velocity: 27580.6,
        visibility: 'eclipsed',
        timestamp: 1797681600.4,
      },
      '2026-12-19T10:00:00.000Z',
    );
    expect(parsed).toEqual({
      latitude: -12.5,
      longitude: 170.25,
      altitudeKm: 420.8,
      velocityKmh: 27580.6,
      visibility: 'eclipsed',
      timestampMs: 1797681600400,
      fetchedAt: '2026-12-19T10:00:00.000Z',
    });
  });

  it('keeps missing altitude, velocity and timestamp as null', () => {
    const parsed = parseIssPosition({ latitude: 0, longitude: 0 });
    expect(parsed.latitude).toBe(0);
    expect(parsed.longitude).toBe(0);
    expect(parsed.altitudeKm).toBeNull();
    expect(parsed.velocityKmh).toBeNull();
    expect(parsed.timestampMs).toBeNull();
    expect(parsed.visibility).toBeNull();
  });

  it('rejects malformed payloads and out-of-range coordinates', () => {
    expect(() => parseIssPosition(null)).toThrow(IssError);
    expect(() => parseIssPosition('iss')).toThrow(IssError);
    expect(() => parseIssPosition({ latitude: 10 })).toThrow(/valid coordinates/i);
    expect(() => parseIssPosition({ latitude: 91, longitude: 0 })).toThrow(/valid coordinates/i);
    expect(() => parseIssPosition({ latitude: -90.1, longitude: 0 })).toThrow(/valid coordinates/i);
    expect(() => parseIssPosition({ latitude: 0, longitude: 180.5 })).toThrow(/valid coordinates/i);
    expect(() => parseIssPosition({ latitude: 0, longitude: Number.NaN })).toThrow(/valid coordinates/i);
    expect(() => parseIssPosition({ latitude: '10', longitude: '20' })).toThrow(/valid coordinates/i);
  });

  it('formats north/south and east/west coordinates', () => {
    expect(formatCoordinates(22.8046, 86.2029)).toBe('22.80°N, 86.20°E');
    expect(formatCoordinates(-33.8688, -151.2093, 1)).toBe('33.9°S, 151.2°W');
    expect(formatCoordinates(0, 0, 0)).toBe('0°N, 0°E');
  });
});

describe('asset URL resolution', () => {
  it('resolves bundled visual assets under assets/ and known constants', () => {
    expect(assetUrl('earth/earth-blue-marble.jpg')).toMatch(/assets\/earth\/earth-blue-marble\.jpg$/);
    expect(assetUrl('/space/carina-nebula.jpg')).toMatch(/assets\/space\/carina-nebula\.jpg$/);
    expect(EARTH_TEXTURE_URL).toBe(assetUrl('earth/earth-blue-marble.jpg'));
    expect(CARINA_NEBULA_URL).toBe(assetUrl('space/carina-nebula.jpg'));
    expect(assetUrl('earth/earth-blue-marble.jpg')).not.toMatch(/[^:]\/\//);
  });
});
