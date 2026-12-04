import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppSettings } from '@/test/data/factories';
import { insertCitations } from '@/components/message/grounded-response/groundingSources';
import { buildChatInputSubmitText } from '@/utils/chat-input/chatInputContent';
import { createDecisionTemplate } from '@/utils/chat/decisionPrompt';
import { createGeminiDecision } from './decisionApi';
import { startDeepResearch, resumeDeepResearch } from './researchApi';

const fetchMock = vi.fn<typeof fetch>();
const baseUrl = 'https://gemini-relay.example.test';
const params = (modelId: string, text: string, signal = new AbortController().signal) => ({
  appSettings: createAppSettings({
    useCustomApiConfig: true,
    useApiProxy: true,
    apiProxyUrl: `${baseUrl}/v1beta`,
    serverAccessPassword: 'deployment-password',
  }),
  apiKey: 'my-api-key',
  files: [],
  modelId,
  text,
  signal,
});

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Gemini Decision', () => {
  it('sends the typed question templates and preserves probabilities and token usage in the result', async () => {
    const questions = {
      color: { type: 'choice', instructions: 'Which color?', criteria: { blue: 'Blue', red: 'Red' } },
    };
    fetchMock.mockResolvedValueOnce(
      Response.json({
        answers: {
          color: { type: 'choice', choice: 'blue', probabilities: { blue: 0.98, red: 0.02 }, confidence: 0.98 },
        },
        usage: { total_input_tokens: 24, total_output_tokens: 0, total_tokens: 24 },
      }),
    );

    const result = await createGeminiDecision(
      params('models/gemini-decision-1', `\`\`\`json\n${JSON.stringify({ input: 'Blue square', questions })}\n\`\`\``),
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${baseUrl}/v1beta/decisions`);
    expect(init?.headers).toEqual({ 'content-type': 'application/json', 'x-goog-api-key': 'my-api-key' });
    expect(JSON.parse(String(init?.body))).toEqual({ model: 'gemini-decision-1', input: 'Blue square', questions });
    expect(result).toMatchObject({ promptTokens: 24, completionTokens: 0, totalTokens: 24 });
    expect(result.content).toContain('"choice": "blue"');
    expect(result.content).toContain('"confidence": 0.98');
  });

  it('separates context from the question and handles errors embedded in HTTP 200', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: { message: 'Decision account unavailable' } }));
    await expect(
      createGeminiDecision(params('gemini-decision-1', 'Blue square.\n\nRed circle.\n\nIs the square blue?')),
    ).rejects.toThrow('Decision account unavailable');
    const [, init] = fetchMock.mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      model: 'gemini-decision-1',
      input: 'Blue square.\n\nRed circle.',
      questions: { result: { type: 'noul', instructions: 'Is the square blue?' } },
    });
  });

  it('keeps a choice template when the composer prepends message quotes', async () => {
    const modelId = 'gemini-decision-1';
    const options = { blue: 'Blue', red: 'Red' };
    const template = createDecisionTemplate('choice', 'Use the quoted evidence.', 'What color?', options);
    const text = buildChatInputSubmitText({
      modelId,
      inputText: template,
      quotes: ['The square is blue.\nIt is beside a circle.', 'The circle is red.'],
    });
    fetchMock.mockResolvedValueOnce(Response.json({ answers: { result: { type: 'choice', choice: 'blue' } } }));

    await createGeminiDecision(params(modelId, text));
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.input).toContain('> The square is blue.');
    expect(body.input).toContain('> The circle is red.');
    expect(body.input).not.toContain('```');
    expect(body.questions).toEqual({ result: { type: 'choice', instructions: 'What color?', criteria: options } });
  });
});

