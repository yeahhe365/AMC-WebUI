import { type Theme, type ThemeColors } from '@/types/theme';

/**
 * Design rationale:
 * - `bgAccent` is reserved for interactive states (selected, focused, primary buttons).
 * - `bgUserMessage` uses a neutral tint, NOT the accent color, to avoid visual confusion
 *   between "selected" UI elements and user message bubbles.
 * - All three themes share the same semantic mapping: accent = blue family, user message = neutral tint.
 * - `textLink` is always distinguishable from body text in every theme.
 *
 * v2: Refined palettes with warmer darks, cooler lights, and better contrast ratios.
 */

const ONYX_THEME_COLORS: ThemeColors = {
  // Backgrounds — deep neutral with subtle warm undertone
  bgPrimary: '#0c0c0e', // Main content area — slightly warmer than pure black
  bgSecondary: '#08080a', // Sidebar / header — darker for depth framing
  bgTertiary: '#1c1c20', // Hover / raised surfaces — lifted for visibility
  bgAccent: '#3b6bed', // Blue 600 — white text on this fill clears 4.5:1
  bgAccentHover: '#3358e0', // Blue 700 — hover step, keeps white text comfortably above 4.5:1
  bgDanger: '#7f1d1d',
  bgDangerHover: '#991b1b',
  bgInput: '#141418', // Input fields — subtle lift from bgPrimary
  bgSurfaceMuted: '#141418', // Muted artifact surface — raised above bgPrimary (#0c0c0e)
  bgCodeBlock: '#141418',
  bgCodeBlockHeader: '#1e1e24',
  bgUserMessage: '#202028', // Neutral raised tint with slight warmth
  bgModelMessage: 'transparent',
  bgErrorMessage: 'rgba(127, 29, 29, 0.25)',
  bgSuccess: 'rgba(6, 78, 59, 0.25)',
  textSuccess: '#4ade80',
  bgInfo: 'rgba(30, 58, 138, 0.25)',
  textInfo: '#60a5fa',
  bgWarning: 'rgba(120, 53, 15, 0.25)',
  bgWarningStrong: '#b45309',
  bgWarningStrongHover: '#92400e',
  textWarning: '#fbbf24',

  // Text
  textPrimary: '#f5f5f7', // Near-white with slight warmth
  textSecondary: '#a8a8b3', // Zinc 400 — lifted for readability
  textTertiary: '#9a9aa3', // Muted but readable — clears 4.5:1 on bgPrimary/bgSecondary
  textAccent: '#ffffff',
  textDanger: '#fca5a5',
  textLink: '#6ba3fc', // Blue 400 — brighter for dark bg
  textCode: '#e4e4e7',
  bgUserMessageText: '#f5f5f7',
  bgModelMessageText: '#e4e4e7',
  bgErrorMessageText: '#fca5a5',

  // Borders
  borderPrimary: '#1e1e24', // Subtle separation
  borderSecondary: '#2c2c34', // Visible borders
  borderFocus: '#3b6bed', // Matches accent

  // Scrollbar
  scrollbarThumb: '#2c2c34',
  scrollbarTrack: 'transparent',

  // Selection
  selectionBg: 'rgba(59, 107, 237, 0.35)',
  selectionText: '#f5f5f7',

  // Icons
  iconUser: '#a8a8b3',
  iconModel: '#6ba3fc',
  iconError: '#ef4444',
  iconThought: '#9a9aa3',
  iconSettings: '#a8a8b3',
  iconClearChat: '#f5f5f7',
  iconSend: '#ffffff',
  iconAttach: '#a8a8b3',
  iconStop: '#ffffff',
  iconEdit: '#a8a8b3',
  iconHistory: '#a8a8b3',
};

