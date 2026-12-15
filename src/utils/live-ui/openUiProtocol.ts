export const OPEN_UI_FENCE_LANGUAGE = 'openui-lang';
export const LIVE_UI_PROMPT_MARKER = '[LiveUI Inline Protocol]';

const openUiLanguagePattern = new RegExp(`(?:^|[^\\w-])${OPEN_UI_FENCE_LANGUAGE}(?![\\w-])`, 'i');

export const isOpenUiCustomPrompt = (customPrompt?: string) => openUiLanguagePattern.test(customPrompt ?? '');

export const isRetiredHtmlReply = (format?: string) => format === 'live-html';
