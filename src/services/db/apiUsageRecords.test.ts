import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DAY_MS = 24 * 60 * 60 * 1000;

const usageRecord = (timestamp: number, modelId: string) => ({
  timestamp,
  modelId,
  promptTokens: 1,
  completionTokens: 1,
});

describe('apiUsageRecords retention', () => {
  beforeEach(async () => {
    // `dbService` 在测试环境里是全局 mock（见 src/test/setup.ts），
    // 这里直接用真实模块的 clearApiUsage 清空，避免拿到空实现。
    vi.resetModules();
    const { clearApiUsage } = await import('./apiUsageRecords');
    await clearApiUsage();
  });

  afterEach(async () => {
    vi.resetModules();
  });

  // DB-5：这张表原本只进不出，用久了无界增长（日志那边只留 2 天）。
  // 裁剪没有独立入口，靠写入计数每 100 条触发一次。
  it('drops records older than the retention window on the 100th write', async () => {
    const { addApiUsageRecord, getApiUsageByTimeRange } = await import('./apiUsageRecords');
    const now = Date.now();

    await addApiUsageRecord(usageRecord(now - 400 * DAY_MS, 'expired'));
    await addApiUsageRecord(usageRecord(now - 10 * DAY_MS, 'recent'));
    for (let index = 0; index < 98; index += 1) {
      await addApiUsageRecord(usageRecord(now - index, `filler-${index}`));
    }

    const remaining = await getApiUsageByTimeRange(0, now + DAY_MS);
    expect(remaining.map((record) => record.modelId)).toContain('recent');
    expect(remaining.map((record) => record.modelId)).not.toContain('expired');
    expect(remaining).toHaveLength(99);
  });

  it('prunes automatically every 100 writes', async () => {
    const { addApiUsageRecord, getApiUsageByTimeRange } = await import('./apiUsageRecords');
    const now = Date.now();

    // 100 条全部落在保留期之外：第 100 次写入应当顺手把它们裁掉。
    for (let index = 0; index < 100; index += 1) {
      await addApiUsageRecord(usageRecord(now - 400 * DAY_MS + index, `old-${index}`));
    }

    expect(await getApiUsageByTimeRange(0, now + DAY_MS)).toHaveLength(0);
  });
});
