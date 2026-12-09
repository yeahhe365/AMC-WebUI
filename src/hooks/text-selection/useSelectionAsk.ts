import { useCallback, useMemo, useRef, useState } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import { useModelPreferencesStore } from '@/stores/modelPreferencesStore';
import { resolveChatApiRoute, isUnavailableThirdPartyRoute } from '@/utils/chat/chatApiRoute';
import { getKeyForRequest, formatApiKeyErrorMessage } from '@/utils/api/apiKeySelection';
import { buildGenerationConfig } from '@/services/api/generationConfig';
import { sendStatelessMessageStreamApi } from '@/services/api/chatApi';
import { sendOpenAICompatibleMessageStream } from '@/services/api/protocols/openai-compatible/openaiCompatibleApi';
import { sendOpenAIResponsesStream } from '@/services/api/protocols/openai-responses/openaiResponsesApi';
import { sendAnthropicMessageStream } from '@/services/api/protocols/anthropic/anthropicApi';
import { getProxyProviderHeader } from '@/utils/third-party/thirdPartyApiProviders';
import { getErrorMessage } from '@/utils/errorMessage';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { DEFAULT_CHAT_SETTINGS } from '@/constants/settingsDefaults';
import { GEMINI_PROVIDER_ID, type AppSettings, type ModelOption } from '@/types';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
import { findSelectionAskModel, getSelectionAskModels } from '@/utils/text-selection/selectionAskModel';

const resolveSelectionAskModel = (settings: AppSettings, customModels: ModelOption[] | null) =>
  findSelectionAskModel(settings, getSelectionAskModels(settings, customModels ?? getDefaultModelOptions()));