const PEARL_THEME_COLORS: ThemeColors = {
  // Backgrounds — clean whites with cool undertone
  bgPrimary: '#fefefe', // Near-pure white
  bgSecondary: '#f6f7f9', // Cool light gray for sidebar
  bgTertiary: '#edeef2', // Raised surfaces
  bgAccent: '#2563eb', // Blue 600 — brand-feel accent
  bgAccentHover: '#1d4ed8', // Blue 700
  bgDanger: '#dc2626',
  bgDangerHover: '#b91c1c',
  bgInput: '#ffffff',
  bgSurfaceMuted: '#f4f5f7', // Muted artifact surface — must contrast with bgPrimary (#fefefe)
  bgCodeBlock: '#f6f7f9',
  bgCodeBlockHeader: 'rgba(237, 238, 242, 0.9)',
  bgUserMessage: '#eef0f5', // Neutral light tint — NOT accent
  bgModelMessage: '#fefefe',
  bgErrorMessage: 'rgba(220, 38, 38, 0.1)', // Translucent so it can be floored like the other semantic surfaces
  bgSuccess: 'rgba(22, 163, 74, 0.1)',
  textSuccess: '#16a34a',
  bgInfo: 'rgba(37, 99, 235, 0.06)',
  textInfo: '#2563eb',
  bgWarning: 'rgba(212, 167, 44, 0.1)',
  bgWarningStrong: '#d97706',
  bgWarningStrongHover: '#b45309',
  textWarning: '#825f0a',

  // Text
  textPrimary: '#1a1a1f', // Near-black with slight warmth
  textSecondary: '#4a4a55', // Zinc 700
  textTertiary: '#6b6b75', // Zinc 500 darkened one step — clears 4.5:1 on light surfaces
  textAccent: '#ffffff',
  textDanger: '#dc2626',
  textLink: '#2563eb', // Blue 600 — clearly distinguishable
  textCode: '#1a1a1f',
  bgUserMessageText: '#1a1a1f',
  bgModelMessageText: '#1a1a1f',
  bgErrorMessageText: '#dc2626',

  // Borders
  borderPrimary: '#dcdce2',
  borderSecondary: '#c4c4ce',
  borderFocus: '#2563eb',

  // Scrollbar
  scrollbarThumb: '#d5d5dc',
  scrollbarTrack: '#f6f7f9',

  // Selection
  selectionBg: 'rgba(37, 99, 235, 0.15)',
  selectionText: '#1a1a1f',

  // Icons
  iconUser: '#4a4a55',
  iconModel: '#2563eb',
  iconError: '#dc2626',
  iconThought: '#6b6b75',
  iconSettings: '#4a4a55',
  iconClearChat: '#ffffff',
  iconSend: '#ffffff',
  iconAttach: '#4a4a55',
  iconStop: '#ffffff',
  iconEdit: '#4a4a55',
  iconHistory: '#4a4a55',
};

const GRAPHITE_THEME_COLORS: ThemeColors = {
  // Backgrounds — warm graphite spectrum
  bgPrimary: '#2b2b2e', // Main content
  bgSecondary: '#1f1f22', // Sidebar
  bgTertiary: '#3c3c40', // Raised surfaces
  bgAccent: '#3b6bed', // Blue 600 — consistent with Onyx; white text clears 4.5:1
  bgAccentHover: '#3358e0', // Blue 700 — hover step, kept in sync with Onyx
  bgDanger: '#7f1d1d',
  bgDangerHover: '#991b1b',
  bgInput: '#343438',
  bgSurfaceMuted: '#343438', // Muted artifact surface — raised above bgPrimary (#2b2b2e)
  bgCodeBlock: '#252528',
  bgCodeBlockHeader: '#313134',
  bgUserMessage: '#3c3c40', // Neutral raised tint
  bgModelMessage: 'transparent',
  bgErrorMessage: 'rgba(127, 29, 29, 0.28)',
  bgSuccess: 'rgba(6, 95, 70, 0.28)',
  textSuccess: '#86efac',
  bgInfo: 'rgba(37, 99, 235, 0.22)',
  textInfo: '#93c5fd',
  bgWarning: 'rgba(120, 53, 15, 0.28)',
  bgWarningStrong: '#b45309',
  bgWarningStrongHover: '#92400e',
  textWarning: '#fde68a',

  // Text
  textPrimary: '#f2f2f4',
  textSecondary: '#b8b8be',
  textTertiary: '#a8a8b0', // Lifted one step — clears 4.5:1 on bgPrimary and bgTertiary
  textAccent: '#ffffff',
  textDanger: '#fca5a5',
  textLink: '#6ba3fc',
  textCode: '#f2f2f4',
  bgUserMessageText: '#f2f2f4',
  bgModelMessageText: '#f2f2f4',
  bgErrorMessageText: '#fecaca',

  // Borders
  borderPrimary: '#3c3c40',
  borderSecondary: '#4c4c52',
  borderFocus: '#3b6bed',

  // Scrollbar
  scrollbarThumb: '#4c4c52',
  scrollbarTrack: 'transparent',

  // Selection
  selectionBg: 'rgba(59, 107, 237, 0.35)',
  selectionText: '#f2f2f4',

  // Icons
  iconUser: '#b8b8be',
  iconModel: '#6ba3fc',
  iconError: '#f87171',
  iconThought: '#a8a8b0',
  iconSettings: '#b8b8be',
  iconClearChat: '#f2f2f4',
  iconSend: '#ffffff',
  iconAttach: '#b8b8be',
  iconStop: '#ffffff',
  iconEdit: '#b8b8be',
  iconHistory: '#b8b8be',
};