describe('Deep Research', () => {
  it('starts one background task, retries polling, and preserves citations across Unicode text blocks', async () => {
    vi.useFakeTimers();
    const url = 'https://source.example.test/research';
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: 'research/1', status: 'in_progress' }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          status: 'completed',
          steps: [
            { type: 'thought', content: [{ type: 'text', text: 'Hide internal thoughts.' }] },
            {
              type: 'model_output',
              content: [
                { type: 'text', text: '中文' },
                {
                  type: 'text',
                  text: '来源。',
                  annotations: [
                    { type: 'url_citation', url, end_index: 9, title: 'Research website' },
                    { type: 'url_citation', url },
                    { type: 'url_citation', url: 'javascript:alert(1)' },
                  ],
                },
              ],
            },
          ],
        }),
      );

    const onStarted = vi.fn();
    const pending = startDeepResearch(params('deep-research-max-preview-04-2026', 'Research a topic'), onStarted);
    await vi.advanceTimersByTimeAsync(15_000);
    const result = await pending;
    expect(onStarted).toHaveBeenCalledWith('research/1', expect.any(Number));
    expect(fetchMock.mock.calls.map(([requestUrl, init]) => [requestUrl, init?.method])).toEqual([
      [`${baseUrl}/v1beta/interactions`, 'POST'],
      [`${baseUrl}/v1beta/interactions/research%2F1`, 'GET'],
      [`${baseUrl}/v1beta/interactions/research%2F1`, 'GET'],
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      agent: 'deep-research-max-preview-04-2026',
      background: true,
      store: true,
    });
    expect(result.content).toBe('中文\n\n来源。');
    expect(result.groundingMetadata.groundingChunks).toEqual([{ web: { uri: url, title: 'Research website' } }]);
    expect(insertCitations(result.content, result.groundingMetadata)).toMatch(/中文\n\n来源。.*\[1\]/);
  });

  it('resumes an interaction by id and never posts a second research job', async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Resumed report' }] }],
      }),
    );
    const input = params('deep-research-preview-04-2026', 'Research a topic');
    await expect(resumeDeepResearch(input, 'existing-id', input.signal, Date.now())).resolves.toMatchObject({
      content: 'Resumed report',
    });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${baseUrl}/v1beta/interactions/existing-id`,
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('retrieves a finished report after an extended browser suspension', async () => {
    const input = params('deep-research-preview-04-2026', 'Research a topic');
    fetchMock.mockResolvedValueOnce(
      Response.json({
        status: 'completed',
        steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Finished while the browser slept' }] }],
      }),
    );

    await expect(
      resumeDeepResearch(input, 'existing-id', input.signal, Date.now() - 2 * 60 * 60_000),
    ).resolves.toMatchObject({ content: 'Finished while the browser slept' });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      `${baseUrl}/v1beta/interactions/existing-id`,
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('checks the final status before declaring a timeout and cancelling an overdue job', async () => {
    const input = params('deep-research-max-preview-04-2026', 'Research a topic');
    fetchMock
      .mockResolvedValueOnce(Response.json({ id: 'existing-id', status: 'in_progress' }))
      .mockResolvedValueOnce(Response.json({ id: 'existing-id', status: 'cancelled' }));

    await expect(resumeDeepResearch(input, 'existing-id', input.signal, Date.now() - 2 * 60 * 60_000)).rejects.toThrow(
      'Deep Research exceeded the time limit.',
    );
    expect(fetchMock.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      [`${baseUrl}/v1beta/interactions/existing-id`, 'GET'],
      [`${baseUrl}/v1beta/interactions/existing-id/cancel`, 'POST'],
    ]);
  });

  it('cancels on the server when Stop is pressed before the create response returns', async () => {
    let acknowledgeStart: (value: Response) => void = () => undefined;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          acknowledgeStart = resolve;
        }),
    );
    fetchMock.mockResolvedValueOnce(Response.json({ id: 'cancel-me', status: 'cancelled' }));
    const controller = new AbortController();
    const onStarted = vi.fn();
    const pending = startDeepResearch(
      params('deep-research-preview-04-2026', 'Research a topic', controller.signal),
      onStarted,
    );
    const assertion = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    controller.abort();
    acknowledgeStart(Response.json({ id: 'cancel-me', status: 'in_progress' }));
    await assertion;
    expect(onStarted).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${baseUrl}/v1beta/interactions/cancel-me/cancel`,
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
