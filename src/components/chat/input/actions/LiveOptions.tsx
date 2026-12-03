import { useId, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shared/Popover';
import { useChatInputContext } from '@/components/chat/input/ChatInputContext';
import { useI18n } from '@/contexts/I18nContext';
import {
  getGeminiApiBaseUrlForSettings,
  getNormalizedUpstreamBaseUrl,
  shouldAttachGeminiUpstreamHeader,
} from '@/services/api/geminiApiBaseUrl';
import { getServerAuthHeaders } from '@/services/api/apiAuthHeaders';
import { getLiveApiKey, SERVER_MANAGED_API_KEY } from '@/utils/api/apiKeySelection';
import { hasDeploymentApiContainer } from '@/runtime/runtimeConfig';
import { CHAT_INPUT_BUTTON_CLASS } from '@/constants/buttonClasses';

interface PresetVoice {
  id?: string;
  name?: string;
  displayName?: string;
  display_name?: string;
}

export function LiveOptions({ translation, connected }: { translation: boolean; connected: boolean }) {
  const {
    chatInput: { appSettings, currentChatSettings, setCurrentChatSettings },
  } = useChatInputContext();
  const { t } = useI18n();
  const [voices, setVoices] = useState<Array<{ id: string; label: string }>>([]);
  const [status, setStatus] = useState('');
  const voiceListId = useId();
  const [instruction, setInstruction] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadVoices = async () => {
    setLoading(true);
    setStatus('');
    try {
      const key =
        getLiveApiKey(appSettings, currentChatSettings) ??
        (hasDeploymentApiContainer() ? SERVER_MANAGED_API_KEY : null);
      if (!key) throw new Error('Missing API key');
      const baseUrl = getGeminiApiBaseUrlForSettings(appSettings);
      const upstream = shouldAttachGeminiUpstreamHeader(appSettings) ? getNormalizedUpstreamBaseUrl(appSettings) : null;
      const results = new Map<string, string>();
      const tokens = new Set<string>();
      let token: string | undefined;
      do {
        const query = new URLSearchParams({ type: 'prebuilt' });
        if (token) query.set('pageToken', token);
        const response = await fetch(`${baseUrl}/v1beta/voices?${query}`, {
          headers: {
            'x-goog-api-key': key,
            ...getServerAuthHeaders(appSettings.serverAccessPassword),
            ...(upstream ? { 'x-gemini-upstream-base-url': upstream } : {}),
          },
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error('Voice list request failed');
        const data: { voices?: PresetVoice[]; nextPageToken?: string; next_page_token?: string } =
          await response.json();
        for (const voice of data.voices ?? []) {
          const displayName = voice.displayName ?? voice.display_name;
          const id = (voice.id ?? voice.name ?? displayName)?.replace(/^voices\//, '');
          if (id && !/^(voice_|voicekey_)/i.test(id)) results.set(id, displayName ?? id);
        }
        token = data.nextPageToken ?? data.next_page_token;
        if (token && tokens.has(token)) break;
        if (token) tokens.add(token);
      } while (token);
      setVoices([...results].map(([id, label]) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label)));
      if (!results.size) setStatus(t('liveVoiceListError'));
    } catch {
      setStatus(t('liveVoiceListError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={CHAT_INPUT_BUTTON_CLASS}
          title={t('liveOptions')}
          aria-label={t('liveOptions')}
        >
          <Settings2 size={18} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3 p-3">
        {connected ? (
          <>
            <label className="block space-y-1">
              <span>{t('liveInstruction')}</span>
              <textarea
                className="w-full rounded border border-[var(--theme-border-primary)] bg-transparent p-2"
                value={instruction ?? currentChatSettings.systemInstruction ?? ''}
                onChange={(event) => setInstruction(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="underline disabled:opacity-60"
              disabled={instruction === null}
              onClick={() => {
                if (instruction === null) return;
                setCurrentChatSettings((previous) => ({ ...previous, systemInstruction: instruction }));
                setInstruction(null);
              }}
            >
              {t('liveApplyInstruction')}
            </button>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={currentChatSettings.isGoogleSearchEnabled || currentChatSettings.isDeepSearchEnabled}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setCurrentChatSettings((previous) => ({
                    ...previous,
                    isGoogleSearchEnabled: checked,
                    isDeepSearchEnabled: false,
                  }));
                }}
              />
              {t('liveSessionSearch')}
            </label>
          </>
        ) : (
          <>
            <label className="block space-y-1">
              <span>{t('livePresetVoice')}</span>
              <input
                className="w-full rounded border border-[var(--theme-border-primary)] bg-transparent p-1"
                list={voiceListId}
                value={currentChatSettings.livePresetVoice ?? ''}
                placeholder={t(translation ? 'liveMatchSpeakerVoice' : 'liveDefaultVoice')}
                onChange={(event) => {
                  const voice = event.target.value;
                  setCurrentChatSettings((previous) => ({ ...previous, livePresetVoice: voice }));
                }}
              />
            </label>
            <datalist id={voiceListId}>
              {voices.map(({ id, label }) => (
                <option key={id} value={id} label={label} />
              ))}
            </datalist>
            <button
              type="button"
              className="underline disabled:opacity-60"
              disabled={loading}
              onClick={() => void loadVoices()}
            >
              {t(loading ? 'liveLoadingVoices' : 'liveLoadVoices')}
            </button>
            {status && <p role="status">{status}</p>}
            {!translation && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={currentChatSettings.liveProactiveVideo ?? false}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    setCurrentChatSettings((previous) => ({ ...previous, liveProactiveVideo: enabled }));
                  }}
                />
                {t('liveProactiveVideo')}
              </label>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
