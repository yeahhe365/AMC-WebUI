import { useI18n } from '@/contexts/I18nContext';
import { createDecisionTemplate, parseDecisionPrompt } from '@/utils/chat/decisionPrompt';

export const DecisionTemplateSelect = ({
  draft,
  disabled,
  onChange,
}: {
  draft: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) => {
  const { t } = useI18n();

  return (
    <select
      aria-label={t('chatDecisionTemplates')}
      disabled={disabled}
      value=""
      className="max-w-full rounded-md border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-2 py-1 text-xs text-[var(--theme-text-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] disabled:opacity-50"
      onChange={({ target }) => {
        let input = draft.trim() || t('chatDecisionSample');
        try {
          if (/^(\{|```json)/i.test(input)) input = parseDecisionPrompt(input).input;
        } catch {
          // Keep the previous draft available to edit inside the new template.
        }

        switch (target.value) {
          case 'noul':
            onChange(createDecisionTemplate('noul', input, t('chatDecisionSampleYesNo')));
            break;
          case 'choice':
            onChange(
              createDecisionTemplate('choice', input, t('chatDecisionSampleChoice'), { blue: 'Blue', red: 'Red' }),
            );
            break;
          case 'score':
            onChange(createDecisionTemplate('score', input, t('chatDecisionSampleYesNo'), ['No', 'Partly', 'Yes']));
            break;
        }
      }}
    >
      <option value="" disabled>
        {t('chatDecisionTemplates')}
      </option>
      <option value="noul">{t('chatDecisionYesNo')}</option>
      <option value="choice">{t('chatDecisionChoice')}</option>
      <option value="score">{t('chatDecisionScore')}</option>
    </select>
  );
};
