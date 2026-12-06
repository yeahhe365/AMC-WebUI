import React, { useEffect, useRef } from 'react';
import { SearchX, Server } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import type { McpServerConfig } from '@/types';
import { SETTINGS_OUTLINE_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';
import { Select } from '@/components/shared/Select';
import type { CapabilityTestState, ServerTransportFilter } from './mcpSectionShared';
import { McpServerCard } from './McpServerCard';

interface ExternalMcpServersSectionProps {
  servers: McpServerConfig[];
  transportFilter: ServerTransportFilter;
  onChangeTransport: (transport: ServerTransportFilter) => void;
  filteredAndSorted: McpServerConfig[];
  sortOrder: string[];
  cardKeys: string[];
  expandedCards: Set<string>;
  capabilityStates: Record<string, CapabilityTestState>;
  activeTabs: Record<string, string>;
  toolQueries: Record<string, string>;
  deferredToolQueries: Record<string, string>;
  schemaToolNames: Set<string>;
  focusServerId: string | null;
  onClearFilters: () => void;
  onToggleExpanded: (cardKey: string) => void;
  onToggleEnabled: (server: McpServerConfig, index: number, cardKey: string, enabled: boolean) => void;
  onRemove: (index: number) => void;
  onTestCapabilities: (server: McpServerConfig, cardKey: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onUpdateServer: (index: number, updates: Partial<McpServerConfig>) => void;
  onTabChange: (cardKey: string, tab: string) => void;
  onToolQueryChange: (cardKey: string, query: string) => void;
  onToggleSchemaTool: (toolName: string) => void;
}

export const ExternalMcpServersSection: React.FC<ExternalMcpServersSectionProps> = ({
  servers,
  transportFilter,
  onChangeTransport,
  filteredAndSorted,
  sortOrder,
  cardKeys,
  expandedCards,
  capabilityStates,
  activeTabs,
  toolQueries,
  deferredToolQueries,
  schemaToolNames,
  focusServerId,
  onClearFilters,
  onToggleExpanded,
  onToggleEnabled,
  onRemove,
  onTestCapabilities,
  onMove,
  onUpdateServer,
  onTabChange,
  onToolQueryChange,
  onToggleSchemaTool,
}) => {
  const { t } = useI18n();
  const focusButtonRef = useRef<HTMLButtonElement>(null);
  const lastFocusedServerId = useRef<string | null>(null);
  const canFocusServer = focusServerId !== null && filteredAndSorted.some((server) => server.id === focusServerId);

  useEffect(() => {
    const button = focusButtonRef.current;
    const view = button?.ownerDocument.defaultView;
    if (!canFocusServer || focusServerId === lastFocusedServerId.current || !button || !view) return;

    const frame = view.requestAnimationFrame(() => {
      lastFocusedServerId.current = focusServerId;
      button.focus({ preventScroll: true });
      button.scrollIntoView?.({ block: 'center', inline: 'nearest' });
    });
    return () => view.cancelAnimationFrame(frame);
  }, [canFocusServer, focusServerId]);

  return (
    <section className="space-y-3" aria-labelledby="mcp-external-servers-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="mcp-external-servers-title" className="text-sm font-semibold text-[var(--theme-text-primary)]">
          {t('settingsMcpExternalSectionTitle')}
        </h3>
        {servers.length > 0 && (
          <Select
            id="mcp-filter-select"
            label={t('settingsMcpTransportFilter')}
            hideLabel
            size="compact"
            value={transportFilter}
            onChange={(event) => onChangeTransport(event.target.value as ServerTransportFilter)}
          >
            <option value="all">{t('settingsMcpAllTransports')}</option>
            <option value="http">{t('settingsMcpFilterHttp')}</option>
            <option value="sse">{t('settingsMcpFilterSse')}</option>
            <option value="stdio">{t('settingsMcpFilterStdio')}</option>
          </Select>
        )}
      </div>

      {servers.length === 0 ? (
        <div
          className={`${SETTINGS_SECTION_CARD_CLASS} flex flex-col items-center justify-center gap-2 border-dashed py-8 text-center text-xs text-[var(--theme-text-secondary)]`}
        >
          <Server size={24} strokeWidth={1.5} className="opacity-40" aria-hidden />
          <span>{t('settingsMcpEmpty')}</span>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div
          className={`${SETTINGS_SECTION_CARD_CLASS} flex flex-col items-center justify-center gap-2 border-dashed py-8 text-center text-xs text-[var(--theme-text-secondary)]`}
        >
          <SearchX size={24} strokeWidth={1.5} className="opacity-40" aria-hidden />
          <span>{t('settingsMcpEmptyFiltered')}</span>
          <button type="button" onClick={onClearFilters} className={`${SETTINGS_OUTLINE_BUTTON_CLASS} mt-1`}>
            {t('settingsMcpClearFilters')}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAndSorted.map((server) => {
            const origIndex = servers.indexOf(server);
            const fallbackIndex = origIndex !== -1 ? origIndex : 0;
            const stateKey =
              origIndex !== -1
                ? (cardKeys[origIndex] ?? `mcp-card-fallback-${origIndex}`)
                : `mcp-card-fallback-${server.id}`;
            const index = origIndex !== -1 ? origIndex : fallbackIndex;
            const sortIndex = sortOrder.indexOf(server.id);
            const isExpanded = expandedCards.has(stateKey);

            return (
              <McpServerCard
                key={stateKey}
                server={server}
                index={index}
                isExpanded={isExpanded}
                capabilityState={capabilityStates[stateKey]}
                canMoveUp={sortIndex > 0}
                canMoveDown={sortIndex !== -1 && sortIndex < sortOrder.length - 1}
                activeTab={activeTabs[stateKey] ?? 'tools'}
                toolQuery={toolQueries[stateKey] ?? ''}
                deferredToolQuery={deferredToolQueries[stateKey] ?? ''}
                schemaToolNames={schemaToolNames}
                expandButtonRef={server.id === focusServerId ? focusButtonRef : undefined}
                onToggleExpanded={() => onToggleExpanded(stateKey)}
                onToggleEnabled={(enabled) => onToggleEnabled(server, index, stateKey, enabled)}
                onRemove={() => onRemove(index)}
                onTestCapabilities={() => onTestCapabilities(server, stateKey)}
                onMove={(direction) => onMove(server.id, direction)}
                onUpdateServer={(updates) => onUpdateServer(index, updates)}
                onTabChange={(tab) => onTabChange(stateKey, tab)}
                onToolQueryChange={(query) => onToolQueryChange(stateKey, query)}
                onToggleSchemaTool={onToggleSchemaTool}
                t={t}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
