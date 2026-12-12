import { afterEach, describe, expect, it } from 'vitest';
import { AVAILABLE_THEMES } from '@/constants/themeRegistry';
import type { AppSettings } from '@/types';
import { buildHtmlPreviewSrcDoc } from '@/utils/html-preview/previewDocument';
import { applyThemeToDocument } from './themeDom';

const baseSettings: AppSettings = {
  baseFontSize: 16,
} as AppSettings;

describe('applyThemeToDocument', () => {
  afterEach(() => {
    document.head.querySelectorAll('style').forEach((style) => style.remove());
    document.head.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove());
    document.documentElement.style.removeProperty('color-scheme');
    document.body.classList.remove('antialiased');
    AVAILABLE_THEMES.forEach((theme) => document.body.classList.remove(`theme-${theme.id}`));
    document.body.classList.remove('dark');
    document.body.style.removeProperty('font-size');
    document.documentElement.style.removeProperty('--app-font-reading');
  });

  const getTheme = (themeId: string) => {
    const theme = AVAILABLE_THEMES.find((option) => option.id === themeId);
    if (!theme) throw new Error(`Unknown theme ${themeId}`);
    return theme;
  };

  it('writes the theme CSS variables into the existing theme-variables tag', () => {
    const tag = document.createElement('style');
    tag.id = 'theme-variables';
    document.head.appendChild(tag);

    applyThemeToDocument(document, getTheme('onyx'), baseSettings);

    expect(tag.textContent).toContain('--theme-bg-primary: #0c0c0e');
  });

  it('injects Live Artifact theme tokens on the main page so inline raw-HTML artifacts resolve colors', () => {
    const tag = document.createElement('style');
    tag.id = 'live-artifact-theme-variables';
    document.head.appendChild(tag);

    applyThemeToDocument(document, getTheme('onyx'), baseSettings);

    expect(tag.textContent).toContain(':root{');
    expect(tag.textContent).toContain('--amc-live-artifact-text:#f5f5f7');
    expect(tag.textContent).toContain('--amc-live-artifact-surface:#1c1c20');
    expect(tag.textContent).toContain('--amc-live-artifact-border:#2c2c34');
    expect(tag.textContent).toContain('--amc-live-artifact-accent:#6ba3fc');
    // Soft tint, not a solid fill — matches the iframe's buildPreviewThemeStyle.
    expect(tag.textContent).toContain('--amc-live-artifact-accent-surface:rgba(30, 58, 138, 0.25)');
  });

  it('maps the pearl (light) theme to light Live Artifact tokens', () => {
    const tag = document.createElement('style');
    tag.id = 'live-artifact-theme-variables';
    document.head.appendChild(tag);

    applyThemeToDocument(document, getTheme('pearl'), baseSettings);

    expect(tag.textContent).toContain('--amc-live-artifact-text:');
    expect(tag.textContent).toContain('--amc-live-artifact-accent:#2563eb');
  });

  it('sets the body theme classes and base font size', () => {
    applyThemeToDocument(document, getTheme('pearl'), { ...baseSettings, baseFontSize: 18 });

    expect(document.body.classList.contains('theme-pearl')).toBe(true);
    expect(document.body.style.fontSize).toBe('18px');
  });

  it('toggles the dark class with the theme so dark: variants follow the in-app theme', () => {
    applyThemeToDocument(document, getTheme('onyx'), baseSettings);
    expect(document.body.classList.contains('dark')).toBe(true);

    applyThemeToDocument(document, getTheme('graphite'), baseSettings);
    expect(document.body.classList.contains('dark')).toBe(true);

    applyThemeToDocument(document, getTheme('pearl'), baseSettings);
    expect(document.body.classList.contains('dark')).toBe(false);
  });

  it('emits the same Live Artifact tokens as the sandboxed preview document', () => {
    // These two channels drift silently: an artifact rendered inline (this path)
    // and the same artifact rendered in the iframe (buildPreviewThemeStyle) would
    // show different colors. themeDom once skipped the semantic-surface alpha
    // floor, so every tag tint disagreed between the two.
    for (const theme of AVAILABLE_THEMES) {
      const tag = document.createElement('style');
      tag.id = 'live-artifact-theme-variables';
      document.head.appendChild(tag);

      applyThemeToDocument(document, theme, baseSettings);

      const inlineTokens = tag.textContent ?? '';
      const iframeSrcDoc = buildHtmlPreviewSrcDoc('<section>x</section>', { themeId: theme.id });
      const iframeTokens = [...iframeSrcDoc.matchAll(/--amc-live-artifact-[a-z-]+:[^;}]+/g)].map((match) => match[0]);

      expect(iframeTokens.length, theme.id).toBeGreaterThan(0);
      for (const token of iframeTokens) {
        expect(inlineTokens, `${theme.id} ${token}`).toContain(token);
      }

      tag.remove();
    }
  });

  it('sets color-scheme and theme-color meta from the active theme', () => {
    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', '#1f2937');
    document.head.appendChild(meta);

    try {
      applyThemeToDocument(document, getTheme('onyx'), baseSettings);
      expect(document.documentElement.style.colorScheme).toBe('dark');
      expect(meta.getAttribute('content')).toBe('#0c0c0e');

      applyThemeToDocument(document, getTheme('pearl'), baseSettings);
      expect(document.documentElement.style.colorScheme).toBe('light');
      expect(meta.getAttribute('content')).toBe('#fefefe');

      // Sepia chrome tracks the warm secondary parchment surface.
      applyThemeToDocument(document, getTheme('sepia'), baseSettings);
      expect(document.documentElement.style.colorScheme).toBe('light');
      expect(meta.getAttribute('content')).toBe('#f3ebe0');
    } finally {
      meta.remove();
    }
  });

  it('creates the theme-color meta when it is missing', () => {
    document.head.querySelectorAll('meta[name="theme-color"]').forEach((node) => node.remove());

    applyThemeToDocument(document, getTheme('graphite'), baseSettings);

    expect(document.head.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#2b2b2e');
  });

  it('sets the reading font CSS variable to serif when configured', () => {
    applyThemeToDocument(document, getTheme('pearl'), { ...baseSettings, readingFontFamily: 'serif' });

    expect(document.documentElement.style.getPropertyValue('--app-font-reading')).toBe('var(--app-font-serif)');
  });

  it('sets the reading font CSS variable to sans by default', () => {
    applyThemeToDocument(document, getTheme('pearl'), { ...baseSettings, readingFontFamily: 'sans' });

    expect(document.documentElement.style.getPropertyValue('--app-font-reading')).toBe('var(--app-font-sans)');
  });
});
