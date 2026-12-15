import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import {
  Check,
  Copy,
  Maximize2,
  ChevronDown,
  ChevronUp,
  Download,
  Sidebar,
  Play,
  Loader2,
  WrapText,
} from 'lucide-react';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { LanguageIcon } from '@/components/message/code/LanguageIcon';
import { interpolate } from '@/i18n/interpolate';

interface CodeHeaderProps {
  language: string;
  filename?: string;
  lineCount?: number;
  showPreview: boolean;
  isOverflowing: boolean;
  isExpanded: boolean;
  isCopied: boolean;
  isDownloaded?: boolean;
  isWrapped?: boolean;
  onToggleWrap?: () => void;
  onToggleExpand: () => void;
  onCopy: () => void;
  onDownload: () => void;
  onOpenSide: () => void;
  onOpenPreview: () => void;
  canRun?: boolean;
  isRunning?: boolean;
  onRun?: () => void;
}

export const CodeHeader: React.FC<CodeHeaderProps> = ({
  language,
  filename,
  lineCount,
  showPreview,
  isOverflowing,
  isExpanded,
  isCopied,
  isDownloaded,
  isWrapped = false,
  onToggleWrap,
  onToggleExpand,
  onCopy,
  onDownload,
  onOpenSide,
  onOpenPreview,
  canRun,
  isRunning,
  onRun,
}) => {
  const { t } = useI18n();
  const headerButtonClass = `inline-flex size-10 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-[var(--theme-bg-tertiary)]/70 focus:outline-none sm:pointer-fine:size-7 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`;
  const runButtonClass = `${headerButtonClass} ${isRunning ? 'text-[var(--theme-text-link)]' : 'hover:text-[var(--theme-text-success)]'}`;
  const wrapButtonClass = `${headerButtonClass} ${isWrapped ? 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-link)]' : ''}`;

  return (
    <div
      data-code-header=""
      className={`@container/code-header sticky top-0 z-10 flex min-h-11 select-none flex-wrap items-center justify-between gap-x-2 rounded-t-lg border-b border-[var(--theme-border-secondary)]/50 bg-[var(--theme-bg-code-block)] before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] before:bg-[var(--theme-bg-code-block-header)] px-2.5 before:transition-colors sm:pointer-fine:min-h-8 ${
        isOverflowing ? 'cursor-pointer hover:before:bg-[var(--theme-bg-tertiary)] group/header' : ''
      }`}
      onClick={isOverflowing ? onToggleExpand : undefined}
      title={isOverflowing ? (isExpanded ? t('codeCollapseBlock') : t('codeShowMore')) : undefined}
      role={isOverflowing ? 'button' : undefined}
      tabIndex={isOverflowing ? 0 : undefined}
      aria-expanded={isOverflowing ? isExpanded : undefined}
      onKeyDown={
        isOverflowing
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggleExpand();
              }
            }
          : undefined
      }
    >
      <div
        className={`flex min-h-7 min-w-0 max-w-full items-center gap-2 pl-0.5 font-mono text-xs font-medium text-[var(--theme-text-secondary)] ${
          showPreview && isOverflowing ? '@max-[16rem]/code-header:min-h-10 @max-[16rem]/code-header:pe-10' : ''
        }`}
      >
        <LanguageIcon language={language} />
        {filename && (
          <span
            className="text-micro font-normal text-[var(--theme-text-tertiary)] truncate max-w-[200px]"
            title={filename}
          >
            {filename}
          </span>
        )}
        {lineCount !== undefined && lineCount > 0 && (
          <span
            data-code-line-count
            className="shrink-0 whitespace-nowrap text-micro font-normal text-[var(--theme-text-secondary)]"
          >
            {interpolate(t('codeLineCount'), { count: lineCount })}
          </span>
        )}
      </div>

      <div
        data-code-header-toolbar
        className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-0.5 text-[var(--theme-text-secondary)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {canRun && onRun && (
          <button className={runButtonClass} title={t('codeRunPython')} onClick={onRun} disabled={isRunning}>
            {isRunning ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Play size={16} strokeWidth={2.5} fill="currentColor" />
            )}
          </button>
        )}

        {showPreview && (
          <>
            <button className={headerButtonClass} title={t('diagramOpenSidePanel')} onClick={onOpenSide}>
              <Sidebar size={16} strokeWidth={2} />
            </button>
            <button className={headerButtonClass} title={t('codeFullscreenModal')} onClick={onOpenPreview}>
              <Maximize2 size={16} strokeWidth={2} />
            </button>
          </>
        )}

        {onToggleWrap && (
          <button
            className={wrapButtonClass}
            title={isWrapped ? t('codeUnwrap') : t('codeWrap')}
            aria-label={isWrapped ? t('codeUnwrap') : t('codeWrap')}
            onClick={onToggleWrap}
            aria-pressed={isWrapped}
          >
            <WrapText size={16} strokeWidth={2} />
          </button>
        )}

        <button
          className={headerButtonClass}
          title={
            isDownloaded
              ? t('downloaded')
              : interpolate(t('codeDownloadLanguage'), { language: language.toUpperCase() })
          }
          onClick={onDownload}
        >
          {isDownloaded ? (
            <Check size={16} className="text-[var(--theme-text-success)] icon-animate-pop" strokeWidth={2} />
          ) : (
            <Download size={16} strokeWidth={2} />
          )}
        </button>

        <button
          className={headerButtonClass}
          title={isCopied ? t('copiedButtonTitle') : t('copyButtonTitle')}
          onClick={onCopy}
        >
          {isCopied ? (
            <Check size={16} className="text-[var(--theme-text-success)] icon-animate-pop" strokeWidth={2} />
          ) : (
            <Copy size={16} strokeWidth={2} />
          )}
        </button>

        {isOverflowing && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            className={`${headerButtonClass} group-hover/header:text-[var(--theme-text-primary)] ${
              showPreview
                ? '@max-[16rem]/code-header:absolute @max-[16rem]/code-header:top-0 @max-[16rem]/code-header:end-2.5'
                : ''
            }`}
            aria-expanded={isExpanded}
            title={isExpanded ? t('collapse') : t('expand')}
          >
            {isExpanded ? <ChevronUp size={16} strokeWidth={2} /> : <ChevronDown size={16} strokeWidth={2} />}
          </button>
        )}
      </div>
    </div>
  );
};
