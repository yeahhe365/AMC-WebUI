import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, RefreshCw, Wrench } from 'lucide-react';
import { Toggle } from '@/components/shared/Toggle';
import {
  SETTINGS_OUTLINE_BUTTON_CLASS,
  SETTINGS_TOUCH_ICON_TARGET_CLASS,
  SMALL_ICON_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import type { VirtualMcpServer } from '@/features/mcp/virtualMcpRegistry';
import type { McpToolDefinition } from '@/services/api/mcpApi';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';
import { toastError } from '@/stores/toastStore';
import {
  getVirtualMcpServerDisplayName,
  getVirtualMcpServerDisplayDescription,
} from '@/utils/mcp/virtualMcpLocalization';
import { McpToolSchemaView } from './McpToolSchemaView';
import { MCP_INPUT_BASE_CLASSES } from './mcpSectionShared';

interface VirtualMcpServerCardProps {
  server: VirtualMcpServer;
  isExpanded: boolean;
  isEnabled: boolean;
  onToggleExpanded: () => void;
  onToggleEnabled: (enabled: boolean) => void;
  t: (key: string) => string;
}

export const VirtualMcpServerCard: React.FC<VirtualMcpServerCardProps> = ({
  server,
  isExpanded,
  isEnabled,
  onToggleExpanded,
  onToggleEnabled,
  t,
}) => {
  const [tools, setTools] = useState<McpToolDefinition[]>([]);
  const [loadingTools, setLoadingTools] = useState(false);
  const [schemaToolNames, setSchemaToolNames] = useState<Set<string>>(new Set());
  const [toolQuery, setToolQuery] = useState('');
  const { isCopied: copiedId, copyToClipboard } = useCopyToClipboard(1500);
  const [testSuccess, setTestSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        setLoadingTools(true);
        const fetched = await server.listTools();
        if (!cancelled) setTools(fetched);
      } finally {
        if (!cancelled) setLoadingTools(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [server]);

  const handleTest = async () => {
    setLoadingTools(true);
    try {
      const fetched = await server.listTools();
      setTools(fetched);
      setTestSuccess(true);
      setTimeout(() => setTestSuccess(false), 2000);
    } finally {
      setLoadingTools(false);
    }
  };

  const toggleSchemaTool = (name: string) => {
    setSchemaToolNames((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const handleCopyId = async (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!(await copyToClipboard(server.id))) toastError(t('filePreviewCopyFailed'));
  };

  const filteredTools = tools.filter((tool) => {
    if (!toolQuery.trim()) return true;
    const query = toolQuery.toLowerCase();
    return tool.name.toLowerCase().includes(query) || (tool.description ?? '').toLowerCase().includes(query);
  });

  return (
    <section className="min-w-0 px-3 py-2.5 sm:px-4" data-settings-item={`virtual-mcp-server-${server.id}`}>
      <div data-mcp-server-card-header className="flex items-start gap-3">
        <button
          type="button"
          data-testid={`virtual-mcp-card-expand-${server.id}`}
          aria-expanded={isExpanded}
          title={t('settingsMcpToggleExpand')}
          onClick={onToggleExpanded}
          className="flex min-w-0 flex-1 items-start gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
        >
          {isExpanded ? (
            <ChevronDown size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-[var(--theme-text-secondary)]" />
          ) : (
            <ChevronRight size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-[var(--theme-text-secondary)]" />
          )}
          <div className="min-w-0 space-y-0.5">
            <span className="block wrap-anywhere text-sm font-medium text-[var(--theme-text-primary)]">
              {getVirtualMcpServerDisplayName(server, t)}
            </span>
            {!isExpanded && (
              <span className="line-clamp-2 text-xs leading-relaxed text-[var(--theme-text-secondary)]">
                {getVirtualMcpServerDisplayDescription(server, t)}
              </span>
            )}
          </div>
        </button>
        <div className="shrink-0">
          <Toggle checked={isEnabled} onChange={onToggleEnabled} ariaLabel={`Toggle ${server.name}`} />
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 space-y-3 border-t border-[var(--theme-border-secondary)]/50 pt-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-[min(100%,12rem)] flex-1 space-y-1 wrap-anywhere text-xs leading-relaxed text-[var(--theme-text-secondary)]">
              <p>{getVirtualMcpServerDisplayDescription(server, t)}</p>
              {testSuccess && (
                <span role="status" className="flex items-center gap-1 font-medium text-[var(--theme-text-success)]">
                  <Check size={13} aria-hidden="true" />
                  {t('settingsMcpVirtualReady')}
                </span>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                data-testid={`virtual-mcp-copy-id-${server.id}`}
                title={copiedId ? t('settingsMcpIdCopied') : t('settingsMcpCopyId')}
                onClick={handleCopyId}
                className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`}
              >
                {copiedId ? (
                  <Check size={14} strokeWidth={2} className="text-[var(--theme-text-success)]" />
                ) : (
                  <Copy size={14} strokeWidth={2} />
                )}
              </button>
              <button
                type="button"
                data-testid={`virtual-mcp-test-${server.id}`}
                title={t('settingsMcpTestServer')}
                disabled={loadingTools}
                onClick={handleTest}
                className={`${SMALL_ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS}`}
              >
                <RefreshCw size={14} strokeWidth={2} className={loadingTools ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          <div className="@container/mcp-tools space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="shrink-0 whitespace-nowrap text-micro font-semibold uppercase tracking-wider text-[var(--theme-text-secondary)]">
                {t('settingsMcpCapabilityTools')} ({filteredTools.length})
              </span>
              <input
                type="search"
                aria-label={t('settingsMcpToolSearchPlaceholder')}
                placeholder={t('settingsMcpToolSearchPlaceholder')}
                value={toolQuery}
                onChange={(event) => setToolQuery(event.target.value)}
                className={`${MCP_INPUT_BASE_CLASSES} ${SETTINGS_INPUT_CLASS} min-w-[min(100%,11rem)] max-w-xs flex-1 px-2 py-1 text-xs pointer-coarse:min-h-11`}
              />
            </div>

            {filteredTools.length === 0 ? (
              <div className="rounded-md border border-dashed py-4 text-center text-xs text-[var(--theme-text-secondary)]">
                {tools.length === 0 ? t('settingsMcpEmptyTools') : t('commandPaletteEmpty')}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTools.map((tool) => {
                  const showSchema = schemaToolNames.has(tool.name);
                  // Approval is the default: a tool skips the dialog only when
                  // allowlisted, and a legacy deny-list entry still wins.
                  const isAutoApproved =
                    Boolean(server.autoApproveTools?.includes(tool.name)) &&
                    !server.disabledAutoApproveTools?.includes(tool.name);
                  return (
                    <div
                      key={tool.name}
                      data-testid={`virtual-mcp-tool-${tool.name}`}
                      className="rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/60 p-3 text-xs transition-colors"
                    >
                      <div className="flex flex-col gap-x-2 gap-y-1.5 @min-[30rem]/mcp-tools:flex-row @min-[30rem]/mcp-tools:flex-wrap @min-[30rem]/mcp-tools:items-center @min-[30rem]/mcp-tools:gap-y-0.5">
                        <div className="flex min-w-0 items-start gap-1.5 font-mono font-medium wrap-anywhere text-[var(--theme-text-primary)]">
                          <Wrench
                            size={13}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-[var(--theme-text-secondary)]"
                          />
                          {tool.name}
                        </div>
                        {tool.description && (
                          <p className="w-full wrap-anywhere leading-relaxed text-[var(--theme-text-secondary)] @min-[30rem]/mcp-tools:order-last @min-[30rem]/mcp-tools:text-micro">
                            {tool.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 @min-[30rem]/mcp-tools:contents">
                          <span
                            className={`rounded px-1.5 py-0.5 text-nano font-semibold wrap-anywhere ${
                              isAutoApproved
                                ? 'bg-[var(--theme-text-success)]/10 text-[var(--theme-text-success)]'
                                : 'bg-[var(--theme-text-warning)]/10 text-[var(--theme-text-warning)]'
                            }`}
                          >
                            {isAutoApproved ? t('settingsMcpAutoApproveEnabled') : t('settingsMcpAutoApproveDisabled')}
                          </span>
                          {tool.inputSchema && (
                            <button
                              type="button"
                              onClick={() => toggleSchemaTool(tool.name)}
                              aria-expanded={showSchema}
                              title={t('settingsMcpToggleSchema')}
                              className={`${SETTINGS_OUTLINE_BUTTON_CLASS} ml-auto shrink-0 pointer-coarse:min-h-11`}
                            >
                              {showSchema ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                              <span>JSON Schema</span>
                            </button>
                          )}
                        </div>
                      </div>
                      {showSchema && tool.inputSchema && <McpToolSchemaView inputSchema={tool.inputSchema} />}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
