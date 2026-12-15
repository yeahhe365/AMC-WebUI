import React from 'react';
import { ChevronDown, ShieldCheck } from 'lucide-react';
import { Toggle } from '@/components/shared/Toggle';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import type { McpServerCapabilities } from '@/services/api/mcpApi';
import type { McpServerConfig } from '@/types';
import { McpLogsTab } from '@/components/settings/sections/McpLogsTab';
import { McpPromptsTab } from '@/components/settings/sections/McpPromptsTab';
import { McpResourcesTab } from '@/components/settings/sections/McpResourcesTab';
import { McpToolSchemaView } from './McpToolSchemaView';
import { MCP_INPUT_BASE_CLASSES } from './mcpSectionShared';

const CAPABILITY_TABS = [
  { id: 'tools', label: 'settingsMcpTabTools' },
  { id: 'prompts', label: 'settingsMcpTabPrompts' },
  { id: 'resources', label: 'settingsMcpTabResources' },
  { id: 'logs', label: 'settingsMcpTabLogs' },
] as const;

type CapabilityTabId = (typeof CAPABILITY_TABS)[number]['id'];

interface McpCapabilitiesTabsProps {
  server: McpServerConfig;
  index: number;
  capabilities: McpServerCapabilities;
  activeTab: string;
  toolQuery: string;
  deferredToolQuery: string;
  schemaToolNames: Set<string>;
  onTabChange: (tab: CapabilityTabId) => void;
  onToolQueryChange: (query: string) => void;
  onToggleSchemaTool: (toolName: string) => void;
  onUpdateServer: (serverIndex: number, updates: Partial<McpServerConfig>) => void;
  t: (key: string) => string;
}

