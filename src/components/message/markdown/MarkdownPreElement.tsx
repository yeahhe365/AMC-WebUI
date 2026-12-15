import React, { Suspense, useContext, type RefObject } from 'react';
import { MarkdownCodeTail, MarkdownSourceOffset } from './MarkdownComponentsContext';
import type { UploadedFile } from '@/types';
import { extractTextFromNode, findCodeElement } from '@/utils/format/reactNodeText';
import { lazyNamedComponent, loadNamedComponent } from '@/utils/lazyNamedComponent';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { CodeBlock } from '@/components/message/blocks/CodeBlock';
import { CodeExecutionBlock } from '@/components/message/blocks/CodeExecutionBlock';
import { DeferredDiagramBlock } from '@/components/message/blocks/DeferredDiagramBlock';
import type { MarkdownHandlers, MarkdownPreProps, MarkdownRendererProps } from './markdownTypes';

const loadMermaidBlock = () =>
  loadNamedComponent(() => import('@/components/message/blocks/MermaidBlock'), 'MermaidBlock');
const loadGraphvizBlock = () =>
  loadNamedComponent(() => import('@/components/message/blocks/GraphvizBlock'), 'GraphvizBlock');
const OpenUiAnswerBlock = lazyNamedComponent(
  () => import('@/components/message/blocks/OpenUiAnswerBlock'),
  'OpenUiAnswerBlock',
);

interface MarkdownPreElementProps extends MarkdownPreProps {
  files?: UploadedFile[];
  messageId?: string;
  expandCodeBlocksByDefault: boolean;
  isInteractive: boolean;
  isLoading: boolean;
  liveArtifactFontSize?: number;
  themeId: string;
  allowOpenUi?: boolean;
  hasPendingCodeExecution?: boolean;
  isMermaidRenderingEnabled: boolean;
  isGraphvizRenderingEnabled: boolean;
  diagramLoadMode?: 'deferred' | 'eager';
  diagramRenderDelayMs?: number;
  previewLabel: string;
  handlersRef: RefObject<MarkdownHandlers>;
  onLiveArtifactFollowUp?: MarkdownRendererProps['onLiveArtifactFollowUp'];
}

export const MarkdownPreElement: React.FC<MarkdownPreElementProps> = ({
  children,
  node,
  files,
  messageId,
  expandCodeBlocksByDefault,
  isInteractive,
  isLoading,
  liveArtifactFontSize,
  themeId,
  allowOpenUi,
  hasPendingCodeExecution = false,
  isMermaidRenderingEnabled,
  isGraphvizRenderingEnabled,
  diagramLoadMode = 'deferred',
  diagramRenderDelayMs = diagramLoadMode === 'eager' ? 0 : 500,
  previewLabel,
  handlersRef,
  onLiveArtifactFollowUp,
  ...rest
}) => {
  const tail = useContext(MarkdownCodeTail);
  let codeChildren = children;
  if (
    tail &&
    tail.offset === node?.position?.start?.offset &&
    React.isValidElement<React.ComponentProps<'code'>>(children)
  ) {
    const tokens = children.props.children;
    codeChildren = React.cloneElement(children, {
      children: Array.isArray(tokens) ? [...tokens, tail.text] : [tokens, tail.text],
    });
  }
  const codeElement = findCodeElement(codeChildren);
  const codeClassName = codeElement?.props.className || '';
  const codeContent = codeElement?.props.children;

  const langMatch = codeClassName.match(/language-(\S+)/);
  const language = langMatch ? langMatch[1] : '';
  const isGraphviz = language === 'graphviz' || language === 'dot';

  const isServerCodeExecution = typeof rest.className === 'string' && rest.className.includes('code-exec-code');

  const sourceOffset = useContext(MarkdownSourceOffset);
  const cacheKey = messageId ? `${messageId}:${sourceOffset + (node?.position?.start?.offset ?? 0)}` : undefined;

  const codeBlock = (
    <CodeBlock
      {...rest}
      files={files}
      messageId={messageId}
      cacheKey={cacheKey}
      className={codeClassName}
      onOpenHtmlPreview={(payload, options) => handlersRef.current?.onOpenHtmlPreview(payload, options)}
      onImageClick={(file) => handlersRef.current?.onImageClick(file)}
      expandCodeBlocksByDefault={expandCodeBlocksByDefault}
      showPreviewControls={isInteractive}
      isLoading={isLoading}
      onOpenSidePanel={(content) => handlersRef.current?.onOpenSidePanel(content)}
      disableRun={isServerCodeExecution}
    >
      {codeElement || codeChildren}
    </CodeBlock>
  );

  if (isServerCodeExecution) {
    return <CodeExecutionBlock isRunning={hasPendingCodeExecution}>{codeBlock}</CodeExecutionBlock>;
  }

  if (allowOpenUi && language.toLowerCase() === OPEN_UI_FENCE_LANGUAGE) {
    return (
      <ErrorBoundary fallback={codeBlock}>
        <Suspense fallback={<div data-export-pending="true" />}>
          <OpenUiAnswerBlock
            key={cacheKey}
            cacheKey={cacheKey}
            code={extractTextFromNode(codeContent)}
            isLoading={isLoading}
            isInteractive={isInteractive}
            baseFontSize={liveArtifactFontSize}
            onFollowUp={onLiveArtifactFollowUp}
            fallback={codeBlock}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (isMermaidRenderingEnabled && language === 'mermaid') {
    return (
      <DeferredDiagramBlock
        label={`Mermaid ${previewLabel}`}
        load={loadMermaidBlock}
        componentProps={{
          code: extractTextFromNode(codeContent),
          onImageClick: (file) => handlersRef.current?.onImageClick(file),
          isLoading,
          renderDelayMs: diagramRenderDelayMs,
          themeId,
          onOpenSidePanel: (content) => handlersRef.current?.onOpenSidePanel(content),
        }}
        eager={diagramLoadMode === 'eager'}
      />
    );
  }

  if (isGraphvizRenderingEnabled && isGraphviz) {
    return (
      <DeferredDiagramBlock
        label={`Graphviz ${previewLabel}`}
        load={loadGraphvizBlock}
        componentProps={{
          code: extractTextFromNode(codeContent),
          onImageClick: (file) => handlersRef.current?.onImageClick(file),
          isLoading,
          renderDelayMs: diagramRenderDelayMs,
          themeId,
          onOpenSidePanel: (content) => handlersRef.current?.onOpenSidePanel(content),
        }}
        eager={diagramLoadMode === 'eager'}
      />
    );
  }

  return codeBlock;
};
