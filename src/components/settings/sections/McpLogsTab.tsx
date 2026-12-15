import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, RefreshCw } from 'lucide-react';
import { fetchMcpLogs, type McpLogEntry } from '@/services/api/mcpApi';
import type { McpServerConfig } from '@/types';
import { copyTextToClipboard } from '@/utils/clipboard';
import { toastError, toastSuccess } from '@/stores/toastStore';
import { SETTINGS_OUTLINE_BUTTON_CLASS } from '@/constants/buttonClasses';

interface McpLogsTabProps {
  server: McpServerConfig;
  t: (key: string) => string;
}

export const McpLogsTab: React.FC<McpLogsTabProps> = ({ server, t }) => {
  const [logs, setLogs] = useState<McpLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const serverIdRef = useRef(server.id);
  serverIdRef.current = server.id;

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (signal?.aborted) return;
      setLoading(true);
      try {
        const result = await fetchMcpLogs({ ...server, id: serverIdRef.current }, signal);
        if (!signal?.aborted) setLogs(result.logs);
      } catch (logsError) {
        if ((logsError as Error)?.name === 'AbortError') return;
        // keep previous logs on error
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [server],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void load();
      }
    }, 30000);
    const handleVisibilityChange = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      controller.abort();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [load]);

  const handleCopy = async () => {
    const text = logs.map((entry) => `[${entry.level}] ${entry.message}`).join('\n');
    if (await copyTextToClipboard(text)) toastSuccess(t('thirdPartyToastCopied'));
    else toastError(t('filePreviewCopyFailed'));
  };

  const levelBadgeClass = (level: string) => {
    if (level === 'error') return 'bg-[var(--theme-bg-danger)]/10 text-[var(--theme-text-danger)]';
    if (level === 'warn' || level === 'stderr') return 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-warning)]';
    if (level === 'debug') return 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-tertiary)]';
    return 'bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-secondary)]';
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className={`${SETTINGS_OUTLINE_BUTTON_CLASS} pointer-coarse:min-h-11`}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : undefined} />
          {t('settingsMcpLogsRefresh') === 'settingsMcpLogsRefresh' ? 'Refresh' : t('settingsMcpLogsRefresh')}
        </button>
        <button
          type="button"
          onClick={handleCopy}
          disabled={!logs.length}
          className={`${SETTINGS_OUTLINE_BUTTON_CLASS} pointer-coarse:min-h-11`}
        >
          <Copy size={12} />
          {t('settingsMcpLogsCopy') === 'settingsMcpLogsCopy' ? 'Copy' : t('settingsMcpLogsCopy')}
        </button>
      </div>
      <div className="custom-scrollbar max-h-[200px] overflow-auto font-mono text-xs divide-y rounded-lg border border-[var(--theme-border-secondary)] divide-[var(--theme-border-secondary)]">
        {logs.length === 0 ? (
          <div className="px-2 py-6 text-center text-[var(--theme-text-tertiary)]">
            {t('settingsMcpLogsEmpty') === 'settingsMcpLogsEmpty' ? 'No logs' : t('settingsMcpLogsEmpty')}
          </div>
        ) : (
          logs.map((entry, index) => (
            <div key={`${entry.timestamp}-${index}`} className="px-2 py-1">
              <span className={`px-1 rounded text-nano ${levelBadgeClass(entry.level)}`}>{entry.level}</span>{' '}
              {entry.message}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