/** Post-test capability summary plus the tools/prompts/resources/logs panels. */
export const McpCapabilitiesTabs: React.FC<McpCapabilitiesTabsProps> = ({
  server,
  index,
  capabilities,
  activeTab: currentTab,
  toolQuery,
  deferredToolQuery,
  schemaToolNames,
  onTabChange,
  onToolQueryChange,
  onToggleSchemaTool,
  onUpdateServer,
  t,
}) => {
  const capabilityErrors = capabilities.errors ?? [];
  const resourceCount = (capabilities.resources.length ?? 0) + (capabilities.resourceTemplates.length ?? 0);
  const tabsId = React.useId();
  const panelProps = { id: `${tabsId}-panel`, role: 'tabpanel', 'aria-labelledby': `${tabsId}-${currentTab}` };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, tabIndex: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const count = CAPABILITY_TABS.length;
    let nextIndex: number;
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (tabIndex + count - 1) % count;
        break;
      case 'ArrowRight':
        nextIndex = (tabIndex + 1) % count;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const next = CAPABILITY_TABS[nextIndex].id;
    onTabChange(next);
    event.currentTarget.ownerDocument.getElementById(`${tabsId}-${next}`)?.focus();
  };

  const tabButtonClass = (isActive: boolean) =>
    `min-w-11 border-b-2 px-1.5 py-1.5 text-xs font-medium wrap-anywhere sm:px-3 pointer-coarse:min-h-11 ${isActive ? 'border-[var(--theme-bg-accent)] text-[var(--theme-text-primary)]' : 'border-transparent text-[var(--theme-text-secondary)]'}`;

  return (
    <>
      <div className="rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] p-3 text-xs text-[var(--theme-text-secondary)]">
        <div className="flex flex-wrap gap-3 font-medium">
          <span>
            {t('settingsMcpCapabilityTools')} {capabilities.tools.length}
          </span>
          <span>
            {t('settingsMcpCapabilityResources')} {resourceCount}
          </span>
          <span>
            {t('settingsMcpCapabilityPrompts')} {capabilities.prompts.length}
          </span>
        </div>
        {capabilityErrors.length > 0 && (
          <div className="mt-2 space-y-1 text-[var(--theme-text-danger)]">
            {capabilityErrors.map((error) => (
              <div key={`${error.serverId}-${error.error}`}>{error.error}</div>
            ))}
          </div>
        )}
      </div>

      <div
        role="tablist"
        aria-label={server.name || t('settingsMcpTitle')}
        className="flex flex-wrap gap-1 border-b border-[var(--theme-border-secondary)] max-sm:[&>button]:flex-auto"
      >
        {CAPABILITY_TABS.map(({ id, label }, tabIndex) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`${tabsId}-${id}`}
            aria-selected={currentTab === id}
            aria-controls={panelProps.id}
            tabIndex={currentTab === id ? 0 : -1}
            onClick={() => onTabChange(id)}
            onKeyDown={(event) => handleTabKeyDown(event, tabIndex)}
            className={tabButtonClass(currentTab === id)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      {currentTab === 'tools' ? (
        <div {...panelProps} className="@container/mcp-tools space-y-2">
          <input
            type="search"
            aria-label={t('settingsMcpToolSearchPlaceholder')}
            placeholder={t('settingsMcpToolSearchPlaceholder')}
            value={toolQuery}
            onChange={(event) => onToolQueryChange(event.target.value)}
            className={`${MCP_INPUT_BASE_CLASSES} ${SETTINGS_INPUT_CLASS} pointer-coarse:min-h-11`}
          />
          <div className="overflow-hidden rounded-lg border border-[var(--theme-border-secondary)]">
            {(() => {
              const filteredTools = capabilities.tools.filter((tool) => {
                if (!deferredToolQuery.trim()) return true;
                const searchableText = `${tool.name} ${tool.description ?? ''}`.toLowerCase();
                return searchableText.includes(deferredToolQuery.toLowerCase());
              });
              if (filteredTools.length === 0) {
                return (
                  <div className="px-3 py-6 text-center text-xs text-[var(--theme-text-secondary)]">
                    {capabilities.tools.length === 0 ? t('settingsMcpEmptyTools') : t('commandPaletteEmpty')}
                  </div>
                );
              }
              return filteredTools.map((tool) => {
                const disabled = new Set(server.disabledTools ?? []);
                const autoApproved = new Set(server.autoApproveTools ?? []);
                const legacyGated = new Set(server.disabledAutoApproveTools ?? []);
                const isEnabled = !disabled.has(tool.name);
                // Approval is the default; only an allowlisted tool skips the dialog,
                // and a legacy deny-list entry still wins over the allowlist.
                const isAutoApproved = autoApproved.has(tool.name) && !legacyGated.has(tool.name);
                const approvalLabel = isAutoApproved
                  ? t('settingsMcpAutoApproveEnabled')
                  : t('settingsMcpAutoApproveDisabled');
                const showSchema = schemaToolNames.has(tool.name);
                const toggleTool = (toolName: string, enabled: boolean) => {
                  const next = enabled
                    ? (server.disabledTools ?? []).filter((name) => name !== toolName)
                    : [...(server.disabledTools ?? []), toolName];
                  onUpdateServer(index, { disabledTools: next.length ? next : undefined });
                };
                const toggleAutoApprove = (toolName: string, autoApprove: boolean) => {
                  const nextAllowlist = autoApprove
                    ? Array.from(new Set([...(server.autoApproveTools ?? []), toolName]))
                    : (server.autoApproveTools ?? []).filter((name) => name !== toolName);
                  // Turning it on must also lift a legacy deny-list entry, or the
                  // toggle would appear on while the tool still prompts.
                  const nextDenylist = autoApprove
                    ? (server.disabledAutoApproveTools ?? []).filter((name) => name !== toolName)
                    : (server.disabledAutoApproveTools ?? []);
                  onUpdateServer(index, {
                    autoApproveTools: nextAllowlist.length ? nextAllowlist : undefined,
                    disabledAutoApproveTools: nextDenylist.length ? nextDenylist : undefined,
                  });
                };
                return (
                  <div
                    key={tool.name}
                    className="border-t border-[var(--theme-border-secondary)] px-3 py-2 first:border-t-0"
                  >
                    <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1 @min-[24rem]/mcp-tools:grid-cols-[1fr_auto_auto] pointer-coarse:[&>label]:min-h-11">
                      <div className="col-span-2 min-w-0 wrap-anywhere @min-[24rem]/mcp-tools:col-span-1">
                        <button
                          type="button"
                          data-testid={`mcp-tool-schema-toggle-${tool.name}`}
                          disabled={!tool.inputSchema}
                          aria-expanded={tool.inputSchema ? showSchema : undefined}
                          onClick={() => onToggleSchemaTool(tool.name)}
                          className="flex w-full items-center gap-1 text-left text-sm text-[var(--theme-text-primary)] enabled:hover:text-[var(--theme-text-link)] pointer-coarse:enabled:min-h-11"
                          title={tool.inputSchema ? t('settingsMcpToggleSchema') : undefined}
                        >
                          {tool.inputSchema && (
                            <ChevronDown
                              size={14}
                              aria-hidden="true"
                              className={`shrink-0 ${showSchema ? '' : '-rotate-90'}`}
                            />
                          )}
                          {tool.name}
                        </button>
                        <div className="text-xs leading-relaxed text-[var(--theme-text-secondary)]">
                          {tool.description}
                        </div>
                      </div>
                      <Toggle
                        checked={isEnabled}
                        onChange={(enabled) => toggleTool(tool.name, enabled)}
                        ariaLabel={`${isEnabled ? 'Disable' : 'Enable'} ${tool.name}`}
                      />
                      <button
                        type="button"
                        aria-label={`Auto-approve ${tool.name}`}
                        aria-pressed={isAutoApproved}
                        disabled={!isEnabled}
                        onClick={() => toggleAutoApprove(tool.name, !isAutoApproved)}
                        title={approvalLabel}
                        className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} justify-self-end gap-1.5 rounded-md p-1.5 text-xs transition-colors hover:bg-[var(--theme-bg-tertiary)] disabled:opacity-40 ${isAutoApproved ? 'text-[var(--theme-text-success)]' : 'text-[var(--theme-text-secondary)]'}`}
                      >
                        <ShieldCheck size={16} aria-hidden="true" className="shrink-0" />
                        <span className="wrap-anywhere @min-[24rem]/mcp-tools:hidden">{approvalLabel}</span>
                      </button>
                    </div>
                    {showSchema && tool.inputSchema && <McpToolSchemaView inputSchema={tool.inputSchema} />}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : (
        <div {...panelProps}>
          {currentTab === 'prompts' && <McpPromptsTab server={server} prompts={capabilities.prompts ?? []} t={t} />}
          {currentTab === 'resources' && (
            <McpResourcesTab
              server={server}
              resources={capabilities.resources ?? []}
              templates={capabilities.resourceTemplates ?? []}
              t={t}
            />
          )}
          {currentTab === 'logs' && <McpLogsTab server={server} t={t} />}
        </div>
      )}
    </>
  );
};
