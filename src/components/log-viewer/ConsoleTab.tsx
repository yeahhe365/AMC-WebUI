import React, { useCallback, useMemo, useState } from 'react';
import { Search, Download, Trash2, RefreshCw, Terminal } from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';
import type { LogEntry, LogLevel, LogCategory } from '@/types/logging';
import { LOG_LEVEL_COLORS, CATEGORY_COLORS } from './logColorClasses';
import { LogRow } from './LogRow';
import { useI18n } from '@/contexts/I18nContext';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import { createManagedObjectUrl } from '@/services/objectUrlManager';
import { triggerDownload } from '@/utils/export/core';

interface ConsoleTabProps {
  logs: LogEntry[];
  isLoading: boolean;
  hasMore: boolean;
  onFetchMore: () => void;
  onClear: () => void;
  /** Set when the logging toggle is off, so the empty state explains why. */
  loggingDisabled?: boolean;
}

export const ConsoleTab: React.FC<ConsoleTabProps> = ({
  logs,
  isLoading,
  hasMore,
  onFetchMore,
  onClear,
  loggingDisabled = false,
}) => {
  const { t } = useI18n();
  const [filterText, setFilterText] = useState('');
  const [activeCategory, setActiveCategory] = useState<LogCategory | 'ALL'>('ALL');
  const [visibleLevels, setVisibleLevels] = useState<Record<LogLevel, boolean>>({
    INFO: true,
    WARN: true,
    ERROR: true,
    DEBUG: true,
  });
  const toggleLevel = (level: LogLevel) => setVisibleLevels((prev) => ({ ...prev, [level]: !prev[level] }));
  const toPascal = (value: string) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  const categoryLabel = (category: LogCategory | 'ALL') => t(`logCategory${toPascal(category)}`, category);
  const levelLabel = (level: LogLevel) => t(`logLevel${toPascal(level)}`, level);

  const filteredLogs = logs.filter((log) => {
    if (!visibleLevels[log.level]) return false;
    if (activeCategory !== 'ALL' && log.category !== activeCategory) return false;
    if (!filterText.trim()) return true;
    const lowerFilter = filterText.toLowerCase();
    return (
      log.message.toLowerCase().includes(lowerFilter) ||
      (log.data && JSON.stringify(log.data).toLowerCase().includes(lowerFilter))
    );
  });

  const handleExport = () => {
    const dataStr = JSON.stringify(filteredLogs, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    triggerDownload(createManagedObjectUrl(blob), `logs-export-${new Date().toISOString()}.json`);
  };

  const VirtuosoFooter = useCallback(() => {
    if (!hasMore || filteredLogs.length === 0) return null;
    return (
      <div className="p-4 flex justify-center border-t border-[var(--theme-border-secondary)]">
        <button
          onClick={onFetchMore}
          disabled={isLoading}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--theme-text-link)] hover:bg-[var(--theme-bg-tertiary)] rounded-lg transition-colors disabled:opacity-50 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
        >
          {isLoading ? <RefreshCw size={16} className="animate-spin" /> : <Download size={16} />}
          {t('logViewerLoadOlder')}
        </button>
      </div>
    );
  }, [hasMore, filteredLogs.length, isLoading, onFetchMore, t]);

  const virtuosoComponents = useMemo(
    () => ({
      Footer: VirtuosoFooter,
    }),
    [VirtuosoFooter],
  );

  return (
    <>
      <div className="custom-scrollbar flex max-h-[55%] shrink-0 flex-wrap items-center gap-2 overflow-y-auto border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] p-3 sm:gap-x-3 [@media(max-height:480px)]:py-2">
        <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:flex-1">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-tertiary)]"
            />
            <input
              type="search"
              aria-label={t('logViewerSearchPlaceholder')}
              placeholder={t('logViewerSearchPlaceholder')}
              value={filterText}
              onChange={(event) => setFilterText(event.target.value)}
              className={`${SETTINGS_SEARCH_INPUT_CLASS} [@media(pointer:coarse)]:min-h-11`}
            />
          </div>
          <select
            aria-label={t('logViewerAllCategories')}
            value={activeCategory}
            onChange={(event) => setActiveCategory(event.target.value as LogCategory | 'ALL')}
            className={`h-10 max-w-[52%] rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] px-2 text-sm text-[var(--theme-text-primary)] [@media(pointer:coarse)]:min-h-11 ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
          >
            <option value="ALL">{t('logViewerAllCategories')}</option>
            {Object.keys(CATEGORY_COLORS).map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabel(cat as LogCategory)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1 text-xs select-none sm:w-auto sm:flex-1 lg:flex-none">
          {Object.keys(visibleLevels).map((level) => (
            <label
              key={level}
              className="flex min-h-9 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-bg-tertiary)]/50 px-2 py-1 transition-colors hover:bg-[var(--theme-bg-tertiary)] sm:flex-initial [@media(pointer:coarse)]:min-h-11"
            >
              <input
                type="checkbox"
                checked={visibleLevels[level as LogLevel]}
                onChange={() => toggleLevel(level as LogLevel)}
                className="size-4 accent-[var(--theme-bg-accent)]"
              />
              <span className={LOG_LEVEL_COLORS[level as LogLevel]}>{levelLabel(level as LogLevel)}</span>
            </label>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={handleExport}
            className={`flex min-h-9 items-center justify-center gap-1.5 text-xs [@media(pointer:coarse)]:min-h-11 bg-[var(--theme-bg-tertiary)] hover:bg-[var(--theme-bg-input)] text-[var(--theme-text-primary)] px-3 py-1.5 rounded-md transition-colors ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
            title={t('logViewerExportJson')}
          >
            <Download size={14} /> {t('logViewerExportJson')}
          </button>
          <button
            onClick={onClear}
            className={`flex min-h-9 items-center justify-center gap-1.5 text-xs [@media(pointer:coarse)]:min-h-11 bg-[var(--theme-bg-danger)]/10 text-[var(--theme-text-danger)] hover:bg-[var(--theme-bg-danger)]/20 px-3 py-1.5 rounded-md transition-colors ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
          >
            <Trash2 size={14} /> {t('logViewerClearButton')}
          </button>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="flex-grow overflow-y-auto overflow-x-hidden custom-scrollbar bg-[var(--theme-bg-primary)]">
          <div className="flex min-h-full flex-col items-center justify-center px-4 py-6 text-center [@media(max-height:480px)]:py-2">
            <Terminal
              size={48}
              className="mb-2 shrink-0 text-[var(--theme-text-tertiary)] opacity-60 [@media(max-height:480px)]:hidden"
            />
            <p className="text-sm font-medium text-[var(--theme-text-primary)]">{t('logViewerNoLogs')}</p>
            {loggingDisabled && (
              <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--theme-text-secondary)]">
                {t('logViewerLoggingDisabledHint')}
              </p>
            )}
          </div>
        </div>
      ) : (
        <Virtuoso
          data={filteredLogs}
          className="flex-grow min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar bg-[var(--theme-bg-primary)]"
          computeItemKey={(index, log) => log.id || `${log.timestamp.toISOString()}-${index}`}
          itemContent={(_index, log) => <LogRow log={log} />}
          components={virtuosoComponents}
          initialItemCount={Math.min(filteredLogs.length, 50)}
        />
      )}
    </>
  );
};