const SEPIA_THEME_COLORS: ThemeColors = {
  // Backgrounds — warm parchment cream with soft amber undertones
  bgPrimary: '#fbf5ea',
  bgSecondary: '#f3ebe0',
  bgTertiary: '#e9dfd1',
  bgAccent: '#9c5b28',
  bgAccentHover: '#854c1f',
  bgDanger: '#b91c1c',
  bgDangerHover: '#991b1b',
  bgInput: '#ffffff',
  bgSurfaceMuted: '#f4ece0', // Warm muted artifact surface — cool white would clash with the parchment canvas
  bgCodeBlock: '#f4ece0',
  bgCodeBlockHeader: 'rgba(233, 223, 209, 0.9)',
  bgUserMessage: '#efe3d3',
  bgModelMessage: '#fbf5ea',
  bgErrorMessage: 'rgba(185, 28, 28, 0.12)', // Warm translucent tint — #fef2f2 was a cool pink on parchment
  bgSuccess: 'rgba(22, 101, 52, 0.1)',
  textSuccess: '#15803d',
  bgInfo: 'rgba(156, 91, 40, 0.08)',
  textInfo: '#9c5b28',
  bgWarning: 'rgba(217, 119, 6, 0.1)',
  bgWarningStrong: '#d97706',
  bgWarningStrongHover: '#b45309',
  textWarning: '#92400e',

  // Text — warm espresso spectrum for reading ease
  textPrimary: '#2c251f',
  textSecondary: '#685a4e',
  textTertiary: '#6e5d4f', // Darkened one step — clears 4.5:1 on parchment surfaces
  textAccent: '#ffffff',
  textDanger: '#b91c1c',
  textLink: '#8f4b1e',
  textCode: '#2c251f',
  bgUserMessageText: '#2c251f',
  bgModelMessageText: '#2c251f',
  bgErrorMessageText: '#b91c1c',

  // Borders — warm subtle parchment dividers
  borderPrimary: '#e6dacf',
  borderSecondary: '#d8c8b8',
  borderFocus: '#9c5b28',

  // Scrollbar
  scrollbarThumb: '#d8c8b8',
  scrollbarTrack: '#f3ebe0',

  // Selection
  selectionBg: 'rgba(156, 91, 40, 0.2)',
  selectionText: '#2c251f',

  // Icons
  iconUser: '#685a4e',
  iconModel: '#9c5b28',
  iconError: '#b91c1c',
  iconThought: '#6e5d4f',
  iconSettings: '#685a4e',
  iconClearChat: '#ffffff',
  iconSend: '#ffffff',
  iconAttach: '#685a4e',
  iconStop: '#ffffff',
  iconEdit: '#685a4e',
  iconHistory: '#685a4e',
};

export const AVAILABLE_THEMES: Theme[] = [
  { id: 'onyx', name: 'Onyx (Dark)', isDark: true, colors: ONYX_THEME_COLORS },
  { id: 'graphite', name: 'Graphite (Gray)', isDark: true, colors: GRAPHITE_THEME_COLORS },
  { id: 'pearl', name: 'Pearl (Light)', isDark: false, colors: PEARL_THEME_COLORS },
  { id: 'sepia', name: 'Sepia (Warm)', isDark: false, colors: SEPIA_THEME_COLORS },
];

export const DEFAULT_THEME_ID = 'pearl';

/**
 * Minimum alpha for a semantic surface (`bgSuccess`/`bgInfo`/…) when it has to
 * read as a *filled* shape rather than a tint behind text.
 *
 * Light themes author these tokens at alpha 0.06–0.1, which is invisible as a
 * Graphviz node fill on a transparent canvas. Live Artifacts render semantic
 * color through two channels — HTML/CSS (uses the token directly) and Graphviz
 * (`flattenGraphvizFill` composites it) — and they must agree, otherwise a
 * `success` tag and a `success` node next to each other look like two different
 * systems. Both channels floor their alpha here.
 */
export const SEMANTIC_SURFACE_MIN_ALPHA = 0.22;
