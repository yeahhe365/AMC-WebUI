import { describe, expect, it } from 'vitest';
import { readAnswerProgram } from '@/features/open-ui/answerProgram';
import { OPEN_UI_FENCE_LANGUAGE } from '@/utils/live-ui/openUiProtocol';
import { getMarkdownCodeBlocks } from '@/utils/markdown/markdownCodeBlocks';
import { loadDeepSearchSystemPrompt, loadOpenUiSystemPrompt, loadTaskSuggestionSystemPrompt } from './promptRegistry';

describe('promptRegistry', () => {
  it('does not force Markdown formatting in the Deep Search prompt', async () => {
    const prompt = await loadDeepSearchSystemPrompt();

    expect(prompt).not.toMatch(/markdown/i);
  });

  it('parses every built-in OpenUI example with the same rules as a finished answer', async () => {
    const prompt = await loadOpenUiSystemPrompt();
    expect(prompt).not.toContain('amc-live-artifact-');

    const parts = getMarkdownCodeBlocks(prompt).flatMap((block) => {
      expect(block).toMatchObject({ language: OPEN_UI_FENCE_LANGUAGE, closed: true, topLevel: true });
      const answer = readAnswerProgram(block.code);
      expect(answer, block.code).not.toBeNull();
      return answer?.children ?? [];
    });
    expect(parts.map((part) => part.typeName)).toEqual(
      expect.arrayContaining(['Text', 'KeyPoints', 'Flow', 'Comparison', 'Metric', 'Bars']),
    );
    expect(parts.find((part) => part.typeName === 'Form')?.props.fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'number' }),
        expect.objectContaining({ kind: 'select', required: true }),
        expect.objectContaining({ kind: 'checkbox', required: true }),
      ]),
    );
  });

  it('loads task suggestion system prompts in Chinese and English correctly', async () => {
    const translateZh = await loadTaskSuggestionSystemPrompt('translate', 'zh');
    expect(translateZh).toContain('[Task Directive - translate]');
    expect(translateZh).toContain('中英互译');
    expect(translateZh).toContain('专业翻译');

    const translateEn = await loadTaskSuggestionSystemPrompt('translate', 'en');
    expect(translateEn).toContain('[Task Directive - translate]');
    expect(translateEn).toContain('Bilingual Translation');
    expect(translateEn).toContain('professional translator');

    const ocrZh = await loadTaskSuggestionSystemPrompt('ocr', 'zh');
    expect(ocrZh).toContain('[Task Directive - ocr]');
    expect(ocrZh).toContain('Markdown');

    const summarizeEn = await loadTaskSuggestionSystemPrompt('summarize', 'en');
    expect(summarizeEn).toContain('[Task Directive - summarize]');
    expect(summarizeEn).toContain('single sentence');
  });
});
