import React, { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { type SavedScenario } from '@/types';
import { X, Plus, Upload, Download, ArrowLeft, MoreHorizontal, Loader2 } from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/shared/DropdownMenu';
import { ConfirmationModal } from '@/components/modals/ConfirmationModal';
import { ScenarioEditor } from './ScenarioEditor';
import { ScenarioList } from './ScenarioList';
import { useScenarioManager } from '@/hooks/scenarios/useScenarioManager';
import { toastError, toastSuccess } from '@/stores/toastStore';
import {
  ICON_BUTTON_CLASS,
  MODAL_CLOSE_BUTTON_CLASS,
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_TOUCH_ICON_TARGET_CLASS,
  SMALL_ICON_BUTTON_ROUND_CLASS,
} from '@/constants/buttonClasses';

interface PreloadedMessagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedScenarios: SavedScenario[];
  onSaveAllScenarios: (scenarios: SavedScenario[]) => Promise<void>;
  onLoadScenario: (scenario: SavedScenario) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

const SCENARIO_LOAD_CLOSE_DELAY_MS = 300;

type ConfirmState = { kind: 'close' | 'back' } | { kind: 'delete'; id: string } | { kind: 'none' };

export const PreloadedMessagesModal: React.FC<PreloadedMessagesModalProps> = ({
  isOpen,
  onClose,
  savedScenarios,
  onSaveAllScenarios,
  onLoadScenario,
  returnFocusRef,
}) => {
  const { t } = useI18n();
  const {
    scenarios,
    view,
    editingScenario,
    searchQuery,
    setSearchQuery,
    importInputRef,
    systemScenarioIds,
    builtInScenarioIds,
    hasUnsavedChanges,
    isSaving,
    actions,
  } = useScenarioManager({
    isOpen,
    savedScenarios,
    onSaveAllScenarios,
    t,
  });

  const delayedCloseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>({ kind: 'none' });
  const [editorDirty, setEditorDirty] = useState(false);

  const clearDelayedCloseTimeout = useCallback(() => {
    if (delayedCloseTimeoutRef.current !== null) {
      clearTimeout(delayedCloseTimeoutRef.current);
      delayedCloseTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => () => clearDelayedCloseTimeout(), [clearDelayedCloseTimeout]);

  useEffect(() => {
    if (!isOpen) {
      setConfirm({ kind: 'none' });
    }
  }, [isOpen]);

  const requestExit = (kind: 'close' | 'back') => {
    clearDelayedCloseTimeout();
    if (!isOpen || isSaving) return;
    if (hasUnsavedChanges && editorDirty) {
      setConfirm({ kind });
      return;
    }
    if (kind === 'back') actions.handleCancelEdit();
    else onClose();
  };

  const handleLoadAndClose = (scenario: SavedScenario) => {
    if (scenario.messages.length === 0 && !scenario.systemInstruction?.trim()) {
      toastError(t('scenariosFeedbackEmpty'));
      return;
    }
    onLoadScenario(scenario);
    toastSuccess(t('scenariosFeedbackLoaded'));
    clearDelayedCloseTimeout();
    delayedCloseTimeoutRef.current = setTimeout(() => {
      delayedCloseTimeoutRef.current = null;
      onClose();
    }, SCENARIO_LOAD_CLOSE_DELAY_MS);
  };

  const requestDelete = (id: string) => {
    setConfirm({ kind: 'delete', id });
  };

  const handleConfirm = (): void | Promise<void> => {
    if (confirm.kind === 'close') {
      onClose();
    } else if (confirm.kind === 'back') {
      actions.handleCancelEdit();
    } else if (confirm.kind === 'delete') {
      return actions.handleDeleteScenario(confirm.id);
    }
  };

  const confirmConfig =
    confirm.kind === 'close' || confirm.kind === 'back'
      ? {
          title: t('scenariosConfirmCloseTitle'),
          message: t('scenariosConfirmCloseMessage'),
          confirmLabel: t(confirm.kind === 'back' ? 'scenariosConfirmBackConfirm' : 'scenariosConfirmCloseConfirm'),
          isDanger: true,
        }
      : confirm.kind === 'delete'
        ? {
            title: t('scenariosConfirmDeleteTitle'),
            message: t('scenariosConfirmDeleteMessage'),
            confirmLabel: t('delete'),
            isDanger: true,
          }
        : null;

  const isSystemScenario = editingScenario && systemScenarioIds.includes(editingScenario.id);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => requestExit('close')}
      noPadding
      ariaLabelledBy="scenarios-title"
      returnFocusRef={returnFocusRef}
      contentClassName="flex h-[100dvh] w-full max-w-6xl flex-col overflow-hidden bg-[var(--theme-bg-primary)] shadow-2xl transition-all sm:h-[85vh] sm:max-h-[800px] sm:w-[90vw] sm:rounded-xl sm:[@media(max-height:480px)]:h-[calc(100dvh-1rem)]"
    >
      <div className="relative flex h-full flex-col" aria-busy={isSaving} inert={isSaving}>
        <div className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--theme-border-secondary)]/50 px-4 py-3 sm:px-6 [@media(max-height:480px)]:py-1.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {view === 'editor' && (
              <button
                type="button"
                onClick={() => requestExit('back')}
                className={`${SMALL_ICON_BUTTON_ROUND_CLASS} -ml-2 text-[var(--theme-text-secondary)]`}
                aria-label={t('scenariosEditorBack')}
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <h2
              id="scenarios-title"
              className="line-clamp-2 wrap-anywhere text-balance text-xl font-semibold text-[var(--theme-text-primary)] max-sm:text-base"
            >
              {view === 'editor' ? editingScenario?.title || t('scenariosTitleCreate') : t('scenariosTitle')}
            </h2>
            {view === 'editor' && isSystemScenario && (
              <span className="hidden text-xs font-medium text-[var(--theme-text-tertiary)] sm:inline">
                {t('scenariosSystemPresetReadonlyBadge')}
              </span>
            )}
          </div>

          <div className="flex flex-shrink-0 items-center gap-1 sm:gap-2">
            {isSaving && (
              <Loader2 aria-hidden="true" size={16} className="animate-spin text-[var(--theme-text-secondary)]" />
            )}
            {view === 'list' && (
              <>
                <button
                  type="button"
                  onClick={actions.handleStartAddNew}
                  className={`${SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} max-[380px]:size-11`}
                >
                  <Plus size={16} strokeWidth={2.5} />
                  <span className="hidden sm:inline">{t('scenariosCreateButton')}</span>
                  <span className="max-[380px]:sr-only sm:hidden">{t('add')}</span>
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={`${ICON_BUTTON_CLASS} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} sm:hidden`}
                      aria-label={t('scenariosMoreActions')}
                    >
                      <MoreHorizontal size={20} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => importInputRef.current?.click()} className="min-h-11">
                      <Upload size={16} /> <span>{t('import')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={actions.handleExportScenarios} className="min-h-11">
                      <Download size={16} /> <span>{t('export')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className={`hidden sm:inline-flex ${ICON_BUTTON_CLASS}`}
                  title={t('import')}
                  aria-label={t('import')}
                >
                  <Upload size={20} />
                </button>
                <input
                  type="file"
                  ref={importInputRef}
                  onChange={actions.handleImportScenarios}
                  accept=".json"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={actions.handleExportScenarios}
                  className={`hidden sm:inline-flex ${ICON_BUTTON_CLASS}`}
                  title={t('export')}
                  aria-label={t('export')}
                >
                  <Download size={20} />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => requestExit('close')}
              className={`${MODAL_CLOSE_BUTTON_CLASS} inline-flex items-center justify-center`}
              aria-label={t('scenariosCloseAria')}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-grow flex-col overflow-hidden bg-[var(--theme-bg-secondary)] p-3 sm:p-4 md:px-6 md:py-5 [@media(max-height:480px)]:py-2">
          {view === 'list' ? (
            <ScenarioList
              scenarios={scenarios}
              systemScenarioIds={systemScenarioIds}
              builtInScenarioIds={builtInScenarioIds}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onLoad={handleLoadAndClose}
              onEdit={actions.handleStartEdit}
              onDelete={requestDelete}
              onDuplicate={actions.handleDuplicateScenario}
              onExport={actions.handleExportSingleScenario}
              onView={actions.handleStartEdit}
            />
          ) : (
            <ScenarioEditor
              initialScenario={editingScenario}
              onSave={actions.handleSaveScenario}
              onDirtyChange={setEditorDirty}
              readOnly={!!isSystemScenario}
            />
          )}
        </div>
      </div>

      {confirmConfig && (
        <ConfirmationModal
          isOpen
          onClose={() => setConfirm({ kind: 'none' })}
          onConfirm={handleConfirm}
          title={confirmConfig.title}
          message={confirmConfig.message}
          confirmLabel={confirmConfig.confirmLabel}
          cancelLabel={t('cancel')}
          isDanger={confirmConfig.isDanger}
        />
      )}
    </Modal>
  );
};
