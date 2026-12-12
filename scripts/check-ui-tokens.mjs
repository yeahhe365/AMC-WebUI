#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(projectRoot, 'src');

// Defined theme variables are mirrored from ThemeColors via the kebab rule in
// src/utils/theme/themeDom.ts (generateThemeCssVariables). Parse the interface
// so this gate stays in sync without importing TypeScript.
const themeTypesPath = path.join(srcRoot, 'types', 'theme.ts');
const themeTypesSource = fs.readFileSync(themeTypesPath, 'utf8');
const themeColorsMatch = /export interface ThemeColors \{([\s\S]*?)\n\}/.exec(themeTypesSource);
if (!themeColorsMatch) {
  console.error('[check-ui-tokens] Could not find ThemeColors in src/types/theme.ts');
  process.exit(1);
}
const themeColorKeys = [...themeColorsMatch[1].matchAll(/^\s+(\w+):\s+string;/gm)].map((m) => m[1]);
const definedThemeVars = new Set(
  themeColorKeys.map((key) => `--theme-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`),
);

// --theme-accent-rgb is used only with a numeric fallback in ChatInputArea.tsx
// for the live-artifacts shadow. --theme-media-bg is defined in
// src/styles/main.css for media chrome surfaces. Both are intentional
// fallbacks outside ThemeColors.
const THEME_VAR_ALLOWLIST = new Set(['--theme-accent-rgb', '--theme-media-bg']);

// Literal cubic-bezier() in component code should use the shared ease tokens
// from main.css (--ease-out-expo, --ease-spring, ...). Files listed here are
// known pending convergence and are reported without failing the gate.
const CUBIC_BEZIER_ALLOWLIST = new Map();

// CSS files that legitimately define the ease tokens or keyframe curves
// (main.css, animations.css, TurnNavigator.module.css) are out of scope for
// check (b), which only scans .tsx files.

const collectSourceFiles = (dir) => {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files.sort();
};

const toRelative = (full) => path.relative(projectRoot, full).split(path.sep).join('/');
const lineOf = (content, index) => content.slice(0, index).split('\n').length;

const sourceFiles = collectSourceFiles(srcRoot);
let hasError = false;

// (a) Every var(--theme-*) reference must resolve to a generated variable.
const referencedThemeVars = new Map();
for (const file of sourceFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(/var\((--theme-[a-z0-9-]+)/g)) {
    const name = match[1];
    if (!referencedThemeVars.has(name)) referencedThemeVars.set(name, []);
    referencedThemeVars.get(name).push(`${toRelative(file)}:${lineOf(content, match.index)}`);
  }
}
const undefinedThemeVars = [...referencedThemeVars.keys()]
  .filter((name) => !definedThemeVars.has(name) && !THEME_VAR_ALLOWLIST.has(name))
  .sort();
if (undefinedThemeVars.length > 0) {
  hasError = true;
  console.error('[check-ui-tokens] Undefined theme variables referenced:');
  for (const name of undefinedThemeVars) {
    console.error(`  ${name} (${referencedThemeVars.get(name).join(', ')})`);
  }
} else {
  console.log('[check-ui-tokens] OK: all var(--theme-*) references are defined or allowlisted.');
}

