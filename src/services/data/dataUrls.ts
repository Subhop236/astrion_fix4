/** Resolve a bundled data asset against Vite's BASE_URL (relative './' works on GitHub Pages). */
export function dataUrl(file: string): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base.replace(/\/?$/, '/')}data/${file}`;
}
