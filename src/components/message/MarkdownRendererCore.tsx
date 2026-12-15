import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { logService } from '@/services/logService';
import { codeBlockPattern } from '@/utils/markdown/markdownCodeBlocks';
import { hasLikelyTexMathMarkdown } from '@/utils/markdown/markdownMathConfig';
import ReactMarkdown from 'react-markdown';
import { MarkdownCodeTail, MarkdownSourceOffset } from './markdown/MarkdownComponentsContext';
import { createStreamingSectionIndex, getCodePrefix, getOpenCodeOffset } from './markdown/streamingSections';
import { useProcessedMarkdown } from './markdown/useProcessedMarkdown';
import { useMarkdownComponents, MarkdownComponentsContext } from './markdown/useMarkdownComponents';
import type { MarkdownRendererCoreProps, MarkdownRendererProps } from './markdown/markdownTypes';

export type { MarkdownRendererCoreProps, MarkdownRendererProps };

const MarkdownSection = React.memo(ReactMarkdown);
const keepUrl = (url: string) => url;

function createPluginLoader<T>(load: () => Promise<T>) {
  let loaded: T | undefined;
  return {
    current: () => loaded,
    async load() {
      loaded = await load();
      return loaded;
    },
  };
}

const mathPlugin = createPluginLoader(() =>
  import('./mathMarkdownRendererLoader').then((module) => module.mathPlugins),
);
const highlightPlugin = createPluginLoader(() =>
  import('@/utils/markdown/highlightConfig').then((module) => module.highlightPlugins),
);

// Keep the Markdown tree mounted while optional plugins load, including OpenUI state and scroll anchors.
function useOptionalPlugins<T>(enabled: boolean, source: ReturnType<typeof createPluginLoader<T>>) {
  const [plugins, setPlugins] = useState<T | null | undefined>(source.current);
  useEffect(() => {
    if (!enabled || plugins !== undefined) return;
    let active = true;
    void source
      .load()
      .then((result) => {
        if (active) setPlugins(result);
      })
      .catch((error) => {
        logService.warn('Failed to load optional Markdown plugins', { error });
        if (active) setPlugins(null);
      });
    return () => {
      active = false;
    };
  }, [enabled, source, plugins]);
  return enabled ? plugins : null;
}

export const MarkdownRendererCore: React.FC<MarkdownRendererCoreProps> = React.memo(
  ({
    content,
    messageId,
    isLoading,
    onImageClick,
    onOpenHtmlPreview,
    onLiveArtifactFollowUp,
    expandCodeBlocksByDefault,
    isMermaidRenderingEnabled,
    isGraphvizRenderingEnabled,
    themeId,
    onOpenSidePanel,
    hideThinkingInContext,
    files,
    diagramLoadMode = 'deferred',
    diagramRenderDelayMs = diagramLoadMode === 'eager' ? 0 : 500,
    interactiveMode = 'enabled',
    contentPreNormalized = false,
    liveArtifactFontSize,
    allowOpenUi,
    hasPendingCodeExecution = false,
    remarkPlugins,
    rehypePlugins,
  }) => {
    const { t } = useI18n();
    const isInteractive = interactiveMode !== 'disabled';

    const handlersRef = useRef({ onImageClick, onOpenHtmlPreview, onOpenSidePanel });
    useEffect(() => {
      handlersRef.current = { onImageClick, onOpenHtmlPreview, onOpenSidePanel };
    }, [onImageClick, onOpenHtmlPreview, onOpenSidePanel]);

    const { components, contextValue } = useMarkdownComponents({
      handlersRef,
      onLiveArtifactFollowUp,
      isInteractive,
      messageId,
      files,
      isLoading,
      expandCodeBlocksByDefault,
      isMermaidRenderingEnabled,
      isGraphvizRenderingEnabled,
      themeId,
      diagramLoadMode,
      diagramRenderDelayMs,
      liveArtifactFontSize,
      allowOpenUi,
      hasPendingCodeExecution,
      previewLabel: t('preview'),
    });

    const { processedContent } = useProcessedMarkdown({
      content,
      contentPreNormalized,
      isLoading,
      hideThinkingInContext,
      thinkingRawProcessLabel: t('thinkingRawProcess'),
    });

    const needsMath = useMemo(
      () => processedContent.includes('$') && hasLikelyTexMathMarkdown(processedContent),
      [processedContent],
    );
    const needsHighlight = codeBlockPattern.test(processedContent) || /<pre[\s>]/i.test(processedContent);
    const math = useOptionalPlugins(needsMath, mathPlugin);
    const highlight = useOptionalPlugins(needsHighlight, highlightPlugin);
    const pending = math === undefined || highlight === undefined;
    // Retain section keys through completion, including the state of tables
    // and code blocks. History and previews can render in a single pass.
    const [sectionIndex] = useState(() => (isLoading ? createStreamingSectionIndex() : null));
    const plugins = useMemo(
      () => ({
        remarkPlugins: math ? [...math.remark, ...remarkPlugins] : remarkPlugins,
        rehypePlugins: [...rehypePlugins, ...(highlight ?? []), ...(math?.rehype ?? [])],
      }),
      [highlight, math, rehypePlugins, remarkPlugins],
    );
    const offsets = useMemo(() => sectionIndex?.(processedContent) ?? [0], [processedContent, sectionIndex]);
    const lastSection = processedContent.slice(offsets[offsets.length - 1]);
    // Math plugins can replace a fenced block with a formula instead of a <pre>.
    const prefix = isLoading && highlight && !needsMath ? getCodePrefix(lastSection) : '';
    const codeOffset = useMemo(() => getOpenCodeOffset(prefix), [prefix]);
    const markdown = useMemo(() => {
      const tail = lastSection.slice(prefix.length);
      const codeTail =
        codeOffset !== undefined && tail
          ? { offset: codeOffset, text: tail.endsWith('\n') ? tail : tail + '\n' }
          : null;
      return offsets.map((offset, index) => (
        <MarkdownSourceOffset.Provider key={offset} value={offset}>
          {index > 0 && '\n'}
          <MarkdownCodeTail.Provider value={index === offsets.length - 1 ? codeTail : null}>
            <MarkdownSection {...plugins} components={components} urlTransform={keepUrl}>
              {codeTail && index === offsets.length - 1 ? prefix : processedContent.slice(offset, offsets[index + 1])}
            </MarkdownSection>
          </MarkdownCodeTail.Provider>
        </MarkdownSourceOffset.Provider>
      ));
    }, [codeOffset, components, lastSection, offsets, plugins, prefix, processedContent]);

    return (
      <div className={isLoading ? 'is-loading' : ''} data-export-pending={pending ? 'true' : undefined}>
        <MarkdownComponentsContext.Provider value={contextValue}>{markdown}</MarkdownComponentsContext.Provider>
      </div>
    );
  },
);
