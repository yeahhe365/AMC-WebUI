const isPackagePath = (id: string, packages: string[]) => {
  return packages.some((pkg) => id.includes(`/node_modules/${pkg}/`) || id.includes(`\\node_modules\\${pkg}\\`));
};

const MARKDOWN_PACKAGES = [
  'react-markdown',
  'remark-gfm',
  'remark-breaks',
  'rehype-raw',
  'rehype-sanitize',
  'unified',
  'remark-parse',
  'remark-rehype',
  'unist-util-visit',
  'unist-util-visit-parents',
  'unist-util-is',
  'micromark',
  'mdast-util-from-markdown',
  'mdast-util-to-hast',
  'mdast-util-to-string',
  'hast-util-to-html',
  'hast-util-from-html-isomorphic',
  'hast-util-to-text',
  'property-information',
  'vfile',
];

const MATH_PACKAGES = ['remark-math', 'rehype-katex', 'katex'];
const HIGHLIGHT_PACKAGES = ['rehype-highlight', 'highlight.js', 'lowlight'];
const REACT_PACKAGES = ['react', 'react-dom', 'scheduler'];
const PDF_VIEWER_PACKAGES = ['react-pdf'];
const PDFJS_PACKAGES = ['pdfjs-dist'];
const GRAPHVIZ_PACKAGES = ['@viz-js/viz'];
const UI_PACKAGES = [
  'clsx', // Shared with react-pdf. Keep the PDF viewer off the OpenUI loading path.
  '@formkit/auto-animate',
  'react-virtuoso',
  '@radix-ui',
  '@floating-ui',
  'sonner',
  'react-textarea-autosize',
  'react-remove-scroll',
];
const DATA_PACKAGES = ['zod'];
const VITE_PRELOAD_HELPER_ID = 'vite/preload-helper';

export const HEAVY_PRELOAD_PATTERNS = [
  /^assets\/pyodide-runtime-.*\.js$/,
  /^assets\/pyodideService-.*\.js$/,
  /^assets\/pdfjs-vendor-.*\.js$/,
  /^assets\/pdf-viewer-vendor-.*\.(?:js|css)$/,
  /^assets\/markdown-vendor-.*\.js$/,
  /^assets\/math-vendor-.*\.(?:js|css)$/,
  /^assets\/highlight-vendor-.*\.js$/,
  /^assets\/genai-vendor-.*\.js$/,
  /^assets\/graphviz-vendor-.*\.js$/,
  /^assets\/html2canvas\.esm-.*\.js$/,
  // ECharts is lazily imported by the chart hydration path, so it must not be
  // pulled onto the startup graph. Keeping it out of modulepreload also lets the
  // browser discover it only after the index chunk has parsed.
  /^assets\/echarts-vendor-.*\.js$/,
  // The model-icon registry is an eager `import.meta.glob` of every brand SVG
  // (~486 kB of JS). It is deliberately isolated into its own chunk, so it must
  // be excluded here too — otherwise that isolation is defeated on every page load.
  /^assets\/model-icons-.*\.js$/,
];

const isSourcePath = (id: string, sourcePath: string) =>
  id.endsWith(sourcePath) || id.includes(sourcePath.replace(/\//g, '\\'));

export const getManualChunk = (id: string) => {
  if (id.includes(VITE_PRELOAD_HELPER_ID)) {
    return 'vite-preload-helper';
  }

  if (isSourcePath(id, '/src/constants/settingsModelOptions.ts')) {
    return 'settings-options';
  }

  if (
    isSourcePath(id, '/src/constants/defaultScenarios.ts') ||
    id.includes('/src/constants/scenarios/') ||
    id.includes('\\src\\constants\\scenarios\\')
  ) {
    return 'default-scenarios';
  }

  if (
    id.includes('/src/assets/model-icons/') ||
    id.includes('\\src\\assets\\model-icons\\') ||
    isSourcePath(id, '/src/components/shared/modelIconRegistry.ts')
  ) {
    return 'model-icons';
  }

  if (!id.includes('node_modules')) return undefined;

  // Keep language packs under the existing CodeEditor precache exclusion.
  const editorLanguage = id.match(/[/\\]node_modules[/\\]@codemirror[/\\]lang-([\w-]+)[/\\]/)?.[1];
  if (editorLanguage) return `CodeEditor-lang-${editorLanguage}`;
  if (isPackagePath(id, ['@codemirror', 'codemirror', '@lezer/common', '@lezer/lr', '@lezer/highlight'])) {
    return 'CodeEditor-core';
  }

  if (isPackagePath(id, REACT_PACKAGES)) {
    return 'react-vendor';
  }

  if (isPackagePath(id, ['@google/genai'])) {
    return 'genai-vendor';
  }

  if (isPackagePath(id, HIGHLIGHT_PACKAGES)) {
    return 'highlight-vendor';
  }

  if (isPackagePath(id, MATH_PACKAGES)) {
    return 'math-vendor';
  }

  if (isPackagePath(id, MARKDOWN_PACKAGES)) {
    return 'markdown-vendor';
  }

  if (isPackagePath(id, ['lucide-react'])) {
    return 'icons-vendor';
  }

  if (isPackagePath(id, ['zustand'])) {
    return 'state-vendor';
  }

  if (isPackagePath(id, GRAPHVIZ_PACKAGES)) {
    return 'graphviz-vendor';
  }

  if (isPackagePath(id, DATA_PACKAGES)) {
    return 'data-vendor';
  }

  if (isPackagePath(id, UI_PACKAGES)) {
    return 'ui-vendor';
  }

  if (isPackagePath(id, PDFJS_PACKAGES)) {
    return 'pdfjs-vendor';
  }

  if (isPackagePath(id, PDF_VIEWER_PACKAGES)) {
    return 'pdf-viewer-vendor';
  }

  if (isPackagePath(id, ['echarts', 'zrender'])) {
    return 'echarts-vendor';
  }

  return undefined;
};
