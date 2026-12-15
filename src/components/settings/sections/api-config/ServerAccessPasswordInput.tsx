import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, Check, X, Loader2, Info } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { SETTINGS_OUTLINE_BUTTON_CLASS, SETTINGS_TOUCH_ICON_TARGET_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_ERROR_NOTICE_CLASS } from '@/constants/designTokens';
import { hasDeploymentApiContainer } from '@/runtime/runtimeConfig';
import { verifyServerAccessPassword } from '@/services/api/apiAuthHeaders';
import { normalizeGeminiApiBaseUrl } from '@/utils/api/apiProxyUrl';

interface ServerAccessPasswordInputProps {
  serverAccessPassword: string | null;
  onUpdate: (password: string | null) => void;
  apiProxyUrl?: string | null;
}

export const ServerAccessPasswordInput: React.FC<ServerAccessPasswordInputProps> = ({
  serverAccessPassword,
  onUpdate,
  apiProxyUrl,
}) => {
  const { t } = useI18n();
  const [showPassword, setShowPassword] = useState(false);
  const [verification, setVerification] = useState<{
    password: string;
    baseUrl: string | undefined;
    status: 'testing' | 'success' | 'unprotected' | 'error';
    message?: string;
  }>();
  const password = serverAccessPassword?.trim() ?? '';
  const baseUrl =
    !hasDeploymentApiContainer() && apiProxyUrl && /^https?:\/\//i.test(apiProxyUrl.trim())
      ? normalizeGeminiApiBaseUrl(apiProxyUrl).replace(/\/api\/gemini$/i, '')
      : undefined;
  const result = verification?.password === password && verification.baseUrl === baseUrl ? verification : undefined;

  const handleVerify = async () => {
    if (!password || result?.status === 'testing') return;
    const request = { password, baseUrl, status: 'testing' as const };
    setVerification(request);
    const response = await verifyServerAccessPassword(password, baseUrl);
    const status = !response.ok ? 'error' : response.authRequired === false ? 'unprotected' : 'success';
    setVerification((current) => (current === request ? { ...request, status, message: response.message } : current));
  };

  return (
    <div className="space-y-2" data-testid="server-access-password-section">
      <div className="flex items-center justify-between">
        <label
          htmlFor="server-access-password-input"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--theme-text-secondary)] flex items-center gap-1.5"
        >
          <KeyRound size={13} className="text-[var(--theme-text-link)]" />
          <span>{t('settingsServerAccessPassword')}</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[min(100%,14rem)] flex-1">
          <input
            id="server-access-password-input"
            data-testid="server-access-password-input"
            type={showPassword ? 'text' : 'password'}
            value={serverAccessPassword || ''}
            onChange={(event) => {
              setVerification(undefined);
              onUpdate(event.target.value || null);
            }}
            className={`w-full rounded-lg border py-2 pl-3 pr-10 font-mono text-sm transition-colors pointer-coarse:min-h-11 pointer-coarse:pr-12 ${SETTINGS_INPUT_CLASS}`}
            placeholder={t('settingsServerAccessPasswordPlaceholder')}
            spellCheck={false}
            autoComplete="current-password"
          />
          <button
            type="button"
            data-testid="toggle-show-password-button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={t(showPassword ? 'settingsHidePassword' : 'settingsShowPassword')}
            title={t(showPassword ? 'settingsHidePassword' : 'settingsShowPassword')}
            aria-pressed={showPassword}
            className={`${SETTINGS_TOUCH_ICON_TARGET_CLASS} absolute inset-y-0 right-1 my-auto size-8 rounded-md text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2`}
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
        {password && (
          <button
            type="button"
            data-testid="verify-server-password-button"
            onClick={handleVerify}
            disabled={result?.status === 'testing'}
            className={`${SETTINGS_OUTLINE_BUTTON_CLASS} shrink-0 pointer-coarse:min-h-11`}
          >
            {result?.status === 'testing' && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            {t('settingsServerAccessPasswordVerify')}
          </button>
        )}
      </div>

      {result?.status === 'success' && (
        <div
          role="status"
          data-testid="server-access-password-success"
          className="flex items-center gap-1.5 text-xs text-[var(--theme-text-success)]"
        >
          <Check size={14} />
          <span>{t('settingsServerAccessPasswordVerified')}</span>
        </div>
      )}

      {result?.status === 'error' && (
        <div
          role="alert"
          data-testid="server-access-password-error"
          className={`${SETTINGS_ERROR_NOTICE_CLASS} flex items-start gap-1.5 p-2.5 text-xs`}
        >
          <X size={14} className="shrink-0 text-[var(--theme-text-danger)]" aria-hidden="true" />
          <span className="wrap-anywhere">{result.message || t('settingsServerAccessPasswordInvalid')}</span>
        </div>
      )}

      {result?.status === 'unprotected' && (
        <div role="status" className="flex items-center gap-1.5 text-xs text-[var(--theme-text-secondary)]">
          <Info size={14} aria-hidden="true" />
          <span>{t('settingsServerAccessPasswordNotRequired')}</span>
        </div>
      )}

      <p className="text-xs text-[var(--theme-text-secondary)] flex gap-1.5">
        <Info size={14} className="flex-shrink-0 mt-0.5" strokeWidth={1.5} />
        <span>{t('settingsServerAccessPasswordHelp')}</span>
      </p>
    </div>
  );
};
