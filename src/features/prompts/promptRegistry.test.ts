import { describe, expect, it } from 'vitest';
import {
  isTaskSuggestionSystemInstruction,
  loadDeepSearchSystemPrompt,
  loadOpenUiSystemPrompt,
  loadTaskSuggestionSystemPrompt,
} from './promptRegistry';

describe('promptRegistry', () => {
  it('does not force Markdown formatting in the Deep Search prompt', async () => {
    const prompt = await loadDeepSearchSystemPrompt();

    expect(prompt).not.toMatch(/markdown/i);
  });

  it('loads the OpenUI answer and form protocol', async () => {
    const prompt = await loadOpenUiSystemPrompt();
    expect(prompt).toContain('openui-lang');
    expect(prompt).toContain('Form');
    expect(prompt).toContain('Comparison');
    expect(prompt).not.toContain('amc-live-artifact-');
  });

  it('recognizes task suggestion instruction markers', () => {
    expect(isTaskSuggestionSystemInstruction('[Task Directive - translate]\n### Bilingual Translation')).toBe(true);
    expect(isTaskSuggestionSystemInstruction('[Task Directive]')).toBe(true);
    expect(isTaskSuggestionSystemInstruction('Some other instruction')).toBe(false);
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