// (b) Literal cubic-bezier() in TSX inline styles / ease-[...] utilities.
const cubicHits = [];
for (const file of sourceFiles) {
  if (!file.endsWith('.tsx')) continue;
  const rel = toRelative(file);
  const content = fs.readFileSync(file, 'utf8');
  for (const match of content.matchAll(/cubic-bezier\(/g)) {
    cubicHits.push({ rel, line: lineOf(content, match.index) });
  }
}
const unexpectedCubicHits = cubicHits.filter((hit) => !CUBIC_BEZIER_ALLOWLIST.has(hit.rel));
const allowlistedCubicHits = cubicHits.filter((hit) => CUBIC_BEZIER_ALLOWLIST.has(hit.rel));
if (unexpectedCubicHits.length > 0) {
  hasError = true;
  console.error('[check-ui-tokens] Literal cubic-bezier() found in TSX (use shared ease tokens):');
  for (const hit of unexpectedCubicHits) {
    console.error(`  ${hit.rel}:${hit.line}`);
  }
}
if (allowlistedCubicHits.length > 0) {
  console.warn('[check-ui-tokens] Allowlisted cubic-bezier() literals pending convergence:');
  for (const hit of allowlistedCubicHits) {
    console.warn(`  ${hit.rel}:${hit.line} (${CUBIC_BEZIER_ALLOWLIST.get(hit.rel)})`);
  }
}
if (unexpectedCubicHits.length === 0 && allowlistedCubicHits.length === 0) {
  console.log('[check-ui-tokens] OK: no literal cubic-bezier() in TSX.');
}

// (c) Arbitrary text-[Npx] values must use the @theme font-size scale tokens
// in src/styles/main.css (--text-nano / --text-micro / --text-caption /
// --text-body-sm / --text-title-sm / --text-mini); any remaining px literal
// fails the gate. em-based values (OpenUI forms, e.g. text-[0.875em]) are
// relative to container font-size and intentionally out of scope.
// bg-[#hex] literals are allowlisted per-file below with reasons; unlisted
// files fail the gate.
const textPxPattern = /text-\[\d+(?:\.\d+)?px\]/g;
const bgHexPattern = /bg-\[#([0-9a-fA-F]{3,8})\]/g;
const TEXT_PX_ALLOWLIST = new Map();
const BG_HEX_ALLOWLIST = new Map([
  [
    'src/components/library/thumbnails/SpreadsheetThumbnail.tsx',
    '表格缩略图为刻意的深绿模拟画布（模拟 Excel 单元格渲染），非界面表面色',
  ],
  [
    'src/components/library/thumbnails/TextSnippetThumbnail.tsx',
    '文本缩略图为刻意的深色代码画布（Catppuccin 风格），非界面表面色',
  ],
]);
let textPxCount = 0;
let bgHexCount = 0;
let textPxAllowlisted = 0;
let bgHexAllowlisted = 0;
const textPxFiles = new Set();
const bgHexFiles = new Set();
for (const file of sourceFiles) {
  const rel = toRelative(file);
  if (rel.includes('.test.')) continue;
  const content = fs.readFileSync(file, 'utf8');
  const textHits = content.match(textPxPattern)?.length ?? 0;
  const bgHits = content.match(bgHexPattern)?.length ?? 0;
  if (textHits > 0) textPxFiles.add(rel);
  if (bgHits > 0) bgHexFiles.add(rel);
  textPxCount += textHits;
  bgHexCount += bgHits;
  if (textHits > 0 && TEXT_PX_ALLOWLIST.has(rel)) textPxAllowlisted += textHits;
  if (bgHits > 0 && BG_HEX_ALLOWLIST.has(rel)) bgHexAllowlisted += bgHits;
}
const unexpectedTextPx = textPxCount - textPxAllowlisted;
const unexpectedBgHex = bgHexCount - bgHexAllowlisted;
if (unexpectedTextPx > 0) {
  hasError = true;
  console.error(`[check-ui-tokens] Arbitrary text-[Npx] must use @theme font-size tokens (x${unexpectedTextPx}):`);
  for (const rel of [...textPxFiles].filter((rel) => !TEXT_PX_ALLOWLIST.has(rel)).sort()) {
    console.error(`  ${rel}`);
  }
}
if (unexpectedBgHex > 0) {
  hasError = true;
  console.error(`[check-ui-tokens] Arbitrary bg-[#hex] outside allowlist (x${unexpectedBgHex}):`);
  for (const rel of [...bgHexFiles].filter((rel) => !BG_HEX_ALLOWLIST.has(rel)).sort()) {
    console.error(`  ${rel}`);
  }
}
if (unexpectedTextPx === 0 && unexpectedBgHex === 0) {
  console.log(
    `[check-ui-tokens] OK: text-[Npx] fully tokenized (allowlisted x${textPxAllowlisted}); ` +
      `bg-[#hex] within allowlist (allowlisted x${bgHexAllowlisted} in ${bgHexFiles.size} files).`,
  );
  for (const [rel, reason] of BG_HEX_ALLOWLIST) {
    if (bgHexFiles.has(rel)) console.log(`  bg-hex allowlisted ${rel} (${reason})`);
  }
}

process.exit(hasError ? 1 : 0);
