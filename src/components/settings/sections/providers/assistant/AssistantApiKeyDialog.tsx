import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/shared/AlertDialog';
import { useI18n } from '@/contexts/I18nContext';
import { useSettingsAssistantStore } from '@/stores/settingsAssistantStore';
import { Button, IconButton } from '@/components/shared/Button';
import { Input } from '@/components/shared/Input';

export const AssistantApiKeyDialog: React.FC = () => {
  const pendingKeyRequest = useSettingsAssistantStore((state) => state.pendingKeyRequest);
  if (!pendingKeyRequest) return null;

  return <ApiKeyForm key={pendingKeyRequest.connectionId} connectionName={pendingKeyRequest.connectionName} />;
};

const ApiKeyForm = ({ connectionName }: { connectionName: string }) => {
  const { t } = useI18n();
  const submitApiKey = useSettingsAssistantStore((state) => state.submitApiKey);
  const cancelApiKey = useSettingsAssistantStore((state) => state.cancelApiKey);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (apiKey.trim()) submitApiKey(apiKey.trim());
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) cancelApiKey();
      }}
    >
      <AlertDialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <form onSubmit={handleSubmit}>
          <AlertDialogTitle>
            <KeyRound size={20} className="shrink-0 text-[var(--theme-text-link)]" aria-hidden="true" />
            {t('assistantApiKeyDialogTitle')}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('assistantApiKeyDialogDesc', { name: connectionName })}</AlertDialogDescription>
          <div className="relative mt-4">
            <Input
              ref={inputRef}
              aria-label={t('thirdPartyApiKeyLabel')}
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="sk-..."
              className="pr-12 font-mono [@media(pointer:coarse)]:min-h-11"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
            />
            <IconButton
              size="sm"
              ariaLabel={showKey ? t('thirdPartyHideKey') : t('thirdPartyShowKey')}
              onClick={() => setShowKey((visible) => !visible)}
              className="absolute inset-y-0 right-1 my-auto size-8 [@media(pointer:coarse)]:right-0"
            >
              {showKey ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            </IconButton>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('settingsMcpCancel')}</AlertDialogCancel>
            <Button type="submit" disabled={!apiKey.trim()}>
              {t('assistantApiKeyDialogSave')}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
