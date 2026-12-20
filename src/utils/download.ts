/** Browser download helpers (CSV, JSON, chart images). */

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8'): void {
  // Add a UTF-8 BOM so spreadsheet applications read Devanagari and symbols correctly.
  const bom = mime.startsWith('text/csv') ? '\uFEFF' : '';
  downloadBlob(filename, new Blob([bom + text], { type: mime }));
}

/**
 * Export the first <svg> chart inside `container` to a PNG image (2× scale).
 * Recharts renders chart marks as SVG attributes, so the serialized SVG is
 * largely self-contained; a small style block restores fonts for export.
 */
export async function exportChartPng(container: HTMLElement, filename: string, title?: string): Promise<boolean> {
  const svg = container.querySelector('svg');
  if (!svg) return false;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(320, Math.round(rect.width || Number(svg.getAttribute('width')) || 720));
  const height = Math.max(200, Math.round(rect.height || Number(svg.getAttribute('height')) || 360));

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  style.textContent = `
    text { font-family: 'IBM Plex Mono', ui-monospace, Menlo, monospace; font-size: 11px; fill: #52616D; }
    .recharts-legend-item-text { font-size: 12px; fill: #52616D !important; }
    .recharts-tooltip-wrapper { display: none; }
  `;
  clone.insertBefore(style, clone.firstChild);

  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', '0');
  bg.setAttribute('y', '0');
  bg.setAttribute('width', String(width));
  bg.setAttribute('height', String(height));
  bg.setAttribute('fill', '#EEF2F6');
  clone.insertBefore(bg, clone.firstChild);

  // Remove any focus outlines / accessibility wrappers that might interfere.
  clone.querySelectorAll('[tabindex]').forEach((el) => el.removeAttribute('tabindex'));

  const svgText = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not render chart image'));
      img.src = url;
    });

    const scale = 2;
    const headerSpace = title ? 46 : 0;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = (height + headerSpace) * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#EEF2F6';
    ctx.fillRect(0, 0, width, height + headerSpace);
    if (title) {
      ctx.fillStyle = '#182630';
      ctx.font = '600 16px Inter, system-ui, sans-serif';
      ctx.fillText(title, 16, 28);
    }
    ctx.drawImage(image, 0, headerSpace, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) return false;
    downloadBlob(filename, pngBlob);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}
