import React, { type MouseEvent } from 'react';
import type { File as GeminiFile } from '@google/genai';
import { CheckCheck, Clock, Copy, Loader2, Trash2 } from 'lucide-react';
import { FileNameLabel } from '@/components/shared/FileNameLabel';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { formatFileSize } from '@/utils/file/fileSize';
import { getFileDisplayMeta } from '@/utils/file/fileDisplayStyles';

export interface CloudFilesTableProps {
  files: GeminiFile[];
  selectedFileNames: Set<string>;
  allFilteredSelected: boolean;
  onSelectAllToggle: () => void;
  onToggleSelectFile: (fileName: string) => void;
  onRowDoubleClick: (file: GeminiFile) => void;
  onCopyId: (name: string, event?: MouseEvent) => void;
  copiedFileName: string | null;
  onSetFileToDelete: (file: GeminiFile) => void;
}

const getRemainingHours = (expirationTime?: string | number): number | null => {
  if (!expirationTime) return null;
  const timestamp = typeof expirationTime === 'number' ? expirationTime : Date.parse(expirationTime);
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, Math.ceil((timestamp - Date.now()) / (1000 * 60 * 60)));
};

const CHECKBOX_CLASS =
  'size-3.5 cursor-pointer accent-[var(--theme-bg-accent)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]';

export const CloudFilesTable: React.FC<CloudFilesTableProps> = ({
  files,
  selectedFileNames,
  allFilteredSelected,
  onSelectAllToggle,
  onToggleSelectFile,
  onRowDoubleClick,
  onCopyId,
  copiedFileName,
  onSetFileToDelete,
}) => {
  const { t } = useI18n();

  return (
    <div className="@container/cloud-files w-full min-w-0 overflow-hidden rounded-xl border border-[var(--theme-border-secondary)]">
      <table className="w-full table-fixed border-collapse text-left text-xs">
        <thead className="border-b border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/60 text-[var(--theme-text-secondary)]">
          <tr>
            <th scope="col" className="w-9 text-center sm:w-10">
              <label className="grid min-h-9 cursor-pointer place-items-center">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={onSelectAllToggle}
                  aria-label={t('librarySelectAll')}
                  className={CHECKBOX_CLASS}
                />
              </label>
            </th>
            <th scope="col" className="py-2 pr-1 font-semibold">
              {t('cloudFilesColName')}
            </th>
            <th scope="col" className="hidden w-28 px-2 py-2 font-semibold @min-[42rem]/cloud-files:table-cell">
              {t('cloudFilesColStatus')}
            </th>
            <th scope="col" className="hidden w-28 px-2 py-2 font-semibold @min-[42rem]/cloud-files:table-cell">
              {t('cloudFilesColExpires')}
            </th>
            <th
              scope="col"
              className="hidden w-20 px-2 py-2 text-right font-semibold @min-[42rem]/cloud-files:table-cell"
            >
              {t('cloudFilesColSize')}
            </th>
            <th scope="col" className="w-11 text-center">
              <span className="sr-only">{t('cloudFilesColActions')}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--theme-border-secondary)]">
          {files.map((file) => {
            const fileName = file.name ?? '';
            const displayName = file.displayName || fileName;
            const isSelected = selectedFileNames.has(fileName);
            const hoursLeft = getRemainingHours(file.expirationTime);
            const duration = file.videoMetadata?.videoDuration;
            const { Icon, colorClass } = getFileDisplayMeta({ type: file.mimeType, name: displayName });
            const state = file.state || 'FAILED';
            const stateColor =
              state === 'ACTIVE'
                ? 'bg-[var(--theme-text-success)]/10 text-[var(--theme-text-success)]'
                : state === 'PROCESSING'
                  ? 'bg-[var(--theme-bg-accent)]/10 text-[var(--theme-text-link)]'
                  : 'bg-[var(--theme-text-danger)]/10 text-[var(--theme-text-danger)]';
            const status = (
              <span
                className={`inline-flex max-w-full items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-tight ${stateColor}`}
              >
                {state === 'PROCESSING' && <Loader2 size={10} aria-hidden="true" className="shrink-0 animate-spin" />}
                <span className="min-w-0 [overflow-wrap:anywhere]">{state}</span>
              </span>
            );
            const expiry =
              hoursLeft === null ? (
                '—'
              ) : (
                <span
                  className={`inline-flex items-center gap-1 ${hoursLeft === 0 ? 'text-[var(--theme-text-danger)]' : ''}`}
                >
                  <Clock size={12} aria-hidden="true" className="shrink-0" />
                  {hoursLeft === 0
                    ? t('cloudFilesExpired')
                    : interpolate(t('cloudFilesExpiresIn'), { hours: hoursLeft })}
                </span>
              );
            const size = formatFileSize(Number(file.sizeBytes) || 0);

            return (
              <tr
                key={fileName || file.uri}
                onClick={() => fileName && onToggleSelectFile(fileName)}
                onDoubleClick={() => onRowDoubleClick(file)}
                className={`cursor-pointer transition-colors ${
                  isSelected ? 'bg-[var(--theme-bg-accent)]/10' : 'hover:bg-[var(--theme-bg-tertiary)]/50'
                }`}
              >
                <td className="align-middle" onClick={(event) => event.stopPropagation()}>
                  <label className="grid min-h-10 cursor-pointer place-items-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!fileName}
                      onChange={() => onToggleSelectFile(fileName)}
                      aria-label={displayName}
                      className={CHECKBOX_CLASS}
                    />
                  </label>
                </td>
                <td className="min-w-0 py-2 pr-1">
                  <div className="flex min-w-0 items-start gap-2">
                    <Icon size={17} aria-hidden="true" className={`mt-0.5 shrink-0 ${colorClass}`} strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <FileNameLabel name={displayName} className="font-medium text-[var(--theme-text-primary)]" />
                      {(fileName || typeof duration === 'string') && (
                        <div className="flex min-w-0 items-center gap-1 text-[11px] text-[var(--theme-text-secondary)]">
                          {fileName && (
                            <>
                              <FileNameLabel name={fileName} className="font-mono" />
                              <button
                                type="button"
                                onClick={(event) => onCopyId(fileName, event)}
                                title={t('cloudFilesCopyId')}
                                aria-label={t('cloudFilesCopyId')}
                                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-link)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
                              >
                                {copiedFileName === fileName ? (
                                  <CheckCheck size={13} className="text-[var(--theme-text-success)]" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </>
                          )}
                          {typeof duration === 'string' && <span className="whitespace-nowrap">{duration}</span>}
                        </div>
                      )}
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--theme-text-secondary)] @min-[42rem]/cloud-files:hidden">
                        {status}
                        {hoursLeft !== null && expiry}
                        <span className="tabular-nums">{size}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="hidden px-2 py-2 @min-[42rem]/cloud-files:table-cell">{status}</td>
                <td className="hidden px-2 py-2 text-[11px] text-[var(--theme-text-secondary)] @min-[42rem]/cloud-files:table-cell">
                  {expiry}
                </td>
                <td className="hidden px-2 py-2 text-right text-[var(--theme-text-secondary)] tabular-nums @min-[42rem]/cloud-files:table-cell">
                  {size}
                </td>
                <td className="py-1 text-center">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSetFileToDelete(file);
                    }}
                    disabled={!fileName}
                    title={t('cloudFilesDelete')}
                    aria-label={t('cloudFilesDelete')}
                    className="inline-grid size-9 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-text-danger)]/10 hover:text-[var(--theme-text-danger)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
