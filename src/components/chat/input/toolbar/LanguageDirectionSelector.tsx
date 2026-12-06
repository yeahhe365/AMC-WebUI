import React, { useMemo, useState } from 'react';
import { Languages, Volume2, Search, ChevronDown } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsStore } from '@/stores/settingsStore';
import { LIVE_TRANSLATE_TARGET_LANGUAGE_CODES, liveTranslateLanguageLabel } from '@/constants/translationOptions';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shared/Popover';

/**
 * Live Translate 模式的目标语言选择器（替代普通 Live 模式的 voice 选择器）。
 *
 * 官方 API 中源语言由模型自动检测，故只暴露目标语言（BCP-47 代码）。
 * 附带 echo 开关：输入已是目标语言时是否原声回放。读写 appSettings 顶层字段。
 *
 * 支持 78 种官方语言：显示名通过 Intl.DisplayNames 按当前 UI 语言生成，
 * 下拉提供搜索框（语言较多）。
 */
export const LanguageDirectionSelector: React.FC = () => {
  const { t, language } = useI18n();
  const targetLanguageCode = useSettingsStore((state) => state.appSettings.liveTranslateTargetLanguageCode);
  const echoTargetLanguage = useSettingsStore((state) => state.appSettings.liveTranslateEchoTargetLanguage);
  const setAppSettings = useSettingsStore((state) => state.setAppSettings);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const options = useMemo(
    () =>
      LIVE_TRANSLATE_TARGET_LANGUAGE_CODES.map((code) => ({
        code,
        label: liveTranslateLanguageLabel(code, language),
      })),
    [language],
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter(
      (languageOption) =>
        languageOption.label.toLowerCase().includes(normalizedQuery) ||
        languageOption.code.toLowerCase().includes(normalizedQuery),
    );
  }, [options, query]);

  const currentLabel = liveTranslateLanguageLabel(targetLanguageCode, language);

  return (
    <div className="relative flex items-center gap-2">
      <Languages size={14} className="text-purple-500 flex-shrink-0" />

      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setQuery('');
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            className="mb-2 flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] px-2 text-xs font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-secondary)]/70 focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
            title={currentLabel}
          >
            <span className="max-w-[120px] truncate">{currentLabel}</span>
            <ChevronDown size={13} className="shrink-0 text-[var(--theme-text-secondary)]" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={t('liveTranslateTargetLanguage')}
          align="start"
          side="top"
          sideOffset={6}
          className="flex max-h-[min(300px,var(--radix-popover-content-available-height))] w-60 max-w-[var(--radix-popover-content-available-width)] flex-col overflow-hidden p-0!"
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--theme-border-secondary)] px-3 py-2">
            <Search size={14} className="text-[var(--theme-text-tertiary)] flex-shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search')}
              aria-label={t('search')}
              className="min-w-0 flex-1 bg-transparent text-sm text-[var(--theme-text-primary)] outline-none placeholder:text-[var(--theme-text-tertiary)]"
            />
          </div>
          <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
            {filtered.length === 0 && (
              <div className="px-3 py-3 text-xs text-[var(--theme-text-tertiary)]">{t('commandPaletteEmpty')}</div>
            )}
            {filtered.map((option) => (
              <button
                key={option.code}
                type="button"
                onClick={() => {
                  setAppSettings((prev) => ({ ...prev, liveTranslateTargetLanguageCode: option.code }));
                  setOpen(false);
                  setQuery('');
                }}
                aria-pressed={option.code === targetLanguageCode}
                className={`flex min-h-8 w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] ${
                  option.code === targetLanguageCode
                    ? 'bg-[var(--theme-bg-accent)] text-[var(--theme-text-accent)]'
                    : 'text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-secondary)]'
                }`}
              >
                <span className="truncate">{option.label}</span>
                <span className="text-[var(--theme-text-tertiary)] text-xs flex-shrink-0">{option.code}</span>
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      <button
        type="button"
        onClick={() =>
          setAppSettings((prev) => ({
            ...prev,
            liveTranslateEchoTargetLanguage: !prev.liveTranslateEchoTargetLanguage,
          }))
        }
        className={`
          flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 mb-2
          ${
            echoTargetLanguage
              ? 'bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] border border-[var(--theme-border-secondary)]'
              : 'text-[var(--theme-text-tertiary)] hover:bg-[var(--theme-bg-secondary)]/50'
          }
        `}
        title={t('liveTranslateEchoTargetLanguageTooltip')}
        aria-pressed={echoTargetLanguage}
      >
        <Volume2 size={14} strokeWidth={2} />
      </button>
    </div>
  );
};
