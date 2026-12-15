import { logService } from '@/services/logService';
import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, Download, FileSpreadsheet, FileText, Copy, Check } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { useWindowContext } from '@/contexts/WindowContext';
import { createManagedObjectUrl } from '@/services/objectUrlManager';
import { triggerDownload } from '@/utils/export/core';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/shared/DropdownMenu';
import { useCopyToClipboard } from '@/hooks/ui/useCopyToClipboard';
import { useHorizontalScroll } from '@/hooks/ui/useHorizontalScroll';
import { useFocusTrap } from '@/hooks/ui/useFocusTrap';
import { FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS } from '@/constants/focusClasses';
import { Z_INDEX_TABLE_FULLSCREEN } from '@/constants/layout';
import {
  MENU_ITEM_BUTTON_CLASS,
  MENU_ITEM_COMPACT_BUTTON_CLASS,
  MENU_ITEM_DEFAULT_STATE_CLASS,
} from '@/constants/menuClasses';

type HastElementLike = {
  properties?: Record<string, unknown>;
};

type TableBlockProps = React.TableHTMLAttributes<HTMLTableElement> & {
  node?: HastElementLike;
};

type TableChildProps = {
  children?: React.ReactNode;
  node?: HastElementLike;
};

const hasRawHtmlInlineStyle = (node?: HastElementLike): boolean => {
  return typeof node?.properties?.style === 'string' && node.properties.style.trim().length > 0;
};

const COPY_FEEDBACK_MS = 2000;
const FULLSCREEN_ACTION_CLASS = `inline-flex items-center justify-center p-1.5 pointer-coarse:size-11 rounded-lg bg-[var(--theme-bg-primary)] text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] shadow-sm border border-[var(--theme-border-secondary)] transition-colors ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`;

