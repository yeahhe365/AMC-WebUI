import React, { useRef, useState } from 'react';
import { X, Plus, Trash2, Eye, EyeOff } from 'lucide-react';
import type { ThirdPartyApiProtocol, ThirdPartyConnection } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import {
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
  SMALL_ICON_DANGER_BUTTON_CLASS,
  SETTINGS_INLINE_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { Select } from '@/components/shared/Select';
import { Toggle } from '@/components/shared/Toggle';
import { Modal } from '@/components/shared/Modal';
import { isForwardedThirdPartyExtraHeader } from '../../../../../shared/thirdPartyExtraHeaders';
import { ProviderAvatar } from './ProviderAvatar';
import { ProviderImageUpload } from './ProviderImageUpload';

interface ProviderEditDialogProps {
  connection: ThirdPartyConnection;
  onClose: () => void;
  onSave: (updates: Partial<ThirdPartyConnection>) => void;
  onDelete?: () => void;
}

type HeaderRow = { id: string; name: string; value: string };

const HEADER_INPUT_CLASS = `block h-10 w-full min-w-0 rounded-lg border px-2.5 font-mono text-xs ${SETTINGS_INPUT_CLASS}`;

export const ProviderEditDialog: React.FC<ProviderEditDialogProps> = ({ connection, onClose, onSave, onDelete }) => {
  const { t } = useI18n();

  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(connection.name);
  const [notes, setNotes] = useState(connection.notes ?? '');
  const [icon, setIcon] = useState(connection.icon ?? '');
  const [protocol, setProtocol] = useState<ThirdPartyApiProtocol>(connection.protocol);
  const [baseUrl, setBaseUrl] = useState(connection.baseUrl ?? '');
  const [apiKey, setApiKey] = useState(connection.apiKey ?? '');
  const [showApiKey, setShowApiKey] = useState(false);
  const [authOptional, setAuthOptional] = useState(Boolean(connection.authOptional));
  const [headerRows, setHeaderRows] = useState<HeaderRow[]>(() =>
    Object.entries(connection.extraHeaders || {}).map(([headerKey, headerValue]) => ({
      id: headerKey,
      name: headerKey,
      value: headerValue,
    })),
  );

  const handleSave = () => {
    const nextHeaders: Record<string, string> = {};
    for (const row of headerRows) {
      const headerKey = row.name.trim();
      const headerValue = row.value.trim();
      if (headerKey) {
        nextHeaders[headerKey] = headerValue;
      }
    }

    onSave({
      name: name.trim() || connection.name,
      protocol,
      baseUrl: baseUrl.trim() || null,
      apiKey: apiKey.trim() || null,
      authOptional,
      extraHeaders: nextHeaders,
      icon: icon.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      initialFocusRef={nameRef}
      ariaLabelledBy="edit-provider-title"
      contentClassName="@container/provider-editor flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] p-4 shadow-2xl sm:px-5"
    >
      <div className="flex items-center justify-between border-b border-[var(--theme-border-secondary)]/40 pb-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <ProviderAvatar name={name || connection.name} templateId={connection.templateId} icon={icon} size={22} />
          <h3 id="edit-provider-title" className="text-base font-semibold text-[var(--theme-text-primary)]">
            {t('settingsEditProvider')}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2"
        >
          <X size={16} />
        </button>
      </div>

      <div className="custom-scrollbar grid min-h-0 min-w-0 flex-1 grid-cols-1 content-start items-start gap-3 overflow-y-auto overscroll-contain pr-1 sm:[@media(max-height:480px)]:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="edit-provider-name" className="block text-xs font-medium text-[var(--theme-text-secondary)]">
            {t('thirdPartyConnectionName')}
          </label>
          <input
            ref={nameRef}
            id="edit-provider-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={`h-10 w-full rounded-lg border px-3 text-sm ${SETTINGS_INPUT_CLASS}`}
          />
        </div>
        <Select
          id="edit-provider-protocol"
          label={t('thirdPartyConnectionProtocol')}
          labelContent={
            <span className="text-xs font-medium text-[var(--theme-text-secondary)]">
              {t('thirdPartyConnectionProtocol')}
            </span>
          }
          value={protocol}
          onChange={(event) => setProtocol(event.target.value as ThirdPartyApiProtocol)}
          triggerClassName="h-10"
        >
          <option value="openai-compatible">{t('thirdPartyProtocolOpenAI')}</option>
          <option value="openai-responses">{t('thirdPartyProtocolOpenAIResponses')}</option>
          <option value="anthropic">{t('thirdPartyProtocolAnthropic')}</option>
        </Select>
        <div className="space-y-1.5">
          <label
            htmlFor="edit-provider-baseurl"
            className="block text-xs font-medium text-[var(--theme-text-secondary)]"
          >
            {t('thirdPartyApiBaseUrl')}
          </label>
          <input
            id="edit-provider-baseurl"
            type="text"
            value={baseUrl}
            onChange={(event) => setBaseUrl(event.target.value)}
            className={`h-10 w-full rounded-lg border px-3 font-mono text-xs ${SETTINGS_INPUT_CLASS}`}
            placeholder="https://api.openai.com/v1"
            spellCheck={false}
          />
        </div>
        <div className="space-y-1.5">
          <label
            htmlFor="edit-provider-apikey"
            className="block text-xs font-medium text-[var(--theme-text-secondary)]"
          >
            {t('thirdPartyApiKey')}
          </label>
          <div className="relative">
            <input
              id="edit-provider-apikey"
              type={showApiKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              className={`h-10 w-full rounded-lg border pr-10 pl-3 font-mono text-xs ${SETTINGS_INPUT_CLASS}`}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => setShowApiKey((visible) => !visible)}
              aria-label={t(showApiKey ? 'thirdPartyHideKey' : 'thirdPartyShowKey')}
              className="absolute inset-y-0 right-1 my-auto grid size-8 cursor-pointer place-items-center rounded-md text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2"
            >
              {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/30 p-3 sm:[@media(max-height:480px)]:col-span-2">
          <div className="min-w-0">
            <div className="text-sm font-medium text-[var(--theme-text-primary)]">{t('thirdPartyAuthOptional')}</div>
            <div className="text-xs text-[var(--theme-text-secondary)] mt-0.5">{t('thirdPartyAuthOptionalHelp')}</div>
          </div>
          <Toggle
            checked={authOptional}
            onChange={() => setAuthOptional(!authOptional)}
            ariaLabel={t('thirdPartyAuthOptional')}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="edit-provider-notes" className="block text-xs font-medium text-[var(--theme-text-secondary)]">
            {t('thirdPartyConnectionNotes')}
          </label>
          <input
            id="edit-provider-notes"
            type="text"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={`h-10 w-full rounded-lg border px-3 text-sm ${SETTINGS_INPUT_CLASS}`}
            placeholder={t('thirdPartyConnectionNotesPlaceholder')}
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--theme-text-secondary)]">{t('thirdPartySelectIcon')}</p>
          <ProviderImageUpload value={icon} onChange={setIcon} name={name || connection.name} />
        </div>
        <div className="space-y-2 border-t border-[var(--theme-border-secondary)]/30 pt-2 sm:[@media(max-height:480px)]:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-[var(--theme-text-secondary)]">
              {t('thirdPartyAdvancedHeaders')}
            </h4>
            <button
              type="button"
              className={SETTINGS_INLINE_ACTION_BUTTON_CLASS}
              onClick={() =>
                setHeaderRows([...headerRows, { id: `header-${Date.now()}-${Math.random()}`, name: '', value: '' }])
              }
            >
              <Plus size={13} />
              <span>{t('thirdPartyAddHeader')}</span>
            </button>
          </div>

          {headerRows.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-secondary)] italic">{t('thirdPartyNoCustomHeaders')}</p>
          ) : (
            <div className="space-y-2">
              {headerRows.map((row, index) => {
                // Flag rows the upstream sanitizer would drop so the UI never
                // implies a header is in effect when it is not.
                const willBeForwarded = !row.name.trim() || isForwardedThirdPartyExtraHeader(row.name);

                return (
                  <div key={row.id} className="space-y-1">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 @min-[26rem]/provider-editor:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                      <label className="col-span-2 grid min-w-0 gap-1 text-xs text-[var(--theme-text-secondary)] @min-[26rem]/provider-editor:col-span-1">
                        <span>{t('thirdPartyHeaderName')}</span>
                        <input
                          type="text"
                          value={row.name}
                          aria-invalid={!willBeForwarded}
                          autoCapitalize="none"
                          spellCheck={false}
                          onChange={(event) => {
                            const updated = [...headerRows];
                            updated[index] = { ...updated[index], name: event.target.value };
                            setHeaderRows(updated);
                          }}
                          className={HEADER_INPUT_CLASS}
                        />
                      </label>
                      <label className="grid min-w-0 gap-1 text-xs text-[var(--theme-text-secondary)]">
                        <span>{t('thirdPartyHeaderValue')}</span>
                        <input
                          type="text"
                          value={row.value}
                          autoCapitalize="none"
                          spellCheck={false}
                          onChange={(event) => {
                            const updated = [...headerRows];
                            updated[index] = { ...updated[index], value: event.target.value };
                            setHeaderRows(updated);
                          }}
                          className={HEADER_INPUT_CLASS}
                        />
                      </label>
                      <button
                        type="button"
                        className={`${SMALL_ICON_DANGER_BUTTON_CLASS} grid size-10 cursor-pointer place-items-center`}
                        onClick={() => setHeaderRows(headerRows.filter((_, rowIndex) => rowIndex !== index))}
                        aria-label={t('thirdPartyRemoveHeader')}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                    {!willBeForwarded && (
                      <p className="text-[11px] text-[var(--theme-text-warning)]" role="status">
                        {t('thirdPartyHeaderNotForwarded')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--theme-border-secondary)]/40 pt-3">
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="flex items-center gap-1.5 text-xs text-[var(--theme-text-danger)] hover:underline cursor-pointer"
          >
            <Trash2 size={13} />
            <span>{t('thirdPartyDeleteProvider')}</span>
          </button>
        ) : (
          <div />
        )}
        <div className="ms-auto flex items-center gap-2">
          <button type="button" onClick={onClose} className={SETTINGS_SECONDARY_ACTION_BUTTON_CLASS}>
            {t('cancel')}
          </button>
          <button type="button" onClick={handleSave} className={SETTINGS_PRIMARY_ACTION_BUTTON_CLASS}>
            {t('save')}
          </button>
        </div>
      </div>
    </Modal>
  );
};
