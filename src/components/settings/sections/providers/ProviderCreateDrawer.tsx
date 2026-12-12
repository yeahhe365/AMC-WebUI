import React, { useState, useRef } from 'react';
import { X, Eye, EyeOff, ChevronDown } from 'lucide-react';
import type { ThirdPartyConnection, ThirdPartyTemplateId, ThirdPartyApiProtocol } from '@/types';
import { useI18n } from '@/contexts/I18nContext';
import { Modal } from '@/components/shared/Modal';
import { Select } from '@/components/shared/Select';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import {
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
} from '@/constants/buttonClasses';
import { createConnectionId, getThirdPartyTemplateDefaults } from '@/utils/third-party/thirdPartyApiProviders';
import { ProviderAvatar } from './ProviderAvatar';
import { ProviderImageUpload } from './ProviderImageUpload';

export interface ProviderCreateDrawerProps {
  onClose: () => void;
  onComplete: (connection: ThirdPartyConnection) => void;
}

export const ProviderCreateDrawer: React.FC<ProviderCreateDrawerProps> = ({ onClose, onComplete }) => {
  const { t } = useI18n();

  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(() => t('thirdPartyCustomProviderDefaultName'));
  const [notes, setNotes] = useState('');
  const [icon, setIcon] = useState('');
  const [protocol, setProtocol] = useState<ThirdPartyApiProtocol>('openai-compatible');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);

  const handleSave = () => {
    const trimmedName = name.trim() || t('thirdPartyCustomProviderDefaultName');
    const newId = createConnectionId();

    const customTemplateId: ThirdPartyTemplateId = protocol === 'anthropic' ? 'custom-anthropic' : 'custom-openai';
    const defaults = getThirdPartyTemplateDefaults(customTemplateId);

    const newConn: ThirdPartyConnection = {
      id: newId,
      name: trimmedName,
      templateId: customTemplateId,
      protocol,
      apiKey: apiKey.trim() || null,
      baseUrl: baseUrl.trim() || null,
      extraHeaders: {},
      modelId: defaults.modelId,
      models: defaults.models.map((model) => ({
        ...model,
        providerId: newId,
        connectionName: trimmedName,
      })),
      enabled: true,
      authOptional: false,
      icon: icon.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    onComplete(newConn);
    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      initialFocusRef={nameRef}
      ariaLabelledBy="provider-create-drawer-title"
      contentClassName="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--theme-border-primary)] bg-[var(--theme-bg-primary)] shadow-2xl"
    >
      <form
        className="flex min-h-0 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) handleSave();
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/20 px-4 py-3 sm:px-5 [@media(max-height:380px)]:py-2">
          <div className="flex items-center gap-2.5">
            <ProviderAvatar
              name={name || 'Custom'}
              templateId={protocol === 'anthropic' ? 'custom-anthropic' : 'custom-openai'}
              icon={icon}
              size={32}
            />
            <div>
              <h3 id="provider-create-drawer-title" className="text-sm font-semibold text-[var(--theme-text-primary)]">
                {t('thirdPartyCustomModalTitle')}
              </h3>
              <p className="hidden text-xs text-[var(--theme-text-secondary)] [@media(min-height:400px)]:block">
                {t('thirdPartyCustomModalSubtitle')}
              </p>
            </div>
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

        <div className="custom-scrollbar grid min-h-0 flex-1 content-start items-start gap-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 sm:[@media(max-height:480px)]:grid-cols-2 [@media(max-height:380px)]:gap-2 [@media(max-height:380px)]:py-2">
          <div className="space-y-1.5">
            <label
              htmlFor="provider-drawer-name"
              className="block text-xs font-medium text-[var(--theme-text-secondary)]"
            >
              {t('thirdPartyConnectionName')}
            </label>
            <input
              id="provider-drawer-name"
              ref={nameRef}
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className={`h-10 w-full rounded-lg border px-3 text-sm ${SETTINGS_INPUT_CLASS}`}
            />
          </div>

          <Select
            id="provider-drawer-protocol"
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
              htmlFor="provider-drawer-baseurl"
              className="block text-xs font-medium text-[var(--theme-text-secondary)]"
            >
              {t('thirdPartyApiBaseUrl')}
            </label>
            <input
              id="provider-drawer-baseurl"
              type="text"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.example.com/v1"
              className={`h-10 w-full rounded-lg border px-3 font-mono text-xs ${SETTINGS_INPUT_CLASS}`}
              spellCheck={false}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="provider-drawer-apikey"
              className="block text-xs font-medium text-[var(--theme-text-secondary)]"
            >
              {t('thirdPartyApiKey')}
            </label>
            <div className="relative flex items-center">
              <input
                id="provider-drawer-apikey"
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="sk-..."
                className={`h-10 w-full rounded-lg border pr-10 pl-3 font-mono text-xs ${SETTINGS_INPUT_CLASS}`}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                aria-label={t(showApiKey ? 'thirdPartyHideKey' : 'thirdPartyShowKey')}
                className="absolute inset-y-0 right-1 my-auto grid size-8 cursor-pointer place-items-center rounded-md text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2"
              >
                {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <details className="group border-t border-[var(--theme-border-secondary)]/50 sm:[@media(max-height:480px)]:col-span-2">
            <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 text-xs font-medium text-[var(--theme-text-secondary)] focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
              <ChevronDown size={14} className="-rotate-90 group-open:rotate-0" aria-hidden="true" />
              {t('thirdPartyConnectionNotes')} · {t('thirdPartySelectIcon')}
            </summary>
            <div className="space-y-3 pb-1 pt-1">
              <div className="space-y-1.5">
                <label
                  htmlFor="provider-drawer-notes"
                  className="block text-xs font-medium text-[var(--theme-text-secondary)]"
                >
                  {t('thirdPartyConnectionNotes')}
                </label>
                <input
                  id="provider-drawer-notes"
                  type="text"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder={t('thirdPartyConnectionNotesPlaceholder')}
                  className={`h-10 w-full rounded-lg border px-3 text-sm ${SETTINGS_INPUT_CLASS}`}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[var(--theme-text-secondary)]">{t('thirdPartySelectIcon')}</p>
                <ProviderImageUpload value={icon} onChange={setIcon} name={name || 'Custom'} />
              </div>
            </div>
          </details>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[var(--theme-border-secondary)]/40 bg-[var(--theme-bg-secondary)]/25 px-4 py-3 sm:px-5 [@media(max-height:380px)]:py-2">
          <button type="button" onClick={onClose} className={SETTINGS_SECONDARY_ACTION_BUTTON_CLASS}>
            {t('cancel')}
          </button>
          <button
            type="submit"
            data-testid="add-provider-confirm-button"
            disabled={!name.trim()}
            className={`${SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} disabled:opacity-40 cursor-pointer shadow-xs`}
          >
            {t('thirdPartyAddProviderAction')}
          </button>
        </div>
      </form>
    </Modal>
  );
};
