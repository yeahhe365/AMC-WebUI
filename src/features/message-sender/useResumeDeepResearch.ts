import { useEffect, type MutableRefObject } from 'react';
import type { AppSettings, ChatMessage, ChatSettings } from '@/types';
import { resumeDeepResearch } from '@/services/api/generation/researchApi';
import { TAB_ID } from '@/stores/sync/tabIdentity';
import { updateMessageInSession } from '@/utils/chat/sessionMutations';
import { hasActiveGenerationJobForSession } from './activeGenerationJobs';
import { completeResearchMessage } from './geminiTaskStrategy';
import { GENERATION_LEASE_TTL_MS, readGenerationLease } from './generationLease';
import type { MessageLifecycleRunner } from './messagePipeline';
import type { MessageSenderTranslator, SessionsUpdater } from './messageSenderTypes';
import { clearPendingResearch, readPendingResearch, resolvePendingResearchKey } from './pendingResearch';

interface ResumeDeepResearchOptions {
  appSettings: AppSettings;
  chatSettings: ChatSettings;
  activeSessionId: string | null;
  messages: ChatMessage[];
  activeJobs: MutableRefObject<Map<string, AbortController>>;
  runMessageLifecycle: MessageLifecycleRunner;
  updateAndPersistSessions: SessionsUpdater;
  t: MessageSenderTranslator;
}

export const useResumeDeepResearch = ({
  appSettings,
  chatSettings,
  activeSessionId,
  messages,
  activeJobs,
  runMessageLifecycle,
  updateAndPersistSessions,
  t,
}: ResumeDeepResearchOptions) => {
  useEffect(() => {
    if (!activeSessionId) return;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const resume = () => {
      const job = readPendingResearch(activeSessionId);
      if (!job || hasActiveGenerationJobForSession(activeJobs, activeSessionId)) return;
      if (!messages.some((message) => message.id === job.generationId && message.isLoading)) return;

      const lease = readGenerationLease(activeSessionId);
      if (lease && lease.tabId !== TAB_ID) {
        // The original tab may have closed without releasing its lease. Retry
        // when it expires, and let a heartbeat from a live tab defer takeover.
        retryTimer = setTimeout(resume, Math.max(1, lease.ts + GENERATION_LEASE_TTL_MS - Date.now()));
        return;
      }

      const controller = new AbortController();
      let started = false;
      void runMessageLifecycle({
        sessionId: activeSessionId,
        generationId: job.generationId,
        abortController: controller,
        errorPrefix: t('messageSenderApiErrorPrefix'),
        execute: async () => {
          started = true;
          const apiKey = resolvePendingResearchKey(job, appSettings, chatSettings);
          if (!apiKey) throw new Error(t('chatResearchResumeConfig'));
          const result = await resumeDeepResearch({ appSettings, apiKey }, job.id, controller.signal, job.startedAt);
          controller.signal.throwIfAborted();
          updateAndPersistSessions((previous) =>
            updateMessageInSession(previous, activeSessionId, job.generationId, completeResearchMessage(result, t)),
          );
        },
      }).finally(() => {
        if (started) clearPendingResearch(activeSessionId, job.generationId);
      });
    };
    resume();
    return () => clearTimeout(retryTimer);
  }, [
    activeJobs,
    activeSessionId,
    appSettings,
    chatSettings,
    messages,
    runMessageLifecycle,
    t,
    updateAndPersistSessions,
  ]);
};
