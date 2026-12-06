import React, { type FormEvent } from 'react';
import { AlertCircle, Check, Loader2, Plus, X } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';

export interface CloudFilesDirectInputProps {
  directInputId: string;
  setDirectInputId: (val: string) => void;
  isAddingDirect: boolean;
  directAddError: string | null;
  directAddSuccess: string | null;
  onSubmit: (e?: FormEvent) => void;
}

export const CloudFilesDirectInput: React.FC<CloudFilesDirectInputProps> = ({
  directInputId,
  setDirectInputId,
  isAddingDirect,
  directAddError,
  directAddSuccess,
  onSubmit,
}) => {
  const { t } = useI18n();

  return (
    <div className="shrink-0 border-b border-[var(--theme-border-secondary)] px-3 py-2 sm:px-4">
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            value={directInputId}
            onChange={(event) => setDirectInputId(event.target.value)}
            placeholder={t('cloudFilesInputPlaceholder')}
            aria-label={t('cloudFilesInputPlaceholder')}
            title="files/… · gs://…"
            className="h-9 w-full rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] px-3 text-xs text-[var(--theme-text-primary)] placeholder:text-[var(--theme-text-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] data-[filled=true]:pr-8"
            data-filled={!!directInputId}
          />
          {directInputId && (
            <button
              type="button"
              onClick={() => setDirectInputId('')}
              aria-label={t('clear')}
              className="absolute inset-y-0 right-0 grid w-8 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)]"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          type="submit"
          disabled={!directInputId.trim() || isAddingDirect}
          className="inline-flex min-h-9 max-w-[52%] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--theme-bg-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--theme-text-accent)] transition-colors hover:bg-[var(--theme-bg-accent-hover)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50 sm:px-3"
        >
          {isAddingDirect ? (
            <Loader2 size={13} className="shrink-0 animate-spin" />
          ) : (
            <Plus size={13} className="shrink-0" />
          )}
          <span>{t('cloudFilesVerifyAdd')}</span>
        </button>
      </form>

      {directAddError && (
        <p className="text-xs text-rose-500 mt-1.5 flex items-center gap-1">
          <AlertCircle size={13} />
          <span>{directAddError}</span>
        </p>
      )}
      {directAddSuccess && (
        <p className="text-xs text-emerald-500 mt-1.5 flex items-center gap-1">
          <Check size={13} />
          <span>{directAddSuccess}</span>
        </p>
      )}
    </div>
  );
};