export function useSelectionAsk() {
  const { t } = useI18n();
  const settings = useSettingsStore((state) => state.appSettings);
  const customModels = useModelPreferencesStore((state) => state.customModels);
  const model = useMemo(() => resolveSelectionAskModel(settings, customModels), [settings, customModels]);
  const [answer, setAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const answerRef = useRef('');

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
  }, []);

  const reset = useCallback(() => {
    cancel();
    setAnswer('');
    answerRef.current = '';
    setError(null);
  }, [cancel]);

  const ask = useCallback(
    async (selectedText: string, question: string) => {
      const trimmedSelection = selectedText.trim();
      const trimmedQuestion = question.trim();
      if (!trimmedSelection || !trimmedQuestion) return;

      cancel();
      setAnswer('');
      answerRef.current = '';
      setError(null);
      setIsLoading(true);

      const appSettings = useSettingsStore.getState().appSettings;
      const selectedModel = resolveSelectionAskModel(appSettings, useModelPreferencesStore.getState().customModels);
      if (!selectedModel) {
        setError(
          t(
            appSettings.selectionAskModelId?.trim() ? 'selectionAskModelUnavailable' : 'selectionAskModelConfigureHint',
          ),
        );
        setIsLoading(false);
        return;
      }

      // 构造代理 ChatSettings，仅用于路由与鉴权（复用现有 resolveChatApiRoute/getKeyForRequest）
      const selectionAskSettings = {
        ...DEFAULT_CHAT_SETTINGS,
        modelId: selectedModel.id,
        providerId: selectedModel.providerId ?? GEMINI_PROVIDER_ID,
        // 继承可能影响 SystemInstruction/temperature 等的 appSettings 值，保持与主对话一致
        temperature: appSettings.temperature,
        topP: appSettings.topP,
        topK: appSettings.topK,
        thinkingLevel: appSettings.thinkingLevel,
        thinkingBudget: appSettings.thinkingBudget,
        systemInstruction: appSettings.systemInstruction,
        ttsVoice: appSettings.ttsVoice,
      };

      const apiRoute = resolveChatApiRoute(appSettings, selectionAskSettings);

      if (isUnavailableThirdPartyRoute(apiRoute)) {
        setError(t('selectionAskModelUnavailable'));
        setIsLoading(false);
        return;
      }

      const keyResult = getKeyForRequest(appSettings, selectionAskSettings);
      if ('error' in keyResult) {
        setError(`${formatApiKeyErrorMessage(keyResult.error, t)} ${t('selectionAskModelConfigureHint')}`);
        setIsLoading(false);
        return;
      }

      const apiModelId = apiRoute.modelId || selectedModel.id;
      const provider = apiRoute.provider ?? null;

      // 超长选区截断，防止 prompt 超限 413
      const MAX_SELECTION_CHARS = 6000;
      const truncatedForPrompt =
        trimmedSelection.length > MAX_SELECTION_CHARS
          ? `${trimmedSelection.slice(0, MAX_SELECTION_CHARS)}\n\n${interpolate(t('selectionAskTruncated'), { limit: MAX_SELECTION_CHARS })}`
          : trimmedSelection;
      const prompt = interpolate(t('selectionAskInstruction'), {
        selection: truncatedForPrompt,
        question: trimmedQuestion,
      });

      // Minimal history, single user turn
      const history: never[] = [];
      const parts = [{ text: prompt }];
      const abortController = new AbortController();
      abortRef.current = abortController;

      // Build a lightweight config (reuse generation config but without tools)
      let requestConfig: unknown;
      try {
        requestConfig = await buildGenerationConfig({
          settings: selectionAskSettings,
          modelId: apiModelId,
          aspectRatio: '1:1',
          imageOutputMode: 'IMAGE_TEXT' as const,
          isLocalPythonEnabled: false,
        });
        // Strip tools if any
        if (
          requestConfig &&
          typeof requestConfig === 'object' &&
          'tools' in (requestConfig as Record<string, unknown>)
        ) {
          delete (requestConfig as Record<string, unknown>).tools;
        }
      } catch {
        requestConfig = undefined;
      }

      if (abortController.signal.aborted) return;

      // 回调必须确认自己仍代表当前请求：发起新 ask / 用户 cancel 后，底层流仍可能
      // 补发 onComplete/onPart（OpenAI 兼容路径 abort 早退时会直接调 onComplete），
      // 不加守卫会把新请求的 isLoading 清掉、abortRef 置空，甚至污染新答案。
      const isCurrentRequest = () => abortRef.current === abortController;

      const onPart = (part: { text?: string }) => {
        if (!isCurrentRequest()) return;
        if (part.text) {
          answerRef.current += part.text;
          setAnswer(answerRef.current);
        }
      };
      const onThoughtChunk = () => {};
      const onError = (requestError: Error) => {
        if (!isCurrentRequest()) return;
        setError(requestError.message || t('askError'));
        setIsLoading(false);
        abortRef.current = null;
      };
      const onComplete = () => {
        if (!isCurrentRequest()) return;
        setIsLoading(false);
        abortRef.current = null;
      };

      try {
        if (provider) {
          const providerConfig = {
            baseUrl: provider.baseUrl,
            templateId: provider.templateId,
            systemInstruction: selectionAskSettings.systemInstruction,
            temperature: selectionAskSettings.temperature,
            topP: selectionAskSettings.topP,
            thinkingLevel: selectionAskSettings.thinkingLevel,
            thinkingBudget: selectionAskSettings.thinkingBudget,
            extraHeaders: provider.extraHeaders,
          };
          const providerId = getProxyProviderHeader(provider.templateId);
          const isAnthropic = provider.protocol === 'anthropic';
          const isOpenAIResponses = provider.protocol === 'openai-responses';
          if (isAnthropic) {
            await sendAnthropicMessageStream(
              keyResult.key,
              apiModelId,
              history as never,
              parts as never,
              providerConfig,
              abortController.signal,
              onPart as never,
              onThoughtChunk as never,
              onError,
              onComplete,
              'user',
              providerId,
            );
          } else if (isOpenAIResponses) {
            await sendOpenAIResponsesStream(
              keyResult.key,
              apiModelId,
              history as never,
              parts as never,
              providerConfig,
              abortController.signal,
              onPart as never,
              onThoughtChunk as never,
              onError,
              onComplete,
              'user',
              providerId,
            );
          } else {
            await sendOpenAICompatibleMessageStream(
              keyResult.key,
              apiModelId,
              history as never,
              parts as never,
              providerConfig,
              abortController.signal,
              onPart as never,
              onThoughtChunk as never,
              onError,
              onComplete,
              'user',
              providerId,
            );
          }
        } else {
          await sendStatelessMessageStreamApi(
            keyResult.key,
            apiModelId,
            history as never,
            parts as never,
            requestConfig,
            abortController.signal,
            onPart as never,
            onThoughtChunk as never,
            onError,
            onComplete,
            'user',
            undefined,
            undefined,
          );
        }
      } catch (streamError) {
        if (!abortController.signal.aborted) {
          setError(getErrorMessage(streamError));
          setIsLoading(false);
        }
      }
    },
    [cancel, t],
  );

  return { model, answer, isLoading, error, ask, cancel, reset, setAnswer, setError };
}
