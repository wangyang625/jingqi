// 动态生成近 4 个月的真实示例数据（用于新用户快速体验日历预测与趋势图表）
import type { AppData, DailyLog, PeriodRecord } from '../types/tracker';
import { DEFAULT_SETTINGS } from '../utils/cycleEngine';
import { addDays, getTodayStr } from '../utils/dateUtils';

export function createSampleData(todayStr = getTodayStr()): AppData {
  // 让最近一次经期落在约 24 天前，使当前处于“经前关怀期 (PMS)”或临近下次经期，视觉呈现最直观
  const latestStart = addDays(todayStr, -24);
  const p3Start = addDays(latestStart, -28);
  const p2Start = addDays(p3Start, -29);
  const p1Start = addDays(p2Start, -27);

  const periods: PeriodRecord[] = [
    { id: 'sample-1', startDate: p1Start, endDate: addDays(p1Start, 4) },
    { id: 'sample-2', startDate: p2Start, endDate: addDays(p2Start, 4) },
    { id: 'sample-3', startDate: p3Start, endDate: addDays(p3Start, 5) },
    { id: 'sample-4', startDate: latestStart, endDate: addDays(latestStart, 4) },
  ];

  const logs: Record<string, DailyLog> = {};
  const sampleDays: Array<Omit<DailyLog, 'updatedAt'>> = [
    {
      date: latestStart,
      flow: 'medium',
      pain: 2,
      mood: ['怕冷', '黏人'],
      symptoms: ['小腹坠痛', '腰酸'],
      habits: ['喝了红糖姜茶', '贴了暖宝宝'],
      note: '第一天有点疼，晚上帮她热敷了二十分钟舒服很多。',
    },
    {
      date: addDays(latestStart, 1),
      flow: 'heavy',
      pain: 2,
      mood: ['疲惫'],
      symptoms: ['小腹坠痛', '易困'],
      habits: ['多喝温水', '早睡'],
      note: '流量较多，换了加长夜用卫生巾。',
    },
    {
      date: addDays(latestStart, 2),
      flow: 'medium',
      pain: 1,
      mood: ['平静'],
      symptoms: ['轻微腰酸'],
      habits: ['喝了温牛奶'],
      note: '疼痛缓解了不少，胃口恢复。',
    },
    {
      date: addDays(latestStart, 14),
      flow: 'none',
      pain: 0,
      mood: ['开心', '元气满满'],
      symptoms: [],
      habits: ['散步运动'],
      note: '一起去吃了想吃的火锅和散步。',
    },
    {
      date: addDays(todayStr, -1),
      flow: 'none',
      pain: 1,
      mood: ['略敏感', '想吃甜食'],
      symptoms: ['胸胀', '轻微爆痘'],
      habits: ['没喝冷饮', '早睡'],
      note: '快到生理期了，提前买了草莓和暖贴备用。',
    },
  ];

  const nowIso = new Date().toISOString();
  for (const item of sampleDays) {
    logs[item.date] = { ...item, updatedAt: nowIso };
  }

  return {
    version: 1,
    periods,
    logs,
    careChecklist: {
      [todayStr]: ['check-pads'],
    },
    settings: {
      ...DEFAULT_SETTINGS,
    },
  };
}
