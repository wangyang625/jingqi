import { describe, expect, it } from 'vitest';
import type { PeriodRecord } from '../../types/tracker';
import {
  DEFAULT_SETTINGS,
  computeCycleStats,
  getCareAdvice,
  getDayStatus,
  getTodaySummary,
  predictFutureCycles,
} from '../cycleEngine';
import { addDays, diffDays, formatLocalDate, getMonthGrid, isValidDateStr } from '../dateUtils';

describe('dateUtils 本地日期工具', () => {
  it('能正确校验合法与非法日期并保持本地日期加减准确', () => {
    expect(isValidDateStr('2026-02-28')).toBe(true);
    expect(isValidDateStr('2026-02-29')).toBe(false);
    expect(isValidDateStr('2026-13-01')).toBe(false);
    expect(addDays('2026-11-30', 2)).toBe('2026-12-02');
    expect(diffDays('2026-11-01', '2026-12-01')).toBe(30);
    expect(formatLocalDate(new Date(2026, 11, 1))).toBe('2026-12-01');
  });

  it('月历矩阵始终返回 42 格且每周一开头', () => {
    const grid = getMonthGrid(2026, 12);
    expect(grid).toHaveLength(42);
    // 2026-12-01 为周二，因此第 0 格应为 2026-11-30（周一）
    expect(grid[0].date).toBe('2026-11-30');
    expect(grid[1].date).toBe('2026-12-01');
    expect(grid[1].inCurrentMonth).toBe(true);
  });
});

describe('cycleEngine 周期计算与预测', () => {
  const samplePeriods: PeriodRecord[] = [
    { id: '1', startDate: '2026-08-01', endDate: '2026-08-05' }, // 5天
    { id: '2', startDate: '2026-08-29', endDate: '2026-09-02' }, // 间隔 28天，5天
    { id: '3', startDate: '2026-09-27', endDate: '2026-10-02' }, // 间隔 29天，6天
    // 故意插入一条间隔 90 天前的孤立早期记录，验证异常间隔过滤
    { id: '0', startDate: '2026-04-01', endDate: '2026-04-05' },
  ];

  it('自动过滤超长异常间隔并计算平均周期与经期天数', () => {
    const stats = computeCycleStats(samplePeriods, DEFAULT_SETTINGS);
    expect(stats.cycleCount).toBe(4);
    expect(stats.averageCycleLength).toBe(29); // (28 + 29) / 2 = 28.5 -> 29
    expect(stats.averagePeriodLength).toBe(5); // (5 + 5 + 6 + 5) / 4 = 5.25 -> 5
    expect(stats.shortestCycle).toBe(28);
    expect(stats.longestCycle).toBe(29);
    expect(stats.regularityLabel).toBe('非常规律');
  });

  it('准确预测未来周期、排卵日与 PMS 区间', () => {
    const preds = predictFutureCycles(samplePeriods, DEFAULT_SETTINGS, 3);
    expect(preds).toHaveLength(3);
    expect(preds[0].startDate).toBe(addDays('2026-09-27', 29)); // 2026-10-26
    expect(preds[0].endDate).toBe(addDays('2026-10-26', 4)); // 2026-10-30
    expect(preds[0].ovulationDate).toBe(addDays('2026-10-26', -14)); // 2026-10-12
    expect(preds[0].pmsStart).toBe('2026-10-21');
    expect(preds[0].pmsEnd).toBe('2026-10-25');
  });

  it('正确识别进行中经期、经前关怀期与推迟状态', () => {
    const ongoing: PeriodRecord[] = [
      { id: 'a', startDate: '2026-11-29' },
    ];
    const inPeriod = getTodaySummary('2026-12-01', ongoing, DEFAULT_SETTINGS);
    expect(inPeriod.phase).toBe('period');
    expect(inPeriod.periodDayIndex).toBe(3);

    const pmsSummary = getTodaySummary('2026-10-23', samplePeriods, DEFAULT_SETTINGS);
    expect(pmsSummary.phase).toBe('pms');
    expect(pmsSummary.daysUntilNextPeriod).toBe(3);

    const lateSummary = getTodaySummary('2026-10-29', samplePeriods, DEFAULT_SETTINGS);
    expect(lateSummary.phase).toBe('late');
    expect(lateSummary.daysUntilNextPeriod).toBe(-3);
  });

  it('日历单日状态与关怀建议生成正确', () => {
    const preds = predictFutureCycles(samplePeriods, DEFAULT_SETTINGS, 2);
    const actualDay = getDayStatus('2026-09-28', samplePeriods, preds, DEFAULT_SETTINGS);
    expect(actualDay.isActualPeriod).toBe(true);
    expect(actualDay.isPredictedPeriod).toBe(false);

    const ovDay = getDayStatus('2026-10-12', samplePeriods, preds, DEFAULT_SETTINGS);
    expect(ovDay.isOvulation).toBe(true);
    expect(ovDay.isFertile).toBe(true);

    const advice = getCareAdvice('period', 1);
    expect(advice.checklist.length).toBeGreaterThan(2);
    expect(advice.tips.length).toBeGreaterThan(0);
  });
});
