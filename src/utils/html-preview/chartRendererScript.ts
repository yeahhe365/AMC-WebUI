/**
 * Parent-side chart hydration for static snapshots and exports.
 *
 * The sandboxed preview renders charts via ECHARTS_RENDERER_SCRIPT (see
 * echartsRendererScript.ts); this module renders the same
 * `data-amc-chart` / `data-amc-echarts` nodes on the parent side using the
 * Apache ECharts SVG renderer so PNG snapshots and offline exports contain
 * crisp, self-contained vector graphics.
 */
import { buildEchartsThemeFromCssVars, normalizeEchartsOption } from './echartsRendererScript';

interface HydrateChartsIntoDocumentOptions {
  /**
   * Pre-built Live Artifacts theme style (see buildPreviewThemeStyle with
   * `varsOnly`). Injected into the target document so chart SVG colors resolve
   * on the parent page, which does not define `--amc-live-artifact-*` on its own.
   */
  themeStyle?: string;
}

/**
 * Renders every `data-amc-chart` node in `doc` as static SVG.
 *
 * Uses Apache ECharts SSR SVG renderer to produce crisp, publication-ready vector
 * graphics for PNG snapshots and offline export previews.
 *
 * Async by design: ECharts is imported lazily below so the ~1.1 MB library stays
 * off the application's startup graph and is only fetched when a document actually
 * contains charts. Both call sites are already async.
 */
export const hydrateChartsIntoDocument = async (
  doc: Document,
  options: HydrateChartsIntoDocumentOptions = {},
): Promise<void> => {
  if (options.themeStyle) {
    const normalized = options.themeStyle.replace(/<\/?style[^>]*>/g, '');
    if (doc.head && !doc.head.querySelector('[data-amc-live-artifact-theme]')) {
      const styleElement = doc.createElement('style');
      styleElement.setAttribute('data-amc-live-artifact-theme', 'true');
      styleElement.textContent = normalized;
      doc.head.appendChild(styleElement);
    }
  }

  const cssVars: Record<string, string> = {};
  if (options.themeStyle) {
    const matches = options.themeStyle.matchAll(/(--amc-live-artifact-[a-z-]+)\s*:\s*([^;]+)/g);
    for (const match of matches) {
      cssVars[match[1]] = match[2].trim();
    }
  }
  const theme = buildEchartsThemeFromCssVars(cssVars);

  const nodes = doc.querySelectorAll('[data-amc-chart], [data-amc-echarts]');
  if (nodes.length === 0) {
    // Nothing to hydrate: skip the lazy ECharts fetch entirely.
    return;
  }

  const echarts = await import('echarts');

  nodes.forEach((node) => {
    const attr = node.getAttribute('data-amc-chart') || node.getAttribute('data-amc-echarts') || '';
    let raw: unknown;
    try {
      raw = JSON.parse(attr);
    } catch {
      node.setAttribute('data-amc-chart-error', '1');
      return;
    }

    const option = normalizeEchartsOption(raw);
    if (!option) {
      node.setAttribute('data-amc-chart-error', '1');
      return;
    }

    const htmlElement = node as HTMLElement;
    const widthMatch = htmlElement.style?.width?.match(/^(\d+(?:\.\d+)?)px$/);
    const heightMatch = htmlElement.style?.height?.match(/^(\d+(?:\.\d+)?)px$/);
    const width = widthMatch ? parseFloat(widthMatch[1]) : 700;
    const height = heightMatch ? parseFloat(heightMatch[1]) : 280;

    try {
      const chart = echarts.init(null, theme, {
        renderer: 'svg',
        ssr: true,
        width,
        height,
      });
      chart.setOption(option);
      const svgString = chart.renderToSVGString();
      chart.dispose();

      node.innerHTML = svgString;
      node.setAttribute('data-amc-chart-rendered', '1');
      node.removeAttribute('data-amc-chart-error');
      node.removeAttribute('data-amc-chart-pending');

      const svg = node.querySelector('svg');
      if (svg) {
        svg.style.width = '100%';
        svg.style.height = `${height}px`;
      }
    } catch {
      node.setAttribute('data-amc-chart-error', '1');
    }
  });
};
