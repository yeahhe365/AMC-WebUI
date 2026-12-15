import { logService } from '@/services/logService';
import { type ChangeEvent, useState, useEffect, useRef, useCallback } from 'react';
import { type SavedScenario } from '@/types';
import { type translations } from '@/i18n/translations';
import { useStateWithRef } from '@/hooks/core/useStateWithRef';
import { generateUniqueId } from '@/utils/chat/ids';
import { createManagedObjectUrl } from '@/services/objectUrlManager';
import { triggerDownload, sanitizeFilename } from '@/utils/export/core';
import { fileToString } from '@/utils/file/fileEncoding';
import {
  buildSavedScenarios,
  buildScenarioExportPayload,
  getExportableUserScenarios,
  mergeImportedScenarios,
  SYSTEM_SCENARIO_IDS,
  BUILT_IN_SCENARIO_IDS,
} from '@/features/scenarios/scenarioLibrary';
import { interpolate } from '@/i18n/interpolate';
import { toastError, toastInfo, toastSuccess } from '@/stores/toastStore';

import { useScenarioUiStore } from '@/stores/scenarioUiStore';

type ModalView = 'list' | 'editor';

interface UseScenarioManagerProps {
  isOpen: boolean;
  savedScenarios: SavedScenario[];
  onSaveAllScenarios: (scenarios: SavedScenario[]) => Promise<void>;
  t: (key: keyof typeof translations, fallback?: string) => string;
}

