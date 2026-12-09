const LIVE_UI_USER_DIRECTIVE_ZH = `请使用 LiveUI，将提供的信息整理成结构化、响应式的 HTML 作品。请保留所有重要信息：`;

const LIVE_UI_USER_DIRECTIVE_EN = `Please use LiveUI to present the following content as a structured, responsive, and elegant HTML artifact, while preserving all important information:`;

// Older sessions can contain the instruction in the saved request text.
export const stripLegacyLayoutDirective = (text: string): string => {
  const prefix = [LIVE_UI_USER_DIRECTIVE_ZH, LIVE_UI_USER_DIRECTIVE_EN].find((value) => text.startsWith(value));
  return prefix ? text.slice(prefix.length).trimStart() : text;
};
