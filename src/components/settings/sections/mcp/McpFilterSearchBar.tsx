import React from 'react';
import { Search } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { Select } from '@/components/shared/Select';
import { SETTINGS_SEARCH_INPUT_CLASS } from '@/constants/designTokens';
import type { ServerFilter } from './mcpSectionShared';

interface McpFilterSearchBarProps {
  filter: ServerFilter;
  onFilterChange: (filter: ServerFilter) => void;
  search: string;
  onSearchChange: (search: string) => void;
}

export const McpFilterSearchBar: React.FC<McpFilterSearchBarProps> = ({
  filter,
  onFilterChange,
  search,
  onSearchChange,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[min(100%,10rem)] flex-1">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-secondary)]"
        />
        <input
          type="search"
          aria-label={t('settingsMcpSearchPlaceholder')}
          placeholder={t('settingsMcpSearchPlaceholder')}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          className={`${SETTINGS_SEARCH_INPUT_CLASS} pointer-coarse:min-h-11`}
        />
      </div>
      <Select
        id="mcp-status-filter"
        label={t('settingsMcpFilterAria')}
        hideLabel
        value={filter}
        onChange={(event) => onFilterChange(event.target.value as ServerFilter)}
        size="compact"
        triggerClassName="h-10 pointer-coarse:min-h-11"
        wrapperClassName="min-w-28"
        className="max-w-full"
      >
        <option value="all">{t('settingsMcpFilterAll')}</option>
        <option value="enabled">{t('settingsMcpFilterEnabled')}</option>
        <option value="disabled">{t('settingsMcpFilterDisabled')}</option>
      </Select>
    </div>
  );
};
