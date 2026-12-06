import React from 'react';
import { useI18n } from '@/contexts/I18nContext';

export const ConnectionErrorDetails: React.FC<{ message: string }> = ({ message }) => {
  const { t } = useI18n();

  return (
    <details className="min-w-0 text-xs">
      <summary className="w-fit cursor-pointer rounded py-1 font-medium focus-visible:outline-2">
        {t('apiConfigTechnicalDetails')}
      </summary>
      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap wrap-anywhere font-mono">{message}</pre>
    </details>
  );
};
