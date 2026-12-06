import React, { useEffect, useId, useMemo, useState, useCallback, forwardRef } from 'react';
import { TableVirtuoso, type TableComponents } from 'react-virtuoso';
import type { UploadedFile } from '@/types';
import * as XLSX from 'xlsx';
import { copyTextToClipboard } from '@/utils/clipboard';
import { GoogleSpinner } from '@/components/icons/GoogleSpinner';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import {
  AlertCircle,
  FileSpreadsheet,
  Search,
  Table,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  ChevronDown,
} from 'lucide-react';

interface SpreadsheetViewerProps {
  file: UploadedFile;
}

const parseNumericCell = (value: unknown): number => {
  if (typeof value === 'number') return value;
  const cleaned = String(value)
    .replace(/[%$¥,]/g, '')
    .trim();
  const parsed = Number(cleaned);
  return Number.isNaN(parsed) ? NaN : parsed;
};

export const SpreadsheetViewer: React.FC<SpreadsheetViewerProps> = ({ file }) => {
  const { t } = useI18n();
  const sheetPickerId = useId();
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [activeSheetName, setActiveSheetName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [isCopiedCsv, setIsCopiedCsv] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    setSearchQuery('');
    setSortCol(null);

    const loadWorkbook = async () => {
      try {
        let buffer: ArrayBuffer | null = null;
        if (file.rawFile instanceof Blob) {
          buffer = await file.rawFile.arrayBuffer();
        } else if (file.dataUrl) {
          const response = await fetch(file.dataUrl);
          buffer = await response.arrayBuffer();
        }

        if (!buffer) {
          throw new Error('No data available for spreadsheet preview.');
        }

        if (cancelled) return;

        const wb = XLSX.read(buffer, { type: 'array' });
        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          throw new Error('Spreadsheet contains no sheets.');
        }

        if (!cancelled) {
          setWorkbook(wb);
          setActiveSheetName(wb.SheetNames[0]);
          setIsLoading(false);
        }
      } catch (parseError) {
        if (!cancelled) {
          setError(parseError instanceof Error ? parseError.message : 'Failed to parse spreadsheet file.');
          setIsLoading(false);
        }
      }
    };

    void loadWorkbook();

    return () => {
      cancelled = true;
    };
  }, [file]);

  const rawRows = useMemo(() => {
    if (!workbook || !activeSheetName) return [];
    const sheet = workbook.Sheets[activeSheetName];
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });
  }, [workbook, activeSheetName]);

  const maxCols = useMemo(() => {
    return rawRows.reduce((max, row) => Math.max(max, row.length), 0);
  }, [rawRows]);

  const headerRow = useMemo(() => rawRows[0] || [], [rawRows]);
  const bodyRows = useMemo(() => rawRows.slice(1), [rawRows]);

  const handleSort = useCallback(
    (colIdx: number) => {
      if (sortCol === colIdx) {
        if (sortAsc) {
          setSortAsc(false);
        } else {
          setSortCol(null);
          setSortAsc(true);
        }
      } else {
        setSortCol(colIdx);
        setSortAsc(true);
      }
    },
    [sortCol, sortAsc],
  );

  const sortedBodyRows = useMemo(() => {
    if (sortCol === null) return bodyRows;
    return [...bodyRows].sort((firstRow, secondRow) => {
      const firstCellValue = firstRow[sortCol];
      const secondCellValue = secondRow[sortCol];
      if (firstCellValue === secondCellValue) return 0;
      if (firstCellValue === undefined || firstCellValue === null || firstCellValue === '') return 1;
      if (secondCellValue === undefined || secondCellValue === null || secondCellValue === '') return -1;

      const firstNumericValue = parseNumericCell(firstCellValue);
      const secondNumericValue = parseNumericCell(secondCellValue);

      if (!Number.isNaN(firstNumericValue) && !Number.isNaN(secondNumericValue)) {
        return sortAsc ? firstNumericValue - secondNumericValue : secondNumericValue - firstNumericValue;
      }

      const firstText = String(firstCellValue);
      const secondText = String(secondCellValue);
      return sortAsc ? firstText.localeCompare(secondText, 'zh-CN') : secondText.localeCompare(firstText, 'zh-CN');
    });
  }, [bodyRows, sortCol, sortAsc]);

  const filteredBodyRows = useMemo(() => {
    if (!searchQuery.trim()) return sortedBodyRows;
    const query = searchQuery.toLowerCase();
    return sortedBodyRows.filter((row) =>
      row.some((cell) => cell !== null && cell !== undefined && String(cell).toLowerCase().includes(query)),
    );
  }, [sortedBodyRows, searchQuery]);

  const handleCopyAsCsv = useCallback(async () => {
    if (!workbook || !activeSheetName) return;
    const sheet = workbook.Sheets[activeSheetName];
    if (!sheet) return;
    const csv = XLSX.utils.sheet_to_csv(sheet);
    try {
      await copyTextToClipboard(csv);
      setIsCopiedCsv(true);
      setTimeout(() => setIsCopiedCsv(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  }, [workbook, activeSheetName]);

  // Column letters generator: A, B, C... Z, AA, AB...
  const getColLabel = (index: number) => {
    let label = '';
    let columnNumber = index;
    while (columnNumber >= 0) {
      label = String.fromCharCode((columnNumber % 26) + 65) + label;
      columnNumber = Math.floor(columnNumber / 26) - 1;
    }
    return label;
  };

  const renderCellContent = useCallback(
    (val: string | number | boolean | null | undefined) => {
      if (val === null || val === undefined || val === '') return '';
      const text = String(val);
      if (!searchQuery.trim()) return text;

      const query = searchQuery.toLowerCase();
      const lower = text.toLowerCase();
      const matchIndex = lower.indexOf(query);
      if (matchIndex === -1) return text;

      const before = text.slice(0, matchIndex);
      const match = text.slice(matchIndex, matchIndex + query.length);
      const after = text.slice(matchIndex + query.length);

      return (
        <>
          {before}
          <mark className="bg-amber-300 text-amber-950 font-bold px-0.5 rounded-xs">{match}</mark>
          {after}
        </>
      );
    },
    [searchQuery],
  );

  const virtuosoComponents: TableComponents<(string | number | boolean | null)[]> = useMemo(
    () => ({
      Table: ({ style, ...props }) => (
        <table
          {...props}
          style={{ ...style, width: '100%', borderCollapse: 'collapse' }}
          className="w-full border-collapse text-xs font-sans text-left"
        />
      ),
      TableHead: forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>((props, ref) => (
        <thead {...props} ref={ref} className="sticky top-0 bg-[var(--theme-bg-secondary)] shadow-xs z-10" />
      )),
      TableRow: (props) => (
        <tr
          {...props}
          className="border-b border-[var(--theme-border-secondary)]/40 hover:bg-[var(--theme-bg-secondary)]/50 even:bg-[var(--theme-bg-secondary)]/15 transition-colors"
        />
      ),
    }),
    [],
  );

  const fixedHeaderContent = useCallback(() => {
    return (
      <>
        <tr className="border-b border-[var(--theme-border-secondary)] text-[var(--theme-text-tertiary)] font-mono text-[11px]">
          <th className="w-12 min-w-12 px-2 py-1 text-center bg-[var(--theme-bg-tertiary)]/50 border-r border-[var(--theme-border-secondary)] font-normal select-none">
            #
          </th>
          {Array.from({ length: maxCols }).map((_, colIdx) => {
            const isSorted = sortCol === colIdx;
            return (
              <th
                key={colIdx}
                onClick={() => handleSort(colIdx)}
                className="px-3 py-1 border-r border-[var(--theme-border-secondary)] font-normal text-center select-none bg-[var(--theme-bg-tertiary)]/20 hover:bg-[var(--theme-bg-tertiary)]/50 cursor-pointer transition-colors group min-w-[120px]"
                title={interpolate(t('spreadsheetSortByColumn'), { column: getColLabel(colIdx) })}
              >
                <div className="flex items-center justify-center gap-1">
                  <span>{getColLabel(colIdx)}</span>
                  {isSorted ? (
                    sortAsc ? (
                      <ArrowUp size={11} className="text-[var(--theme-text-accent)]" />
                    ) : (
                      <ArrowDown size={11} className="text-[var(--theme-text-accent)]" />
                    )
                  ) : (
                    <ArrowUpDown size={10} className="opacity-0 group-hover:opacity-40 transition-opacity" />
                  )}
                </div>
              </th>
            );
          })}
        </tr>

        {headerRow.length > 0 && (
          <tr className="border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)]/90 font-semibold text-[var(--theme-text-primary)]">
            <th className="w-12 min-w-12 px-2 py-2 text-center bg-[var(--theme-bg-tertiary)]/40 border-r border-[var(--theme-border-secondary)] font-mono select-none text-[var(--theme-text-tertiary)] text-[11px]">
              1
            </th>
            {Array.from({ length: maxCols }).map((_, colIdx) => (
              <th
                key={colIdx}
                className="px-3.5 py-2 border-r border-[var(--theme-border-secondary)] whitespace-nowrap overflow-hidden text-ellipsis min-w-[120px] max-w-sm"
                title={headerRow[colIdx] !== undefined ? String(headerRow[colIdx]) : ''}
              >
                {headerRow[colIdx] !== undefined ? String(headerRow[colIdx]) : ''}
              </th>
            ))}
          </tr>
        )}
      </>
    );
  }, [maxCols, sortCol, sortAsc, headerRow, handleSort, t]);

  const itemContent = useCallback(
    (rowIdx: number, row: (string | number | boolean | null)[] | undefined) => {
      const actualRowNumber = rowIdx + 2;
      return (
        <>
          <td className="w-12 min-w-12 px-2 py-1.5 text-center bg-[var(--theme-bg-secondary)]/30 border-r border-[var(--theme-border-secondary)] font-mono text-[11px] text-[var(--theme-text-tertiary)] select-none">
            {actualRowNumber}
          </td>

          {Array.from({ length: maxCols }).map((_, colIdx) => {
            const cellVal = row?.[colIdx];
            return (
              <td
                key={colIdx}
                className="px-3.5 py-1.5 border-r border-[var(--theme-border-secondary)]/30 whitespace-nowrap overflow-hidden text-ellipsis min-w-[120px] max-w-sm font-mono text-xs text-[var(--theme-text-primary)]"
                title={cellVal !== undefined && cellVal !== null ? String(cellVal) : ''}
              >
                {renderCellContent(cellVal)}
              </td>
            );
          })}
        </>
      );
    },
    [maxCols, renderCellContent],
  );

  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-[var(--theme-text-secondary)] gap-3 bg-transparent">
        <GoogleSpinner size={36} />
        <p className="text-sm font-medium">{t('spreadsheetParsing')}</p>
      </div>
    );
  }

  if (error || !workbook) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[var(--theme-text-danger)] gap-3 bg-transparent">
        <AlertCircle size={44} />
        <p className="text-sm font-medium">{error || t('spreadsheetError')}</p>
      </div>
    );
  }

  const sheetCountLabel = interpolate(t('spreadsheetSheetCount'), { count: workbook.SheetNames.length });

  return (
    <div className="@container/spreadsheet flex h-full w-full min-w-0 flex-col bg-[var(--theme-bg-primary)] select-text">
      <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/70 px-3 py-2.5 backdrop-blur-sm @min-[41rem]/spreadsheet:px-4">
        <div className="flex w-full min-w-0 items-center gap-2 @min-[41rem]/spreadsheet:w-auto @min-[41rem]/spreadsheet:flex-1">
          <Table size={15} className="shrink-0 text-[var(--theme-text-secondary)]" />
          {workbook.SheetNames.length > 1 ? (
            <>
              <label
                htmlFor={sheetPickerId}
                className="shrink-0 text-xs font-medium text-[var(--theme-text-secondary)]"
              >
                {sheetCountLabel}
              </label>
              <div className="relative min-w-0 flex-1 @min-[41rem]/spreadsheet:max-w-80">
                <select
                  id={sheetPickerId}
                  value={activeSheetName}
                  title={activeSheetName}
                  onChange={(event) => {
                    setActiveSheetName(event.target.value);
                    setSearchQuery('');
                    setSortCol(null);
                  }}
                  className="block h-9 w-full cursor-pointer appearance-none truncate rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-2.5 pr-8 text-xs font-medium text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
                >
                  {workbook.SheetNames.map((sheetName) => (
                    <option key={sheetName} value={sheetName}>
                      {sheetName}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--theme-text-secondary)]"
                />
              </div>
            </>
          ) : (
            <span
              className="min-w-0 truncate text-xs font-medium text-[var(--theme-text-primary)]"
              title={activeSheetName}
            >
              {activeSheetName}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2.5 @min-[41rem]/spreadsheet:flex-none">
          <span className="hidden whitespace-nowrap font-mono text-xs text-[var(--theme-text-tertiary)] @min-[50rem]/spreadsheet:inline">
            {searchQuery.trim()
              ? interpolate(t('spreadsheetMatchedRows'), { count: filteredBodyRows.length, total: bodyRows.length })
              : interpolate(t('spreadsheetDimensions'), { rows: bodyRows.length, cols: maxCols })}
          </span>

          <div className="relative flex min-w-0 flex-1 items-center @min-[41rem]/spreadsheet:w-44">
            <Search size={14} className="absolute left-2.5 text-[var(--theme-text-tertiary)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t('spreadsheetSearchPlaceholder')}
              aria-label={t('spreadsheetSearchPlaceholder')}
              className="h-9 w-full min-w-0 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] pl-8 pr-7 text-xs text-[var(--theme-text-primary)] transition-all placeholder:text-[var(--theme-text-tertiary)] focus:outline-none focus:ring-1 focus:ring-[var(--theme-border-focus)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] cursor-pointer"
                title={t('spreadsheetClearSearch')}
              >
                <X size={12} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyAsCsv}
            className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--theme-border-secondary)] px-2.5 text-xs text-[var(--theme-text-secondary)] transition-colors select-none hover:bg-[var(--theme-bg-secondary)]"
            title={t('exportToCSV')}
          >
            {isCopiedCsv ? <Check size={13} className="text-green-500" /> : <Copy size={13} />}
            <span className="hidden @min-[41rem]/spreadsheet:inline">
              {isCopiedCsv ? t('spreadsheetCopied') : t('spreadsheetCopyCsv')}
            </span>
          </button>
        </div>
      </div>

      <div className="flex-grow min-h-0 relative bg-[var(--theme-bg-primary)]">
        {rawRows.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-[var(--theme-text-tertiary)] gap-2">
            <FileSpreadsheet size={36} className="opacity-40" />
            <p className="text-sm">{t('spreadsheetEmpty')}</p>
          </div>
        ) : filteredBodyRows.length === 0 && searchQuery.trim() ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-[var(--theme-text-tertiary)] gap-2 p-6">
            <Search size={32} className="opacity-40" />
            <p className="text-sm">{interpolate(t('spreadsheetNoMatch'), { query: searchQuery })}</p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2 text-xs text-[var(--theme-text-accent)] hover:underline cursor-pointer"
            >
              {t('spreadsheetClearSearch')}
            </button>
          </div>
        ) : (
          <TableVirtuoso
            key={activeSheetName}
            style={{ height: '100%', width: '100%' }}
            className="custom-scrollbar"
            data={filteredBodyRows}
            initialItemCount={Math.min(50, filteredBodyRows.length)}
            components={virtuosoComponents}
            fixedHeaderContent={fixedHeaderContent}
            itemContent={itemContent}
          />
        )}
      </div>
    </div>
  );
};
