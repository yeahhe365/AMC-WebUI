import { useId, useMemo, useState, type ReactNode } from 'react';
import { Activity, ChevronDown, Loader2 } from 'lucide-react';
import type { Part } from '@google/genai';
import type { ChatMessage } from '@/types';
import type { McpToolPair } from '@/utils/chat/visibility';
import { formatDuration } from '@/utils/format/durationFormat';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { McpToolCallBlock, type McpToolCallStatus } from '@/components/mcp/McpToolCallBlock';
import { ContextUrls } from '@/components/message/grounded-response/ContextUrls';
import { SearchSources } from '@/components/message/grounded-response/SearchSources';
import { extractSearchQueries, extractSources } from '@/components/message/grounded-response/groundingSources';
import { getUrlContextItems, isUrlContextIssue } from '@/components/message/grounded-response/urlContext';
import { SETTINGS_SECTION_LABEL_CLASS } from '@/constants/designTokens';

interface MessageProcessProps {
  message: ChatMessage;
  thoughts: ReactNode;
  mcpPair?: Pick<McpToolPair, 'calls' | 'responses'>;
}

const getToolResponse = (responsePart: Part | undefined): Record<string, unknown> | undefined => {
  const response = responsePart?.functionResponse?.response;
  if (!response || typeof response !== 'object') return undefined;
  return response as Record<string, unknown>;
};

const getToolStatus = (responsePart: Part | undefined, isLoading: boolean): McpToolCallStatus => {
  if (!responsePart) return isLoading ? 'invoking' : 'cancelled';
  const response = getToolResponse(responsePart);
  const nestedResult = response?.result;
  const result = nestedResult && typeof nestedResult === 'object' ? (nestedResult as Record<string, unknown>) : null;
  return response?.error !== undefined ||
    response?.isError === true ||
    response?.status === 'error' ||
    result?.error !== undefined ||
    result?.isError === true ||
    result?.status === 'error'
    ? 'error'
    : 'success';
};

export function MessageProcess({ message, thoughts, mcpPair }: MessageProcessProps) {
  const { t } = useI18n();
  const detailsId = useId();
  const [userExpanded, setUserExpanded] = useState<boolean>();
  const isLoading = Boolean(message.isLoading);
  const expanded = userExpanded ?? isLoading;
  const { groundingMetadata, urlContextMetadata } = message;

  const { queries, sources } = useMemo(
    () => ({ queries: extractSearchQueries(groundingMetadata), sources: extractSources(groundingMetadata) }),
    [groundingMetadata],
  );
  const urls = useMemo(() => getUrlContextItems(urlContextMetadata), [urlContextMetadata]);
  const hasUrlIssues = urls.some(isUrlContextIssue);
  const hasOtherUrls = urls.some((item) => !isUrlContextIssue(item));
  const tools = useMemo(
    () =>
      mcpPair?.calls.map((call, index) => ({
        call,
        responsePart: mcpPair.responses[index],
        status: getToolStatus(mcpPair.responses[index], isLoading),
      })) ?? [],
    [isLoading, mcpPair],
  );

  const labels = [
    thoughts && t('thinkingProcess'),
    queries.length > 0
      ? interpolate(t('messageProcessQueryCount'), { count: queries.length })
      : sources.length > 0 && interpolate(t('messageProcessSourceCount'), { count: sources.length }),
    urls.length > 0 && interpolate(t('messageProcessUrlCount'), { count: urls.length }),
    tools.length > 0 && interpolate(t('messageProcessToolCount'), { count: tools.length }),
  ].filter(Boolean);
  if (labels.length === 0) return null;

  const canExpand =
    Boolean(thoughts) ||
    queries.length > 0 ||
    sources.length > 0 ||
    hasOtherUrls ||
    tools.some(({ status }) => status === 'success');
  const start = message.generationStartTime ? new Date(message.generationStartTime).getTime() : NaN;
  const end = message.generationEndTime ? new Date(message.generationEndTime).getTime() : NaN;
  const duration = !isLoading && end >= start ? formatDuration(Math.round((end - start) / 1000)) : null;
  const label = labels.join(' · ');
  const icon = isLoading ? (
    <Loader2 size={14} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
  ) : (
    <Activity size={14} className="shrink-0" aria-hidden="true" />
  );
  const summary = (
    <>
      {icon}
      <span className="min-w-0 truncate" title={label}>
        {label}
      </span>
      {duration && <span className="ml-auto shrink-0 tabular-nums text-[var(--theme-text-tertiary)]">{duration}</span>}
    </>
  );
  const summaryClass =
    'flex min-h-8 w-fit max-w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-xs font-medium text-[var(--theme-text-secondary)]';

  return (
    <section className="mb-2 min-w-0" data-message-process="">
      {canExpand ? (
        <button
          type="button"
          aria-controls={detailsId}
          aria-expanded={expanded}
          onClick={() => setUserExpanded(!expanded)}
          className={`${summaryClass} hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]`}
        >
          {summary}
          <ChevronDown size={13} className={`shrink-0 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      ) : (
        <div className={summaryClass}>{summary}</div>
      )}
      <div id={detailsId} className="ml-2 min-w-0 border-l border-[var(--theme-border-secondary)]/60 pl-3 empty:hidden">
        {thoughts && <div hidden={!expanded}>{thoughts}</div>}
        {tools.map(({ call, responsePart, status }, index) => (
          <div
            key={`${index}:${call.id ?? call.name}`}
            hidden={!expanded && status === 'success'}
            data-message-process-detail=""
          >
            <McpToolCallBlock call={call} responsePart={responsePart} status={status} />
          </div>
        ))}
        {queries.length > 0 && (
          <div className="space-y-1.5 py-1.5" hidden={!expanded} data-message-process-detail="">
            <h4 className={SETTINGS_SECTION_LABEL_CLASS}>{t('messageProcessQueries')}</h4>
            <ul className="grid gap-1 text-xs text-[var(--theme-text-secondary)] [overflow-wrap:anywhere]">
              {queries.map((query) => (
                <li key={query}>{query}</li>
              ))}
            </ul>
          </div>
        )}
        {sources.length > 0 && (
          <div hidden={!expanded} data-message-process-detail="">
            <SearchSources sources={sources} />
          </div>
        )}
        {hasOtherUrls && (
          <div hidden={!expanded} data-message-process-detail="">
            <ContextUrls metadata={urlContextMetadata} entries="regular" />
          </div>
        )}
        {hasUrlIssues && <ContextUrls metadata={urlContextMetadata} entries="issues" />}
      </div>
    </section>
  );
}
