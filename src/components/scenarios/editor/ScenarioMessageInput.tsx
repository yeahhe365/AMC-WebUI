import React, { type RefObject } from 'react';
import { useI18n } from '@/contexts/I18nContext';
import { User, Bot, Send } from 'lucide-react';
import { useSettingsStore } from '@/stores/settingsStore';
import { getShortcutDisplay, isShortcutPressed } from '@/utils/platform/keyboardShortcuts';

interface ScenarioMessageInputProps {
  role: 'user' | 'model';
  setRole: (role: 'user' | 'model') => void;
  content: string;
  setContent: (content: string) => void;
  onAdd: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  readOnly: boolean;
}

export const ScenarioMessageInput: React.FC<ScenarioMessageInputProps> = ({
  role,
  setRole,
  content,
  setContent,
  onAdd,
  inputRef,
  readOnly,
}) => {
  const { t } = useI18n();
  const appSettings = useSettingsStore((state) => state.appSettings);
  const saveConfirmShortcut = getShortcutDisplay('global.saveConfirm', appSettings);

  if (readOnly) return null;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (isShortcutPressed(event, 'global.saveConfirm', appSettings)) {
      event.preventDefault();
      if (content.trim()) onAdd();
    }
  };

  return (
    <div className="shrink-0 border-t border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)]/45 p-3 sm:p-4 [@media(max-height:480px)]:p-2.5">
      <div className="mb-3 flex flex-wrap items-center gap-2.5 [@media(max-height:480px)]:mb-1.5">
        <span className="text-xs font-bold text-[var(--theme-text-tertiary)] uppercase tracking-wider">
          {t('scenariosEditorAddMessageAs')}
        </span>
        <div className="flex bg-[var(--theme-bg-input)] p-0.5 rounded-lg border border-[var(--theme-border-secondary)]">
          <button
            onClick={() => setRole('user')}
            aria-pressed={role === 'user'}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${role === 'user' ? 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] shadow-sm' : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'}`}
          >
            <User size={12} /> {t('scenariosEditorRoleUser')}
          </button>
          <button
            onClick={() => setRole('model')}
            aria-pressed={role === 'model'}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${role === 'model' ? 'bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] shadow-sm' : 'text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-primary)]'}`}
          >
            <Bot size={12} /> {t('scenariosEditorRoleModel')}
          </button>
        </div>
      </div>

      <div className="relative group">
        <textarea
          ref={inputRef}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('scenariosEditorContentPlaceholder')}
          className="block w-full resize-none rounded-xl border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-input)] p-4 pr-14 text-sm text-[var(--theme-text-primary)] transition-colors placeholder:text-[var(--theme-text-tertiary)] focus:border-transparent focus:ring-2 focus:ring-[var(--theme-border-focus)] focus:outline-none [@media(max-height:480px)]:py-2"
          rows={2}
        />
        <button
          type="button"
          onClick={onAdd}
          aria-label={t('add')}
          disabled={!content.trim()}
          className="absolute right-2 bottom-2 p-2 bg-[var(--theme-bg-accent)] hover:bg-[var(--theme-bg-accent-hover)] text-[var(--theme-text-accent)] rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Send size={18} strokeWidth={2.5} />
        </button>
      </div>
      {saveConfirmShortcut && (
        <div className="mt-2 text-center text-xs font-medium text-[var(--theme-text-tertiary)] [@media(max-height:480px)]:hidden">
          {saveConfirmShortcut} {t('add')}
        </div>
      )}
    </div>
  );
};
