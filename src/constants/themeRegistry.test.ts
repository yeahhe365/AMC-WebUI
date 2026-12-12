import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AVAILABLE_THEMES } from './themeRegistry';

const hexToRgb = (hex: string): [number, number, number] => {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

// Graphite framing surfaces stay near-gray (small RGB channel spread), not blue-gray.
const expectNearNeutralGray = (hex: string, maxSpread = 4) => {
  const [red, green, blue] = hexToRgb(hex);
  expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThanOrEqual(maxSpread);
};

describe('themeRegistry', () => {
  it('registers all available themes including sepia', () => {
    expect(AVAILABLE_THEMES.map((theme) => theme.id)).toEqual(['onyx', 'graphite', 'pearl', 'sepia']);

    const graphite = AVAILABLE_THEMES.find((theme) => theme.id === 'graphite');
    expect(graphite?.name).toBe('Graphite (Gray)');
    expect(graphite?.colors.bgPrimary).toBe('#2b2b2e');
    expect(graphite?.colors.bgSecondary).toBe('#1f1f22');
    expect(graphite?.colors.textPrimary).toBe('#f2f2f4');

    const sepia = AVAILABLE_THEMES.find((theme) => theme.id === 'sepia');
    expect(sepia).toBeDefined();
    expect(sepia?.name).toBe('Sepia (Warm)');
    expect(sepia?.isDark).toBe(false);
    expect(sepia?.colors.bgPrimary).toBe('#fbf5ea');
    expect(sepia?.colors.textPrimary).toBe('#2c251f');
    expect(sepia?.colors.textSecondary).toBe('#685a4e');
  });

  it('provides a strong warning surface for solid warning buttons in every theme', () => {
    for (const theme of AVAILABLE_THEMES) {
      expect(theme.colors.bgWarningStrong, theme.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(theme.colors.bgWarningStrongHover, theme.id).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('keeps graphite core surfaces near-neutral gray instead of blue gray', () => {
    const graphite = AVAILABLE_THEMES.find((theme) => theme.id === 'graphite');

    expect(graphite).toBeDefined();

    // Core framing surfaces only (borders/text may carry a slightly cooler tint).
    [
      graphite!.colors.bgPrimary,
      graphite!.colors.bgSecondary,
      graphite!.colors.bgTertiary,
      graphite!.colors.bgInput,
      graphite!.colors.bgUserMessage,
    ].forEach((hex) => expectNearNeutralGray(hex));
  });

  it('restores pearl text hierarchy and theme-aware selection tokens', () => {
    const pearl = AVAILABLE_THEMES.find((theme) => theme.id === 'pearl');
    const onyx = AVAILABLE_THEMES.find((theme) => theme.id === 'onyx');

    expect(pearl).toBeDefined();
    expect(onyx).toBeDefined();
    expect(pearl!.colors.textPrimary).not.toBe(pearl!.colors.textSecondary);
    expect(pearl!.colors.textSecondary).not.toBe(pearl!.colors.textTertiary);
    expect(pearl!.colors.textPrimary).toBe('#1a1a1f');
    expect(pearl!.colors.textSecondary).toBe('#4a4a55');
    expect(pearl!.colors.textTertiary).toBe('#6b6b75');
    expect(pearl!.colors.borderPrimary).toBe('#dcdce2');
    expect(pearl!.colors.borderSecondary).toBe('#c4c4ce');
    expect(pearl!.colors.selectionBg).toBeTruthy();
    expect(onyx!.colors.selectionBg).toBe('rgba(59, 107, 237, 0.35)');
  });

  it('keeps the artifact muted surface a visible step away from the page canvas', () => {
    // `surface-muted` backs table headers, inline-code chips, progress tracks, and
    // neutral cards inside Live Artifacts. It used to reuse `bgInput`, which is
    // pure white in the light themes: every one of those fills rendered invisible
    // against a #fefefe / #fbf5ea message background.
    for (const theme of AVAILABLE_THEMES) {
      const surface = hexToRgb(theme.colors.bgSurfaceMuted);
      const canvas = hexToRgb(theme.colors.bgPrimary);
      const channelSteps = surface.map((channel, index) => Math.abs(channel - canvas[index]));

      expect(Math.min(...channelSteps), theme.id).toBeGreaterThanOrEqual(6);
    }
  });

  it('authors every semantic surface as a translucent tint', () => {
    // An opaque surface (#fef2f2 in the light themes) cannot be raised to
    // SEMANTIC_SURFACE_MIN_ALPHA, so the CSS tag, the composited Graphviz node
    // fill, and the PNG export each rendered it at a different strength — and the
    // cool pink clashed with the warm sepia canvas.
    for (const theme of AVAILABLE_THEMES) {
      for (const key of ['bgInfo', 'bgSuccess', 'bgWarning', 'bgErrorMessage'] as const) {
        const value = theme.colors[key];
        const match = /^rgba\(([^)]+)\)$/.exec(value);

        expect(match, `${theme.id}.${key} should be a translucent tint, got ${value}`).not.toBeNull();

        const alpha = Number(match![1].split(',')[3]?.trim());
        expect(alpha, `${theme.id}.${key}`).toBeGreaterThan(0);
        expect(alpha, `${theme.id}.${key}`).toBeLessThan(1);
      }
    }
  });

  it('fixes the light-theme surfaces that used to collapse into the page', () => {
    const pearl = AVAILABLE_THEMES.find((theme) => theme.id === 'pearl');
    const sepia = AVAILABLE_THEMES.find((theme) => theme.id === 'sepia');

    // Warm sepia gets a warm muted surface and a warm danger tint, not white.
    expect(pearl?.colors.bgSurfaceMuted).toBe('#f4f5f7');
    expect(sepia?.colors.bgSurfaceMuted).toBe('#f4ece0');
    expect(pearl?.colors.bgErrorMessage).toBe('rgba(220, 38, 38, 0.1)');
    expect(sepia?.colors.bgErrorMessage).toBe('rgba(185, 28, 28, 0.12)');
  });

  it('keeps onyx muted text readable on dark framing surfaces', () => {
    const onyx = AVAILABLE_THEMES.find((theme) => theme.id === 'onyx');
    expect(onyx).toBeDefined();
    expect(onyx!.colors.textSecondary).toBe('#a8a8b3');
    expect(onyx!.colors.textTertiary).toBe('#9a9aa3');
    expect(onyx!.colors.textTertiary).not.toBe(onyx!.colors.textSecondary);
    // Accent deepened so white text on the primary button clears 4.5:1.
    expect(onyx!.colors.bgAccent).toBe('#3b6bed');
    expect(onyx!.colors.borderFocus).toBe('#3b6bed');
  });

  it('keeps every tertiary tier at least 4.5:1 on its primary surface and below secondary', () => {
    const luminance = (hex: string): number => {
      const channels = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255);
      const linearized = channels.map((channel) =>
        channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4),
      );
      return 0.2126 * linearized[0] + 0.7152 * linearized[1] + 0.0722 * linearized[2];
    };
    const contrastRatio = (foreground: string, background: string): number => {
      const first = luminance(foreground);
      const second = luminance(background);
      return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    };

    for (const theme of AVAILABLE_THEMES) {
      expect(contrastRatio(theme.colors.textTertiary, theme.colors.bgPrimary), theme.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.textTertiary, theme.colors.bgSecondary), theme.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.textAccent, theme.colors.bgAccent), theme.id).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(theme.colors.textSecondary, theme.colors.bgPrimary), theme.id).toBeGreaterThan(
        contrastRatio(theme.colors.textTertiary, theme.colors.bgPrimary),
      );
      expect(theme.colors.iconThought, theme.id).toBe(theme.colors.textTertiary);
    }
  });

  it('keeps every var(--theme-*) reference inside the generated variable set', () => {
    // Mirror the kebab rule in src/utils/theme/themeDom.ts
    // (generateThemeCssVariables) so this gate tracks the runtime CSS output.
    const toThemeVarName = (key: string) => `--theme-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
    const defined = new Set(Object.keys(AVAILABLE_THEMES[0].colors).map(toThemeVarName));
    // --theme-media-bg is defined in src/styles/main.css (media chrome surface),
    // and --theme-accent-rgb is used only with a numeric fallback in
    // ChatInputArea.tsx for the live-artifacts shadow. Both are intentional
    // fallbacks outside ThemeColors, so they are allowlisted here.
    const allowlist = new Set(['--theme-accent-rgb', '--theme-media-bg']);
    const srcRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const sourceFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
          sourceFiles.push(full);
        }
      }
    };
    walk(srcRoot);
    const referenced = new Set<string>();
    for (const file of sourceFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const match of content.matchAll(/var\((--theme-[a-z0-9-]+)/g)) {
        referenced.add(match[1]);
      }
    }
    const undefinedReferences = [...referenced].filter((name) => !defined.has(name) && !allowlist.has(name)).sort();
    expect(undefinedReferences).toEqual([]);
  });
});
