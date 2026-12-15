import React from 'react';
import { ShieldAlert } from 'lucide-react';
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
import { useMcpApprovalStore } from '@/stores/mcp/mcpApprovalStore';

/**
 * Escape and the deny button resolve the pending request as an explicit deny so
 * awaiting callers are never left hanging.
 */
export const McpToolApprovalDialog: React.FC = () => {
  const { t } = useI18n();
  const pending = useMcpApprovalStore((state) => state.pending);
  const resolveApproval = useMcpApprovalStore((state) => state.resolveApproval);

  if (!pending) return null;

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) resolveApproval('deny');
      }}
    >
      <AlertDialogContent>
        <AlertDialogTitle>
          <ShieldAlert size={20} className="shrink-0 text-[var(--theme-text-warning)]" aria-hidden="true" />
          {t('mcpApprovalTitle')}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {pending.request.serverName} · <span className="font-mono">{pending.request.toolName}</span>
        </AlertDialogDescription>
        <pre className="custom-scrollbar mt-3 max-h-[min(35dvh,14rem)] overflow-auto rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-secondary)] p-3 text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere [@media(max-height:480px)]:max-h-[26dvh]">
          {JSON.stringify(pending.request.args, null, 2)}
        </pre>
        <AlertDialogFooter className="max-sm:[&>button]:w-full sm:grid sm:grid-cols-[auto_1fr_1fr] [@media(max-height:480px)]:mt-3">
          <AlertDialogCancel>{t('mcpApprovalDeny')}</AlertDialogCancel>
          <Button onClick={() => resolveApproval('allow-once')}>{t('mcpApprovalAllowOnce')}</Button>
          <Button
            variant="secondary"
            data-testid="mcp-approval-session"
            onClick={() => resolveApproval('allow-session')}
          >
            {t('mcpApprovalAllowSession')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
