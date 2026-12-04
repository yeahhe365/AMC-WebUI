import { expect, test } from '@playwright/test';
import { DB_NAME, SESSIONS_STORE } from '@/services/db/dbSchema';
import { seedAppState } from './helpers/appHarness';

test('restores the same Deep Research job after its tab closes and preserves the report citations', async ({
  context,
  page,
}) => {
  const id = 'int-e2e-research';
  const topic = 'Compare the test findings.';
  const report = 'Both findings agree.';
  const sourceUrl = 'https://research.example.com/findings';
  let submissions = 0;
  let completedPolls = 0;
  let reportReady = false;

  await context.route('**/v1beta/interactions**', async (route) => {
    if (route.request().method() === 'POST' && route.request().url().endsWith('/interactions')) {
      submissions += 1;
      expect(route.request().postDataJSON()).toMatchObject({
        agent: 'deep-research-preview-04-2026',
        input: topic,
        background: true,
      });
      await route.fulfill({ json: { id, status: 'in_progress' } });
      return;
    }

    expect(route.request().method()).toBe('GET');
    expect(route.request().url()).toContain(`/interactions/${id}`);
    if (!reportReady) {
      await route.fulfill({ json: { id, status: 'in_progress' } });
      return;
    }

    completedPolls += 1;
    await route.fulfill({
      json: {
        id,
        status: 'completed',
        steps: [
          {
            type: 'model_output',
            content: [
              {
                type: 'text',
                text: report,
                annotations: [{ type: 'url_citation', url: sourceUrl, end_index: report.length }],
              },
            ],
          },
        ],
      },
    });
  });

  await seedAppState(page, {
    appSettings: {
      useCustomApiConfig: true,
      useApiProxy: true,
      apiProxyUrl: '/api/gemini',
      apiKey: 'e2e-key',
      isAutoTitleEnabled: false,
      language: 'en',
    },
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Current AI Model/ }).click();
  await page.getByRole('option', { name: /Deep Research(?! Max)/ }).click();
  await page.getByLabel('Chat message input').fill(topic);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page).toHaveURL(/\/chat\//);
  const chatUrl = page.url();
  const sessionId = new URL(chatUrl).pathname.split('/').pop()!;
  await page.waitForFunction(
    async ({ database, sessionStore, sessionId, id }) => {
      if (JSON.parse(localStorage.getItem(`amc.pending-research.${sessionId}`) || 'null')?.id !== id) return false;
      return new Promise((resolve) => {
        const open = indexedDB.open(database);
        open.onsuccess = () => {
          const db = open.result;
          const request = db.transaction(sessionStore).objectStore(sessionStore).get(sessionId);
          request.onsuccess = () =>
            resolve(request.result?.messages.some((message: { isLoading?: boolean }) => message.isLoading));
          request.onerror = () => resolve(false);
          db.close();
        };
        open.onerror = () => resolve(false);
      });
    },
    { database: DB_NAME, sessionStore: SESSIONS_STORE, sessionId, id },
  );
  await page.close();

  const reopened = await context.newPage();
  await reopened.clock.install();
  await reopened.goto(chatUrl);
  const reply = reopened.locator('[data-message-role="model"]');
  await expect(reply).toBeVisible();
  reportReady = true;
  await reopened.clock.fastForward('02:00:00');

  await expect(reply).toContainText(report);
  await expect(reply.locator(`a[href="${sourceUrl}"]`).first()).toBeAttached();
  expect(submissions).toBe(1);
  expect(completedPolls).toBe(1);
});