export const useScenarioManager = ({ isOpen, savedScenarios, onSaveAllScenarios, t }: UseScenarioManagerProps) => {
  const [scenarios, setScenarios, scenariosRef] = useStateWithRef(savedScenarios);
  const [isSaving, setIsSaving, isSavingRef] = useStateWithRef(false);
  const [view, setView] = useState<ModalView>('list');
  const [editingScenario, setEditingScenario] = useState<SavedScenario | null>(null);
  const searchQuery = useScenarioUiStore((state) => state.searchQuery);
  const setSearchQuery = useScenarioUiStore((state) => state.setSearchQuery);

  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    // Re-sync from storage only when the modal opens. In-session persists must
    // not wipe search or kick the user out of the editor.
    setScenarios(savedScenarios);
    setView('list');
    setEditingScenario(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Open-only reset; savedScenarios is read from the opening render.
  }, [isOpen]);

  const isEditingSystemScenario = Boolean(editingScenario && SYSTEM_SCENARIO_IDS.includes(editingScenario.id));
  const hasUnsavedChanges = view === 'editor' && !isEditingSystemScenario;

  const commitUserScenarios = useCallback(
    async (
      userScenarios: SavedScenario[] | (() => Promise<SavedScenario[]>),
      action: 'save' | 'duplicate' | 'delete' | 'import',
    ) => {
      if (isSavingRef.current) return false;
      setIsSaving(true);
      try {
        const next = buildSavedScenarios(typeof userScenarios === 'function' ? await userScenarios() : userScenarios);
        await onSaveAllScenarios(next);
        setScenarios(next);
        return true;
      } catch (error) {
        // ConfirmationModal handles failed deletions inline and keeps the retry action available.
        if (action === 'delete') throw error;
        logService.error(`Scenario ${action} failed`, { error });
        toastError(t(action === 'import' ? 'scenariosFeedbackImportFailed' : 'confirmationActionFailed'));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [isSavingRef, onSaveAllScenarios, setIsSaving, setScenarios, t],
  );

  const handleStartAddNew = useCallback(() => {
    setEditingScenario({ id: generateUniqueId(), title: '', messages: [] });
    setView('editor');
  }, []);

  const handleStartEdit = useCallback((scenario: SavedScenario) => {
    setEditingScenario(scenario);
    setView('editor');
  }, []);

  const handleDuplicateScenario = useCallback(
    async (scenario: SavedScenario) => {
      const newScenario: SavedScenario = {
        ...scenario,
        id: generateUniqueId(),
        title: interpolate(t('scenariosCopyTitle'), { title: scenario.title }),
        messages: scenario.messages.map((message) => ({ ...message, id: generateUniqueId() })),
      };

      const saved = await commitUserScenarios(
        [newScenario, ...getExportableUserScenarios(scenariosRef.current)],
        'duplicate',
      );
      if (saved) toastSuccess(t('scenariosFeedbackDuplicated'));
    },
    [commitUserScenarios, scenariosRef, t],
  );

  const handleCancelEdit = useCallback(() => {
    setEditingScenario(null);
    setView('list');
  }, []);

  const handleSaveScenario = useCallback(
    async (scenarioToSave: SavedScenario) => {
      if (!scenarioToSave.title.trim()) {
        toastError(t('scenariosTitleRequired'));
        return;
      }
      const nextUserScenarios = getExportableUserScenarios(scenariosRef.current);
      const existing = nextUserScenarios.find((scenario) => scenario.id === scenarioToSave.id);
      // Editing a prompt must not freeze an untouched built-in label in the current language.
      if (existing && editingScenario?.id === existing.id) {
        scenarioToSave = {
          ...scenarioToSave,
          title: scenarioToSave.title === editingScenario.title ? existing.title : scenarioToSave.title,
          description:
            scenarioToSave.description === editingScenario.description
              ? existing.description
              : scenarioToSave.description,
        };
      }
      const saved = await commitUserScenarios(
        existing
          ? nextUserScenarios.map((scenario) => (scenario.id === scenarioToSave.id ? scenarioToSave : scenario))
          : [...nextUserScenarios, scenarioToSave],
        'save',
      );
      if (!saved) return;
      toastSuccess(t('scenariosFeedbackSaved'));
      setView('list');
      setEditingScenario(null);
    },
    [commitUserScenarios, editingScenario, scenariosRef, t],
  );

  const handleDeleteScenario = useCallback(
    async (scenarioId: string) => {
      const saved = await commitUserScenarios(
        getExportableUserScenarios(scenariosRef.current).filter((scenario) => scenario.id !== scenarioId),
        'delete',
      );
      if (saved) toastInfo(t('scenariosFeedbackDeleted'));
    },
    [commitUserScenarios, scenariosRef, t],
  );

  const handleExportScenarios = useCallback(() => {
    const scenariosToExport = getExportableUserScenarios(scenarios);

    if (scenariosToExport.length === 0) {
      toastInfo(t('scenariosFeedbackEmptyExport'));
      return;
    }

    const exportPayload = buildScenarioExportPayload(scenariosToExport);
    const jsonString = JSON.stringify(exportPayload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const date = new Date().toISOString().slice(0, 10);
    triggerDownload(createManagedObjectUrl(blob), `scenarios-export-${date}.json`);
    toastSuccess(t('scenariosFeedbackExported'));
  }, [scenarios, t]);

  const handleExportSingleScenario = useCallback(
    (scenario: SavedScenario) => {
      const exportPayload = {
        type: 'AllModelChat-Scenarios',
        version: 1,
        scenarios: [scenario],
      };
      const safeTitle = sanitizeFilename(scenario.title);
      const jsonString = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      triggerDownload(createManagedObjectUrl(blob), `scenario-${safeTitle}.json`);
      toastSuccess(t('scenariosFeedbackExported'));
    },
    [t],
  );

  const handleImportScenarios = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      event.target.value = '';
      const saved = await commitUserScenarios(async () => {
        const importPayload = JSON.parse(await fileToString(file));
        if (importPayload?.type !== 'AllModelChat-Scenarios' || !Array.isArray(importPayload.scenarios)) {
          throw new Error('Invalid format');
        }
        return mergeImportedScenarios({
          existingScenarios: scenariosRef.current,
          importedScenarios: importPayload.scenarios,
          createId: generateUniqueId,
        });
      }, 'import');
      if (saved) toastSuccess(t('scenariosFeedbackImported'));
    },
    [commitUserScenarios, scenariosRef, t],
  );

  return {
    scenarios,
    view,
    editingScenario,
    searchQuery,
    setSearchQuery,
    importInputRef,
    systemScenarioIds: SYSTEM_SCENARIO_IDS,
    builtInScenarioIds: BUILT_IN_SCENARIO_IDS,
    hasUnsavedChanges,
    isSaving,
    actions: {
      handleStartAddNew,
      handleStartEdit,
      handleDuplicateScenario,
      handleCancelEdit,
      handleSaveScenario,
      handleDeleteScenario,
      handleExportScenarios,
      handleExportSingleScenario,
      handleImportScenarios,
    },
  };
};
