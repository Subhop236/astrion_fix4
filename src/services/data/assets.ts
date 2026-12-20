/**
 * Resolve bundled visual assets against Vite's BASE_URL.
 * Assets live in `public/assets/` and their provenance is recorded in
 * `public/assets/ATTRIBUTION.json`.
 */
export function assetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/?$/, '/')}assets/${file.replace(/^\/+/, '')}`;
}

export const EARTH_TEXTURE_URL = assetUrl('earth/earth-blue-marble.jpg');
export const CARINA_NEBULA_URL = assetUrl('space/carina-nebula.jpg');
