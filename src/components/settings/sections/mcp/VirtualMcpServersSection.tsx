import React from 'react';
import { useI18n } from '@/contexts/I18nContext';
import type { VirtualMcpServer } from '@/features/mcp/virtualMcpRegistry';
import { VirtualMcpServerCard } from './VirtualMcpServerCard';
import { SETTINGS_SECTION_CARD_CLASS } from '@/constants/designTokens';

interface VirtualMcpServersSectionProps {
  virtualServers: VirtualMcpServer[];
  expandedCards: Set<string>;
  onToggleExpanded: (key: string) => void;
  isVirtualServerEnabled: (id: string) => boolean;
  onToggleEnabled: (id: string, enabled: boolean) => void;
}

export const VirtualMcpServersSection: React.FC<VirtualMcpServersSectionProps> = ({
  virtualServers,
  expandedCards,
  onToggleExpanded,
  isVirtualServerEnabled,
  onToggleEnabled,
}) => {
  const { t } = useI18n();

  if (virtualServers.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2" data-testid="virtual-mcp-section">
      <h3 className="px-1 text-xs font-semibold text-[var(--theme-text-secondary)]">
        {t('settingsMcpVirtualSectionTitle')}
      </h3>
      <div className={`${SETTINGS_SECTION_CARD_CLASS} divide-y divide-[var(--theme-border-secondary)]/50 max-sm:p-0`}>
        {virtualServers.map((virtualServer) => (
          <VirtualMcpServerCard
            key={virtualServer.id}
            server={virtualServer}
            isExpanded={expandedCards.has(`virtual-${virtualServer.id}`)}
            isEnabled={isVirtualServerEnabled(virtualServer.id)}
            onToggleExpanded={() => onToggleExpanded(`virtual-${virtualServer.id}`)}
            onToggleEnabled={(enabled) => onToggleEnabled(virtualServer.id, enabled)}
            t={t}
          />
        ))}
      </div>
    </div>
  );
};