// OpenUI cells contain plain text, but their layout divs become paragraph
// breaks in Turndown. Keep each row on one line, including empty cells.
function comparisonMarkdown(table: HTMLTableElement): string {
  const rows = Array.from(table.rows, (row) => {
    const cells = Array.from(row.cells, (cell) =>
      (cell.textContent ?? '')
        .trim()
        .replace(/[\r\n]+/g, ' ')
        .replace(/[\\|`*_~<[\]]/g, '\\$&'),
    );
    return '| ' + cells.join(' | ') + ' |';
  });
  rows.splice(1, 0, '|' + ' --- |'.repeat(table.rows[0].cells.length));
  return rows.join('\n');
}

const hasInlineStyle = (node: React.ReactNode): boolean => {
  return React.Children.toArray(node).some((child) => {
    if (!React.isValidElement<TableChildProps>(child)) {
      return false;
    }

    return hasRawHtmlInlineStyle(child.props.node) || hasInlineStyle(child.props.children);
  });
};

export const TableBlock: React.FC<TableBlockProps> = ({ children, className, node, ...props }) => {
  const { t } = useI18n();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const { isCopied, copyToClipboard } = useCopyToClipboard(COPY_FEEDBACK_MS);
  const { document: targetDocument } = useWindowContext();
  const tableRef = useRef<HTMLTableElement>(null);
  const fullscreenRef = useRef<HTMLDivElement>(null);
  const fullscreenTriggerRef = useRef<HTMLButtonElement>(null);
  // Distinguishes "first mount" from "fullscreen just closed": on mount the
  // inline trigger is already focused/focusable but the effect would steal
  // focus from wherever the user is typing, so only refocus on the actual
  // fullscreen → inline transition edge.
  const wasFullscreenRef = useRef(false);

  useFocusTrap(fullscreenRef, isFullscreen, {
    document: targetDocument,
    restoreFocusTo: fullscreenTriggerRef.current,
  });

  // The inline trigger unmounts while the fullscreen portal is open, so the
  // focus-trap's saved element reference goes stale. When fullscreen closes,
  // refocus the freshly re-mounted trigger button.
  useEffect(() => {
    if (isFullscreen) {
      wasFullscreenRef.current = true;
      return undefined;
    }
    if (wasFullscreenRef.current) {
      wasFullscreenRef.current = false;
      fullscreenTriggerRef.current?.focus();
    }
    return undefined;
  }, [isFullscreen]);

  const toggleFullscreen = () => setIsFullscreen(!isFullscreen);

  useEffect(() => {
    if (!isFullscreen) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      if (targetDocument.querySelector('[role="menu"], [role="listbox"]')) return;
      setIsFullscreen(false);
    };

    targetDocument.addEventListener('keydown', handleKeyDown);
    return () => targetDocument.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, targetDocument]);

  const handleCopyMarkdown = async () => {
    const table = tableRef.current;
    if (!table) return;
    try {
      const html = table.outerHTML;
      // GFM has no syntax for merged cells; turndown expands them into empty
      // placeholders and the structure is lost. Fall back to raw HTML so a copy
      // always round-trips the actual table content.
      if (table.querySelector('[rowspan],[colspan]')) {
        await copyToClipboard({ plainText: html, html });
        return;
      }
      if (table.classList.contains('openui-comparison') && table.rows.length > 0) {
        await copyToClipboard({ plainText: comparisonMarkdown(table), html });
        return;
      }
      const { convertHtmlToMarkdown } = await import('@/utils/markdown/htmlToMarkdown');
      await copyToClipboard({ plainText: convertHtmlToMarkdown(html), html });
    } catch (clipboardError) {
      logService.error('Failed to copy markdown table', clipboardError);
    }
  };

  const handleDownloadCSV = () => {
    if (!tableRef.current) return;
    const rows = Array.from(tableRef.current.querySelectorAll('tr'));
    const csvContent = rows
      .map((row) => {
        const cells = Array.from(row.querySelectorAll('th, td'));
        return cells
          .map((cell) => {
            const text = (cell as HTMLElement).innerText || '';
            // Escape double quotes by doubling them
            return `"${text.replace(/"/g, '""')}"`;
          })
          .join(',');
      })
      .join('\n');

    // UTF-8 BOM so Excel detects the encoding and does not garble CJK text.
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = createManagedObjectUrl(blob);
    triggerDownload(url, `table-export-${Date.now()}.csv`);
  };

  const handleDownloadExcel = async () => {
    if (!tableRef.current) return;
    try {
      const { exportTableToExcel } = await import('@/utils/export/tableExcel');
      await exportTableToExcel(tableRef.current);
    } catch (excelExportError) {
      logService.error('Failed to export table to Excel', excelExportError);
    }
  };

  const isRichHtmlTable = hasRawHtmlInlineStyle(node) || hasInlineStyle(children);
  const isMarkdownTable = Boolean(node && !isRichHtmlTable);
  const { scrollRef, checkScroll, fadeClass, canScrollLeft, canScrollRight } = useHorizontalScroll(
    !isFullscreen && !isRichHtmlTable,
  );
  const hasHorizontalOverflow = !isRichHtmlTable && (canScrollLeft || canScrollRight);
  const tableClassName = [className, isRichHtmlTable ? 'rich-html-table' : 'text-left'].filter(Boolean).join(' ');
  const inlineContainerClassName = 'group/table my-4 w-full max-w-full';
  const inlineScrollClassName =
    'overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-[var(--theme-scrollbar-thumb)] scrollbar-track-transparent w-full';
  const fullscreenContainerClassName = isRichHtmlTable
    ? 'min-h-0 w-full max-w-6xl mx-auto markdown-body p-0 my-0 overflow-auto'
    : 'min-h-0 w-full max-w-6xl mx-auto bg-[var(--theme-bg-primary)] rounded-lg shadow-xl border border-[var(--theme-border-secondary)] markdown-body p-0 my-0 overflow-auto';

  const actionClass = isFullscreen
    ? FULLSCREEN_ACTION_CLASS
    : `p-1.5 rounded-md text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] hover:bg-[var(--theme-bg-tertiary)] transition-colors ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`;
  const iconSize = isFullscreen ? 16 : 14;
  const itemLayout = isFullscreen ? `${MENU_ITEM_BUTTON_CLASS} px-4 py-3 gap-3` : MENU_ITEM_COMPACT_BUTTON_CLASS;
  const itemClass = `${itemLayout} ${MENU_ITEM_DEFAULT_STATE_CLASS} max-sm:min-h-11! pointer-coarse:min-h-11!`;
  const downloadMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={`${actionClass} cursor-pointer`} title={t('download')} aria-label={t('tableDownloadAria')}>
          <Download size={iconSize} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        portalled={false}
        align="end"
        sideOffset={isFullscreen ? 8 : 4}
        className={isFullscreen ? 'w-48' : 'w-40'}
      >
        <DropdownMenuItem asChild onClick={handleDownloadCSV}>
          <button type="button" className={itemClass}>
            <FileText size={iconSize} className="text-[var(--theme-text-tertiary)]" />
            <span>{t('exportToCSV')}</span>
          </button>
        </DropdownMenuItem>
        <DropdownMenuItem asChild onClick={handleDownloadExcel}>
          <button type="button" className={itemClass}>
            <FileSpreadsheet size={iconSize} className="text-[var(--theme-text-success)]" />
            <span>{t('exportToExcel')}</span>
          </button>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  // When fullscreen, we use a portal and a specific layout.
  if (isFullscreen) {
    return createPortal(
      <div
        ref={fullscreenRef}
        data-table-fullscreen-overlay="true"
        role="dialog"
        aria-modal="true"
        aria-label={t('tableFullscreenAria')}
        className={`fixed inset-0 ${Z_INDEX_TABLE_FULLSCREEN} bg-[var(--theme-bg-secondary)] text-[var(--theme-text-primary)] p-4 sm:p-10 overflow-auto overscroll-contain flex flex-col items-center animate-in fade-in duration-200`}
      >
        <div className="mb-2 flex w-full max-w-6xl shrink-0 justify-end gap-2">
          <button
            onClick={handleCopyMarkdown}
            className={actionClass}
            title={isCopied ? t('copied') : t('tableCopyMarkdown')}
          >
            {isCopied ? <Check size={16} className="text-[var(--theme-text-success)]" /> : <Copy size={16} />}
          </button>

          {downloadMenu}

          <button onClick={toggleFullscreen} className={actionClass} title={t('tableExitFullscreen')}>
            <Minimize2 size={16} />
          </button>
        </div>

        <div
          tabIndex={0}
          className={`${fullscreenContainerClassName} ${FOCUS_VISIBLE_RING_PRIMARY_OFFSET_CLASS}`}
          data-rich-html-table-container={isRichHtmlTable || undefined}
        >
          <table ref={tableRef} className={tableClassName} {...props}>
            {children}
          </table>
        </div>
      </div>,
      targetDocument.body,
    );
  }

  return (
    <div
      className={inlineContainerClassName}
      data-rich-html-table-container={isRichHtmlTable || undefined}
      data-markdown-table={isMarkdownTable ? '' : undefined}
      data-table-actions-scope="true"
    >
      <div
        data-table-actions="true"
        className="relative z-10 mb-1 flex justify-end gap-1 opacity-0 pointer-events-none transition-opacity duration-200 group-hover/table:opacity-100 group-hover/table:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto"
      >
        <button
          onClick={handleCopyMarkdown}
          aria-label={t('tableCopyMarkdownAria')}
          className={actionClass}
          title={isCopied ? t('copied') : t('tableCopyMarkdown')}
        >
          {isCopied ? <Check size={14} className="text-[var(--theme-text-success)]" /> : <Copy size={14} />}
          {isMarkdownTable && (
            <span className="hidden truncate" data-table-copy-label="">
              {isCopied ? t('copied') : t('tableCopyMarkdown')}
            </span>
          )}
        </button>

        {downloadMenu}

        <button
          ref={fullscreenTriggerRef}
          onClick={toggleFullscreen}
          aria-label={t('tableFullscreenAria')}
          className={actionClass}
          title={t('htmlPreviewFullscreen')}
        >
          <Maximize2 size={14} />
        </button>
      </div>

      <div
        ref={isRichHtmlTable ? undefined : scrollRef}
        onScroll={isRichHtmlTable ? undefined : checkScroll}
        data-horizontal-scroll=""
        tabIndex={hasHorizontalOverflow ? 0 : undefined}
        data-table-overflow={hasHorizontalOverflow ? '' : undefined}
        className={`${inlineScrollClassName} ${isRichHtmlTable ? '' : fadeClass}`}
      >
        <table ref={tableRef} className={tableClassName} {...props}>
          {children}
        </table>
      </div>
    </div>
  );
};
