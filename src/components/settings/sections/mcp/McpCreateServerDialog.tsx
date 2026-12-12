import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shared/Dialog';
import { Select } from '@/components/shared/Select';
import { SETTINGS_OUTLINE_BUTTON_CLASS, SETTINGS_PRIMARY_ACTION_BUTTON_CLASS } from '@/constants/buttonClasses';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';
import { useI18n } from '@/contexts/I18nContext';
import type { McpServerConfig, McpServerTransport } from '@/types';
import { isValidMcpHttpUrl } from '../../../../../shared/mcpServerConfig';
import { createMcpServer, MCP_INPUT_BASE_CLASSES } from './mcpSectionShared';

interface McpCreateServerDialogProps {
  initialTransport: McpServerTransport;
  onCreate: (server: McpServerConfig) => void;
}

export function McpCreateServerDialog({ initialTransport, onCreate }: McpCreateServerDialogProps) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [transport, setTransport] = useState(initialTransport);
  const [url, setUrl] = useState('');
  const [command, setCommand] = useState('');
  const [stdioCapability, setStdioCapability] = useState<'checking' | 'unavailable' | 'selectable'>('checking');
  const saved = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(4_000)]);
    const checkStdio = async () => {
      try {
        const response = await fetch('/api/health', { signal, cache: 'no-store' });
        const data = response.ok ? ((await response.json()) as { capabilities?: { mcpStdio?: boolean } } | null) : null;
        if (!controller.signal.aborted) {
          setStdioCapability(data?.capabilities?.mcpStdio === false ? 'unavailable' : 'selectable');
        }
      } catch {
        if (!controller.signal.aborted) setStdioCapability('selectable');
      }
    };
    void checkStdio();
    return () => controller.abort();
  }, []);

  const selectedTransport = transport === 'stdio' && stdioCapability === 'unavailable' ? 'http' : transport;
  const usesStdio = selectedTransport === 'stdio';
  const waitingForStdio = usesStdio && stdioCapability === 'checking';
  const endpoint = usesStdio ? command.trim() : url.trim();
  const fieldClassName = `${MCP_INPUT_BASE_CLASSES} ${SETTINGS_INPUT_CLASS}`;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saved.current || waitingForStdio || !endpoint || (!usesStdio && !isValidMcpHttpUrl(endpoint))) return;
    saved.current = true;
    onCreate(createMcpServer(name.trim() || t('settingsMcpNewServer'), selectedTransport, endpoint));
  };

  return (
    <DialogContent
      showCloseButton={false}
      closeLabel={t('close')}
      className="max-h-[calc(100dvh-2rem)] max-w-md overflow-y-auto p-4 sm:p-5"
      onCloseAutoFocus={(event) => {
        if (saved.current) event.preventDefault();
      }}
    >
      <DialogTitle>{t('settingsMcpAddServer')}</DialogTitle>
      <DialogDescription className="mt-1">{t('settingsMcpCreateDescription')}</DialogDescription>

      <form className="mt-4 space-y-3" onSubmit={handleSubmit}>
        <label className="block space-y-1 text-sm">
          <span>{t('settingsMcpServerName')}</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('settingsMcpNewServer')}
            className={fieldClassName}
          />
        </label>
        <Select
          label={t('settingsMcpTransport')}
          value={selectedTransport}
          onChange={(event) => setTransport(event.target.value as McpServerTransport)}
        >
          <option value="http">{t('settingsMcpFilterHttp')}</option>
          <option value="sse">{t('settingsMcpTransportSse')}</option>
          <option value="stdio" disabled={stdioCapability !== 'selectable'}>
            {t('settingsMcpTransportStdio')}
          </option>
        </Select>
        {stdioCapability === 'unavailable' && (
          <p className="text-xs text-[var(--theme-text-secondary)]">{t('settingsMcpStdioUnavailable')}</p>
        )}
        <label className="block space-y-1 text-sm">
          <span>{t(usesStdio ? 'settingsMcpCommand' : 'settingsMcpUrl')}</span>
          <input
            key={usesStdio ? 'command' : 'url'}
            type={usesStdio ? 'text' : 'url'}
            pattern={usesStdio ? undefined : 'https?://.+'}
            value={usesStdio ? command : url}
            onChange={(event) => (usesStdio ? setCommand : setUrl)(event.target.value)}
            placeholder={usesStdio ? 'npx' : 'https://example.com/mcp'}
            className={`${fieldClassName} font-mono`}
            spellCheck={false}
            required
          />
        </label>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <DialogClose asChild>
            <button type="button" className={SETTINGS_OUTLINE_BUTTON_CLASS}>
              {t('cancel')}
            </button>
          </DialogClose>
          <button type="submit" className={SETTINGS_PRIMARY_ACTION_BUTTON_CLASS} disabled={waitingForStdio}>
            {t('save')}
          </button>
        </div>
      </form>
    </DialogContent>
  );
}
