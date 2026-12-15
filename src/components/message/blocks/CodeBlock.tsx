import React from 'react';
import type { SideViewContent, UploadedFile } from '@/types';
import type { OpenHtmlPreviewHandler } from '@/utils/html-preview/previewPrivilege';
import { useCodeBlock } from '@/hooks/ui/useCodeBlock';
import { CodeHeader } from './parts/CodeHeader';
import { useCodeGutterSelection } from './parts/useCodeGutterSelection';
import { useCodeBlockPyodide } from './parts/useCodeBlockPyodide';
import { CodeBlockConsoleOutput } from './parts/CodeBlockConsoleOutput';
import { CodeBlockExpandOverlay } from './parts/CodeBlockExpandOverlay';
import { CodeBlockPre } from './parts/CodeBlockPre';

interface CodeBlockProps {
  children: React.ReactNode;
  cacheKey?: string;
  className?: string;
  onOpenHtmlPreview: OpenHtmlPreviewHandler;
  expandCodeBlocksByDefault: boolean;
  onOpenSidePanel: (content: SideViewContent) => void;
  showPreviewControls?: boolean;
  isLoading?: boolean;
  disableRun?: boolean;
  files?: UploadedFile[];
  messageId?: string;
  onImageClick?: (file: UploadedFile) => void;
}

export const CodeBlock: React.FC<CodeBlockProps> = (props) => {
  const {
    preRef,
    isExpanded,
    isOverflowing,
    isCopied,
    isDownloaded,
    isWrapped,
    finalLanguage,
    fenceFilename,
    lineCount,
    showPreview,
    handleToggleWrap,
    handleToggleExpand,
    handleCopy,
    handleOpenSide,
    handleOpenPreview,
    handleDownload,
    codeElement,
    resolvedCodeText,
    COLLAPSE_THRESHOLD_PX,
  } = useCodeBlock(props);

  const {
    canRun,
    isRunning,
    hasRun,
    output,
    error,
    generatedFiles,
    displayInlineImage,
    handleRun,
    clearOutput,
    resetState,
  } = useCodeBlockPyodide({
    finalLanguage,
    rawCode: resolvedCodeText,
    cacheKey: props.cacheKey,
    messageId: props.messageId,
    files: props.files,
    disableRun: props.disableRun,
  });

  const isInteractive = props.showPreviewControls ?? true;
  const showPreviewControls = isInteractive && showPreview;
  const { lineNumbers, handleLineMouseDown, handleLineMouseEnter } = useCodeGutterSelection({
    lineCount,
    preRef,
  });

  const bottomPaddingClass = isOverflowing ? (isExpanded ? '!pb-10' : '!pb-14') : '';
  const bottomPaddingPlainClass = isOverflowing ? (isExpanded ? 'pb-10' : 'pb-14') : '';

  return (
    <div className="group relative my-3 rounded-lg border border-[var(--theme-border-primary)] bg-[var(--theme-bg-code-block)] shadow-sm">
      <CodeHeader
        language={finalLanguage}
        filename={fenceFilename}
        lineCount={lineCount}
        showPreview={showPreviewControls}
        isOverflowing={isOverflowing}
        isExpanded={isExpanded}
        isCopied={isCopied}
        isDownloaded={isDownloaded}
        isWrapped={isWrapped}
        onToggleWrap={handleToggleWrap}
        onToggleExpand={handleToggleExpand}
        onCopy={handleCopy}
        onDownload={handleDownload}
        onOpenSide={handleOpenSide}
        onOpenPreview={handleOpenPreview}
        canRun={canRun}
        isRunning={isRunning}
        onRun={handleRun}
      />

      <div className="relative">
        <CodeBlockPre
          preRef={preRef}
          className={props.className}
          isWrapped={isWrapped}
          isExpanded={isExpanded}
          isOverflowing={isOverflowing}
          lineCount={lineCount}
          lineNumbers={lineNumbers}
          bottomPaddingClass={bottomPaddingClass}
          bottomPaddingPlainClass={bottomPaddingPlainClass}
          collapseThresholdPx={COLLAPSE_THRESHOLD_PX}
          codeElement={codeElement}
          onLineMouseDown={handleLineMouseDown}
          onLineMouseEnter={handleLineMouseEnter}
        >
          {props.children}
        </CodeBlockPre>

        <CodeBlockExpandOverlay
          isOverflowing={isOverflowing}
          isExpanded={isExpanded}
          onToggleExpand={handleToggleExpand}
        />
      </div>

      <CodeBlockConsoleOutput
        hasRun={hasRun}
        isRunning={isRunning}
        output={output}
        error={error}
        displayInlineImage={displayInlineImage}
        generatedFiles={generatedFiles}
        onReset={resetState}
        onClear={clearOutput}
      />
    </div>
  );
};
