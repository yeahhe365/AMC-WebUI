import React, { useMemo } from 'react';
import { Link2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/shared/AlertDialog';
import { Button } from '@/components/shared/Button';
import { useI18n } from '@/contexts/I18nContext';
import { dedupeServersById, parseMcpShareParam } from '@/features/mcp/importMcpServers';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Handles `?mcp=<base64url json>` share links (Cherry Studio's protocol
 * deep-link equivalent for the web). Servers always land disabled + untrusted;
 * enabling them goes through the regular trust dialog.
 *
 * Cancel and Escape dismiss the gate without installing the servers.
 */
export const McpShareInstallGate: React.FC<{ shareParam: string; onDismiss: () => void }> = ({
  shareParam,
  onDismiss,
}) => {
  const { t } = useI18n();
  const pending = useMemo(() => parseMcpShareParam(shareParam), [shareParam]);

  if (pending.length === 0) return null;

  const dismiss = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('mcp') === shareParam) {
      url.searchParams.delete('mcp');
      window.history.replaceState(window.history.state, '', url.toString());
    }
    onDismiss();
  };

  const confirm = () => {
    const { appSettings, setAppSettings } = useSettingsStore.getState();
    const existing = appSettings.mcpServers ?? [];
    const next = [
      ...existing,
      ...dedupeServersById(
        pending,
        existing.map((server) => server.id),
      ),
    ];
    setAppSettings({ ...appSettings, mcpServers: next });
    dismiss();
  };

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle>
          <Link2 size={20} className="shrink-0 text-[var(--theme-text-link)]" aria-hidden="true" />
          {t('settingsMcpShareTitle')}
        </AlertDialogTitle>
        <AlertDialogDescription>{t('settingsMcpShareBody')}</AlertDialogDescription>
        <ul className="custom-scrollbar mt-3 max-h-[min(35dvh,14rem)] space-y-2 overflow-auto rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] p-3 text-sm [@media(max-height:480px)]:max-h-[22dvh]">
          {pending.map((server) => (
            <li key={server.id} className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 wrap-anywhere font-medium">{server.name}</span>
              <span className="shrink-0 font-mono text-xs text-[var(--theme-text-secondary)]">
                {server.transport.toUpperCase()}
              </span>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="mcp-share-cancel">{t('settingsMcpCancel')}</AlertDialogCancel>
          <Button data-testid="mcp-share-confirm" onClick={confirm}>
            {t('settingsMcpShareAction')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
