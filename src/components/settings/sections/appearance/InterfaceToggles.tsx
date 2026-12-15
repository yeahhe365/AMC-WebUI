import React from 'react';
import { Volume2 } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { toastError } from '@/stores/toastStore';
import { ToggleItem } from '@/components/shared/ToggleItem';
import { type AppSettings } from '@/types';
import { SettingsDisclosure } from '@/components/settings/SettingsDisclosure';
import { SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { playCompletionSound } from '@/utils/browserCompletionFeedback';

interface InterfaceTogglesProps {
  settings: AppSettings;
  section: 'chat' | 'appearance';
  onUpdate: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

interface ToggleOption extends React.ComponentProps<typeof ToggleItem> {
  itemId: string;
  shortLabel?: string;
  nested?: boolean;
}

function ToggleGroup({ title, groupId, options }: { title: string; groupId: string; options: ToggleOption[] }) {
  const { t, language } = useI18n();
  const enabled = options.filter(({ checked, disabled, nested }) => checked && !disabled && !nested);
  const labels = enabled.map(({ shortLabel, label }) => shortLabel ?? label);
  const limit = labels.slice(0, 2).join('').length > 20 ? 1 : 2;
  const summary = labels.slice(0, limit).join(language === 'zh' || language === 'ja' ? '、' : ', ');
  const remaining = enabled.length - limit;
  return (
    <SettingsDisclosure
      itemId={groupId}
      label={title}
      value={remaining > 0 ? `${summary} +${remaining}` : summary || t('disabled')}
    >
      {options.map(({ itemId, nested, shortLabel: _shortLabel, ...props }) => (
        <div className={nested ? 'ps-3' : undefined} key={itemId} data-settings-item={itemId}>
          <ToggleItem {...props} />
        </div>
      ))}
    </SettingsDisclosure>
  );
}

export const InterfaceToggles: React.FC<InterfaceTogglesProps> = ({ settings, onUpdate, section }) => {
  const { t } = useI18n();
  const handleNotificationToggle = async (enabled: boolean) => {
    if (enabled) {
      if (!('Notification' in window)) {
        toastError(t('settingsNotificationsUnsupported'));
        return;
      }

      if (Notification.permission === 'denied') {
        toastError(t('settingsNotificationsBlocked'));
        return;
      }

      if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          return;
        }
      }
    }
    onUpdate('isCompletionNotificationEnabled', enabled);
  };

  return (
    <div className="divide-y divide-[var(--theme-border-secondary)]/60">
      {section === 'chat' ? (
        <>
          <ToggleGroup
            title={t('settingsInputToolbar')}
            groupId="interface-input-toolbar"
            options={[
              {
                itemId: 'interface-show-translate',
                shortLabel: t('askTranslate'),
                label: t('settingsShowInputTranslationButtonLabel'),
                checked: settings.showInputTranslationButton ?? false,
                onChange: (enabled) => onUpdate('showInputTranslationButton', enabled),
                tooltip: t('settingsShowInputTranslationButtonTooltip'),
              },
              {
                itemId: 'interface-show-paste',
                shortLabel: t('paste'),
                label: t('settingsShowInputPasteButtonLabel'),
                checked: settings.showInputPasteButton ?? true,
                onChange: (enabled) => onUpdate('showInputPasteButton', enabled),
                tooltip: t('settingsShowInputPasteButtonTooltip'),
              },
              {
                itemId: 'interface-show-clear',
                shortLabel: t('textEditorClear'),
                label: t('settingsShowInputClearButtonLabel'),
                checked: settings.showInputClearButton ?? true,
                onChange: (enabled) => onUpdate('showInputClearButton', enabled),
                tooltip: t('settingsShowInputClearButtonTooltip'),
              },
              {
                itemId: 'interface-show-voice',
                shortLabel: t('modelPickerCategoryVoice'),
                label: t('settingsShowVoiceInputButtonLabel'),
                checked: settings.showVoiceInputButton ?? false,
                onChange: (enabled) => onUpdate('showVoiceInputButton', enabled),
                tooltip: t('settingsShowVoiceInputButtonTooltip'),
              },
              {
                itemId: 'interface-audio-compression',
                label: t('settingsAudioCompressionLabel'),
                checked: settings.isAudioCompressionEnabled,
                onChange: (enabled) => onUpdate('isAudioCompressionEnabled', enabled),
                tooltip: t('settingsAudioCompressionTooltip'),
              },
            ]}
          />
          <ToggleGroup
            title={t('settingsChatBehavior')}
            groupId="interface-chat-behavior"
            options={[
              {
                itemId: 'interface-streaming',
                label: t('headerStream'),
                checked: settings.isStreamingEnabled,
                onChange: (enabled) => onUpdate('isStreamingEnabled', enabled),
              },
              {
                itemId: 'interface-suggestions',
                label: t('settingsEnableSuggestionsLabel'),
                checked: settings.isSuggestionsEnabled,
                onChange: (enabled) => onUpdate('isSuggestionsEnabled', enabled),
                tooltip: t('settingsEnableSuggestionsTooltip'),
              },
              {
                itemId: 'interface-auto-scroll',
                label: t('settingsAutoScrollOnSendLabel'),
                checked: settings.isAutoScrollOnSendEnabled ?? true,
                onChange: (enabled) => onUpdate('isAutoScrollOnSendEnabled', enabled),
              },
              {
                itemId: 'interface-token-stats',
                label: t('settingsShowMessageTokenStatsLabel'),
                checked: settings.showMessageTokenStats ?? true,
                onChange: (enabled) => onUpdate('showMessageTokenStats', enabled),
                tooltip: t('settingsShowMessageTokenStatsTooltip'),
              },
            ]}
          />
          <ToggleGroup
            title={t('settingsClipboardInput')}
            groupId="interface-clipboard"
            options={[
              {
                itemId: 'interface-paste-markdown',
                shortLabel: 'Markdown',
                label: t('settingsPasteRichTextAsMarkdownLabel'),
                checked: settings.isPasteRichTextAsMarkdownEnabled ?? true,
                onChange: (enabled) => onUpdate('isPasteRichTextAsMarkdownEnabled', enabled),
                tooltip: t('settingsPasteRichTextAsMarkdownTooltip'),
              },
              {
                itemId: 'interface-paste-file',
                shortLabel: '.txt',
                label: t('settingsPasteAsTextFileLabel'),
                checked: settings.isPasteAsTextFileEnabled ?? true,
                onChange: (enabled) => onUpdate('isPasteAsTextFileEnabled', enabled),
                tooltip: t('settingsPasteAsTextFileTooltip'),
              },
              {
                itemId: 'interface-copy-format',
                shortLabel: t('copy'),
                label: t('settingsCopySelectionFormattingLabel'),
                checked: settings.isCopySelectionFormattingEnabled ?? true,
                onChange: (enabled) => onUpdate('isCopySelectionFormattingEnabled', enabled),
                tooltip: t('settingsCopySelectionFormattingTooltip'),
              },
            ]}
          />
        </>
      ) : (
        <>
          <ToggleGroup
            title={t('settingsRenderingPreview')}
            groupId="interface-rendering"
            options={[
              {
                itemId: 'interface-expand-code',
                label: t('settingsExpandCodeBlocksByDefaultLabel'),
                checked: settings.expandCodeBlocksByDefault,
                onChange: (enabled) => onUpdate('expandCodeBlocksByDefault', enabled),
              },
              {
                itemId: 'interface-auto-preview',
                shortLabel: t('preview'),
                label: t('settingsAutoFullscreenHtmlLabel'),
                checked: settings.autoOpenHtmlPreview ?? false,
                onChange: (enabled) => onUpdate('autoOpenHtmlPreview', enabled),
                tooltip: t('settingsAutoFullscreenHtmlTooltip'),
              },
              {
                itemId: 'interface-mermaid',
                shortLabel: 'Mermaid',
                label: t('settingsEnableMermaidRenderingLabel'),
                checked: settings.isMermaidRenderingEnabled,
                onChange: (enabled) => onUpdate('isMermaidRenderingEnabled', enabled),
                tooltip: t('settingsEnableMermaidRenderingTooltip'),
              },
              {
                itemId: 'interface-graphviz',
                shortLabel: 'Graphviz',
                label: t('settingsEnableGraphvizRenderingLabel'),
                checked: settings.isGraphvizRenderingEnabled ?? true,
                onChange: (enabled) => onUpdate('isGraphvizRenderingEnabled', enabled),
                tooltip: t('settingsEnableGraphvizRenderingTooltip'),
              },
            ]}
          />
          <ToggleGroup
            title={t('settingsNotificationsFeedback')}
            groupId="interface-notifications"
            options={[
              {
                itemId: 'interface-completion-notification',
                shortLabel: t('notifications'),
                label: t('settingsEnableCompletionNotificationLabel'),
                checked: settings.isCompletionNotificationEnabled,
                onChange: handleNotificationToggle,
                tooltip: t('settingsEnableCompletionNotificationTooltip'),
              },
              {
                itemId: 'interface-completion-sound',
                label: t('settingsEnableCompletionSoundLabel'),
                checked: settings.isCompletionSoundEnabled ?? false,
                onChange: (enabled) => onUpdate('isCompletionSoundEnabled', enabled),
                tooltip: t('settingsEnableCompletionSoundTooltip'),
                labelTrailing: (
                  <button
                    type="button"
                    onClick={() => void playCompletionSound('success')}
                    className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} rounded-md p-1 text-[var(--theme-text-tertiary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)]`}
                    aria-label={t('settingsCompletionSoundPreviewAria')}
                    title={t('settingsCompletionSoundPreviewLabel')}
                  >
                    <Volume2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                ),
              },
              {
                itemId: 'interface-completion-sound-background-only',
                label: t('settingsCompletionSoundBackgroundOnlyLabel'),
                checked: settings.isCompletionSoundBackgroundOnly ?? false,
                onChange: (enabled) => onUpdate('isCompletionSoundBackgroundOnly', enabled),
                tooltip: t('settingsCompletionSoundBackgroundOnlyTooltip'),
                disabled: !settings.isCompletionSoundEnabled,
                nested: true,
              },
            ]}
          />
        </>
      )}
    </div>
  );
};
