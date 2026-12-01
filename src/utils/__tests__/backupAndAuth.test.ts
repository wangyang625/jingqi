import { describe, expect, it } from 'vitest';
import { createSampleData } from '../../data/sampleData';
import { buildBackupCsv, parseAndValidateBackup, serializeBackupJson } from '../backup';
import { predictFutureCycles } from '../cycleEngine';
import { buildReminderIcs } from '../icsExport';
import { hashPin } from '../pinAuth';

describe('backup, icsExport & pinAuth', () => {
  it('JSON 备份序列化与导入校验应保持数据完整', () => {
    const sample = createSampleData('2026-12-01');
    const json = serializeBackupJson(sample);
    const parsed = parseAndValidateBackup(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.periods).toHaveLength(sample.periods.length);
      expect(Object.keys(parsed.data.logs)).toHaveLength(Object.keys(sample.logs).length);
      expect(parsed.data.settings.partnerName).toBe(sample.settings.partnerName);
    }
  });

  it('遇到非法 JSON 或错误日期应返回明确中文报错', () => {
    const badJson = parseAndValidateBackup('{not valid');
    expect(badJson.ok).toBe(false);

    const badDate = parseAndValidateBackup(
      JSON.stringify({ periods: [{ id: '1', startDate: '2026-02-31' }] })
    );
    expect(badDate.ok).toBe(false);
    if (!badDate.ok) {
      expect(badDate.error).toContain('日期格式无效');
    }
  });

  it('CSV 导出带有 UTF-8 BOM 且包含经期和日志内容', () => {
    const sample = createSampleData('2026-12-01');
    const csv = buildBackupCsv(sample);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('经期区间');
    expect(csv).toContain('每日状态');
  });

  it('ICS 导出包含标准 VCALENDAR 与经期/排卵日提醒事件', () => {
    const sample = createSampleData('2026-12-01');
    const preds = predictFutureCycles(sample.periods, sample.settings, 2);
    const ics = buildReminderIcs(preds, sample.settings);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('预计排卵日');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('PIN 哈希稳定且带盐值区分', async () => {
    const h1 = await hashPin('1234', 'saltA');
    const h2 = await hashPin('1234', 'saltA');
    const h3 = await hashPin('1234', 'saltB');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toHaveLength(64);
  });
});
