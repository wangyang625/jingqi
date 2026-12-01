// 经期统计、周期预测与阶段护理建议核心引擎
import type {
  CareAdvice,
  CyclePhase,
  CycleStats,
  DayStatus,
  PeriodRecord,
  PredictedCycle,
  TodaySummary,
  UserSettings,
} from '../types/tracker';
import { addDays, diffDays, formatShortCnDate } from './dateUtils';

export const DEFAULT_SETTINGS: UserSettings = {
  partnerName: '小宝贝',
  defaultCycleLength: 28,
  defaultPeriodLength: 5,
  remindDaysBefore: [3, 1, 0],
  remindHour: 9,
  enableOvulationReminder: true,
  themeTone: 'rose',
  disguiseTitle: false,
  autoLockMinutes: 5,
};

/** 规范化并按开始日期升序排列经期记录 */
export function sortPeriods(periods: PeriodRecord[]): PeriodRecord[] {
  return [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/** 获取有效经期结束日期（若未记录结束日期则按默认天数或今日推算） */
export function resolvePeriodEndDate(
  record: PeriodRecord,
  defaultPeriodLength: number,
  referenceToday?: string
): { endDate: string; isOngoing: boolean } {
  if (record.endDate) {
    return { endDate: record.endDate, isOngoing: false };
  }
  const plannedEnd = addDays(record.startDate, Math.max(1, defaultPeriodLength) - 1);
  if (referenceToday && referenceToday >= record.startDate && referenceToday <= plannedEnd) {
    return { endDate: plannedEnd, isOngoing: true };
  }
  return { endDate: plannedEnd, isOngoing: !record.endDate };
}

/** 计算历史周期统计与规律度评估 */
export function computeCycleStats(
  periods: PeriodRecord[],
  settings: UserSettings
): CycleStats {
  const sorted = sortPeriods(periods);
  const validCycleLengths: number[] = [];
  const periodLengths: number[] = [];
  const historySeries: CycleStats['historySeries'] = [];

  for (let i = 0; i < sorted.length; i += 1) {
    const current = sorted[i];
    const pLen = current.endDate
      ? Math.max(1, Math.min(15, diffDays(current.startDate, current.endDate) + 1))
      : settings.defaultPeriodLength;

    if (current.endDate) {
      periodLengths.push(pLen);
    }

    let cycleLen: number | null = null;
    if (i > 0) {
      const prev = sorted[i - 1];
      const gap = diffDays(prev.startDate, current.startDate);
      // 过滤掉异常间隔（<18 天或 >60 天），避免漏记导致均值失真
      if (gap >= 18 && gap <= 60) {
        cycleLen = gap;
        validCycleLengths.push(gap);
      }
    }

    historySeries.push({
      startDate: current.startDate,
      label: formatShortCnDate(current.startDate),
      cycleLength: cycleLen,
      periodLength: pLen,
    });
  }

  const averageCycleLength =
    validCycleLengths.length > 0
      ? Math.round(
          validCycleLengths.reduce((sum, val) => sum + val, 0) / validCycleLengths.length
        )
      : settings.defaultCycleLength;

  const averagePeriodLength =
    periodLengths.length > 0
      ? Math.round(periodLengths.reduce((sum, val) => sum + val, 0) / periodLengths.length)
      : settings.defaultPeriodLength;

  const shortestCycle =
    validCycleLengths.length > 0 ? Math.min(...validCycleLengths) : null;
  const longestCycle =
    validCycleLengths.length > 0 ? Math.max(...validCycleLengths) : null;

  let stdDeviation: number | null = null;
  if (validCycleLengths.length >= 2) {
    const mean =
      validCycleLengths.reduce((sum, val) => sum + val, 0) / validCycleLengths.length;
    const variance =
      validCycleLengths.reduce((sum, val) => sum + (val - mean) ** 2, 0) /
      validCycleLengths.length;
    stdDeviation = Number(Math.sqrt(variance).toFixed(1));
  }

  let regularityLabel = '数据较少';
  if (validCycleLengths.length === 1) {
    regularityLabel = '初步参考';
  } else if (stdDeviation !== null) {
    if (stdDeviation <= 2.5) regularityLabel = '非常规律';
    else if (stdDeviation <= 5) regularityLabel = '比较稳定';
    else regularityLabel = '略有波动';
  }

  return {
    averageCycleLength,
    averagePeriodLength,
    cycleCount: sorted.length,
    completedPeriodsCount: periodLengths.length,
    shortestCycle,
    longestCycle,
    stdDeviation,
    regularityLabel,
    historySeries,
  };
}

/** 推算未来 count 个周期（经期、排卵日、易孕期、PMS 经前期） */
export function predictFutureCycles(
  periods: PeriodRecord[],
  settings: UserSettings,
  count = 3
): PredictedCycle[] {
  const sorted = sortPeriods(periods);
  if (sorted.length === 0) return [];

  const stats = computeCycleStats(sorted, settings);
  const cycleLen = stats.averageCycleLength;
  const periodLen = stats.averagePeriodLength;
  const latest = sorted[sorted.length - 1];

  const predictions: PredictedCycle[] = [];
  for (let idx = 1; idx <= count; idx += 1) {
    const startDate = addDays(latest.startDate, cycleLen * idx);
    const endDate = addDays(startDate, Math.max(1, periodLen) - 1);
    const ovulationDate = addDays(startDate, -14);
    const fertileStart = addDays(ovulationDate, -5);
    const fertileEnd = addDays(ovulationDate, 1);
    const pmsStart = addDays(startDate, -5);
    const pmsEnd = addDays(startDate, -1);

    predictions.push({
      cycleIndex: idx,
      startDate,
      endDate,
      ovulationDate,
      fertileStart,
      fertileEnd,
      pmsStart,
      pmsEnd,
    });
  }

  return predictions;
}

/** 判断某一天在日历上的所有状态标记 */
export function getDayStatus(
  dateStr: string,
  periods: PeriodRecord[],
  predictions: PredictedCycle[],
  settings: UserSettings,
  todayStr?: string
): DayStatus {
  const sorted = sortPeriods(periods);
  let isActualPeriod = false;
  let isOngoingPeriod = false;

  for (const record of sorted) {
    if (record.endDate) {
      if (dateStr >= record.startDate && dateStr <= record.endDate) {
        isActualPeriod = true;
        break;
      }
    } else {
      const plannedEnd = addDays(record.startDate, Math.max(1, settings.defaultPeriodLength) - 1);
      const effectiveEnd = todayStr && todayStr > plannedEnd ? todayStr : plannedEnd;
      if (dateStr >= record.startDate && dateStr <= effectiveEnd) {
        isActualPeriod = true;
        isOngoingPeriod = true;
        break;
      }
    }
  }

  // 计算所属周期第几天（寻找不晚于 dateStr 的最近一次真实经期开始日）
  let cycleDay: number | null = null;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    if (sorted[i].startDate <= dateStr) {
      const delta = diffDays(sorted[i].startDate, dateStr) + 1;
      if (delta <= 90) {
        cycleDay = delta;
      }
      break;
    }
  }

  let isPredictedPeriod = false;
  let isOvulation = false;
  let isFertile = false;
  let isPms = false;

  if (!isActualPeriod) {
    for (const pred of predictions) {
      if (dateStr >= pred.startDate && dateStr <= pred.endDate) {
        isPredictedPeriod = true;
      }
      if (dateStr === pred.ovulationDate) {
        isOvulation = true;
      }
      if (dateStr >= pred.fertileStart && dateStr <= pred.fertileEnd) {
        isFertile = true;
      }
      if (dateStr >= pred.pmsStart && dateStr <= pred.pmsEnd) {
        isPms = true;
      }
    }
  }

  return {
    date: dateStr,
    isActualPeriod,
    isOngoingPeriod,
    isPredictedPeriod,
    isOvulation,
    isFertile,
    isPms,
    cycleDay,
  };
}

/** 汇总今日首页展示所需的全部信息 */
export function getTodaySummary(
  todayStr: string,
  periods: PeriodRecord[],
  settings: UserSettings
): TodaySummary {
  const sorted = sortPeriods(periods);
  const stats = computeCycleStats(sorted, settings);
  const predictions = predictFutureCycles(sorted, settings, 3);

  if (sorted.length === 0) {
    return {
      phase: 'unknown',
      phaseLabel: '等待开启记录',
      headline: '还没有记录经期',
      subline: '点击下方按钮记录最近一次经期，即可自动预测周期与排卵日',
      daysUntilNextPeriod: null,
      periodDayIndex: null,
      cycleDay: null,
      progressPercent: 0,
      nextPeriodDate: null,
      nextOvulationDate: null,
      ongoingPeriod: null,
      stats,
      predictions,
    };
  }

  const latest = sorted[sorted.length - 1];
  const ongoingPeriod = !latest.endDate && latest.startDate <= todayStr ? latest : null;
  const cycleDay = Math.max(1, diffDays(latest.startDate, todayStr) + 1);
  const nextCycle = predictions[0] ?? null;
  const nextPeriodDate = nextCycle ? nextCycle.startDate : null;
  const nextOvulationDate = nextCycle ? nextCycle.ovulationDate : null;
  const daysUntilNextPeriod = nextPeriodDate ? diffDays(todayStr, nextPeriodDate) : null;

  // 判断今天是否处于实际经期中（已结束区间内，或未结束且在今日之前开始）
  let activePeriodRecord: PeriodRecord | null = null;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const rec = sorted[i];
    if (rec.endDate) {
      if (todayStr >= rec.startDate && todayStr <= rec.endDate) {
        activePeriodRecord = rec;
        break;
      }
    } else if (todayStr >= rec.startDate) {
      const daysSinceStart = diffDays(rec.startDate, todayStr) + 1;
      // 未填写结束日期超过 12 天时不再默认视为持续经期，避免永久卡在经期态
      if (daysSinceStart <= Math.max(settings.defaultPeriodLength + 3, 12)) {
        activePeriodRecord = rec;
        break;
      }
    }
  }

  const progressPercent = Math.min(
    100,
    Math.max(4, Math.round((cycleDay / Math.max(1, stats.averageCycleLength)) * 100))
  );

  if (activePeriodRecord) {
    const periodDayIndex = diffDays(activePeriodRecord.startDate, todayStr) + 1;
    return {
      phase: 'period',
      phaseLabel: '经期守护中',
      headline: `第 ${periodDayIndex} 天`,
      subline: ongoingPeriod
        ? '记得及时提醒她更换卫生巾，多喝温水与热敷小腹'
        : `本次已记录至 ${formatShortCnDate(activePeriodRecord.endDate!)}`,
      daysUntilNextPeriod,
      periodDayIndex,
      cycleDay,
      progressPercent,
      nextPeriodDate,
      nextOvulationDate,
      ongoingPeriod,
      stats,
      predictions,
    };
  }

  if (daysUntilNextPeriod !== null && daysUntilNextPeriod < 0) {
    const lateDays = Math.abs(daysUntilNextPeriod);
    return {
      phase: 'late',
      phaseLabel: '经期已推迟',
      headline: `推迟 ${lateDays} 天`,
      subline: '作息压力或情绪波动都可能影响周期，先安抚她别焦虑',
      daysUntilNextPeriod,
      periodDayIndex: null,
      cycleDay,
      progressPercent: 100,
      nextPeriodDate,
      nextOvulationDate,
      ongoingPeriod: null,
      stats,
      predictions,
    };
  }

  if (daysUntilNextPeriod === 0) {
    return {
      phase: 'pms',
      phaseLabel: '预计今日到来',
      headline: '就是今天',
      subline: '包里记得备好卫生巾与暖宝宝，随时准备开启经期照顾',
      daysUntilNextPeriod: 0,
      periodDayIndex: null,
      cycleDay,
      progressPercent: 98,
      nextPeriodDate,
      nextOvulationDate,
      ongoingPeriod: null,
      stats,
      predictions,
    };
  }

  let phase: CyclePhase = 'luteal';
  let phaseLabel = '黄体期';
  let subline = `预计 ${formatShortCnDate(nextPeriodDate!)} 迎来下次经期`;

  if (nextCycle) {
    if (todayStr >= nextCycle.pmsStart && todayStr <= nextCycle.pmsEnd) {
      phase = 'pms';
      phaseLabel = '经前关怀期 (PMS)';
      subline = '她可能容易疲惫或情绪敏感，多一点耐心与拥抱';
    } else if (todayStr === nextCycle.ovulationDate) {
      phase = 'ovulation';
      phaseLabel = '预计排卵日';
      subline = '今日处于排卵窗口峰值，注意保暖与卫生防护';
    } else if (todayStr >= nextCycle.fertileStart && todayStr <= nextCycle.fertileEnd) {
      phase = 'fertile';
      phaseLabel = '易孕期';
      subline = `预计排卵日为 ${formatShortCnDate(nextCycle.ovulationDate)}`;
    } else if (cycleDay <= stats.averagePeriodLength + 7) {
      phase = 'follicular';
      phaseLabel = '卵泡恢复期';
      subline = '经期刚结束不久，精力逐渐恢复，适合安排轻松约会';
    }
  }

  return {
    phase,
    phaseLabel,
    headline: `${daysUntilNextPeriod} 天`,
    subline,
    daysUntilNextPeriod,
    periodDayIndex: null,
    cycleDay,
    progressPercent,
    nextPeriodDate,
    nextOvulationDate,
    ongoingPeriod: null,
    stats,
    predictions,
  };
}

/** 根据当前阶段输出具体、实用的伴侣关怀指南与可勾选小事 */
export function getCareAdvice(phase: CyclePhase, periodDayIndex?: number | null): CareAdvice {
  switch (phase) {
    case 'period': {
      const early = !periodDayIndex || periodDayIndex <= 2;
      return {
        title: early ? '经期前两天 · 重点缓解不适' : '经期中后期 · 温和补元气',
        summary: early
          ? '前两天通常流量较大且最容易腹痛腰酸，优先帮她减少体力消耗与受凉。'
          : '痛感一般逐渐减轻，但仍容易感到倦怠，适合清淡温热饮食与充足睡眠。',
        tips: [
          '睡前提前帮她调好暖水袋或贴上暖宝宝（隔衣防低温烫伤）',
          '主动包揽洗碗、拎重物和晚上拿外卖等跑腿家务',
          '备好常温或温热红糖姜茶、红枣桂圆茶或温牛奶',
        ],
        avoid: [
          '少劝“多喝热水”四个字，直接把热饮泡好递到手里',
          '避免冰镇奶茶、生冷刺身或辛辣刺激食物',
          '不要因为她话少或烦躁而讲大道理争输赢',
        ],
        checklist: [
          { id: 'warm-drink', text: '递一杯温热饮品' },
          { id: 'heat-pad', text: '准备暖宝宝 / 热水袋' },
          { id: 'housework', text: '包揽今日家务' },
          { id: 'hug', text: '给一个安静的抱抱' },
        ],
      };
    }
    case 'pms':
      return {
        title: '经前敏感期 · 提前囤货与情绪安抚',
        summary: '激素回落容易导致胸部胀痛、犯困、爆痘或莫名低落，提前准备比事后补救更贴心。',
        tips: [
          '检查家里和随身小包里的日用/夜用卫生巾、安睡裤是否充足',
          '晚上少熬夜，陪她散步或看部轻松的喜剧放松情绪',
          '如果她突然有些小脾气，先拥抱共情再聊具体事情',
        ],
        avoid: [
          '避免在睡前争论敏感话题或旧事重提',
          '减少高盐重口宵夜，防止水肿加重',
        ],
        checklist: [
          { id: 'check-pads', text: '检查卫生巾与暖贴库存' },
          { id: 'early-sleep', text: '哄她提前半小时休息' },
          { id: 'snack', text: '备点小零食或水果' },
        ],
      };
    case 'ovulation':
    case 'fertile':
      return {
        title: phase === 'ovulation' ? '排卵日窗口 · 留意身体信号' : '易孕期 · 温柔陪伴与防护',
        summary: '她可能会出现轻微下腹单侧隐痛、分泌物增多或体温微升，状态整体较佳但要注意卫生。',
        tips: [
          '如果暂时没有备孕计划，务必认真做好避孕防护措施',
          '适合一起运动、户外散步或做一顿营养均衡的晚餐',
        ],
        avoid: ['避免熬夜透支体力，注意亲密前后清洁卫生'],
        checklist: [
          { id: 'protection', text: '确认安全防护用品充足' },
          { id: 'walk', text: '约她一起轻松散步' },
        ],
      };
    case 'follicular':
      return {
        title: '卵泡恢复期 · 元气回升黄金周',
        summary: '经期结束后的几天通常皮肤状态和精力都很棒，很适合安排约会、拍照或短途出游。',
        tips: [
          '适当补充瘦肉、鸡蛋、菠菜等富含铁与蛋白质的食物',
          '趁她心情明朗，计划一次期待已久的美食或电影约会',
        ],
        avoid: ['节食减肥或长期吃外卖容易透支下个周期的状态'],
        checklist: [
          { id: 'date-plan', text: '安排一次小约会' },
          { id: 'protein', text: '吃一顿营养均衡的饭' },
        ],
      };
    case 'late':
      return {
        title: '经期推迟观察期 · 稳住情绪不焦虑',
        summary: '偶尔推迟 3–7 天常与熬夜、降温、出差或工作压力有关，帮她放松心情最重要。',
        tips: [
          '回顾近期是否熬夜、感冒或服药，先保证规律睡眠与腹部保暖',
          '若推迟超过 7–10 天且存在怀孕可能，温柔陪她做早孕测试确认',
        ],
        avoid: ['切忌催促追问造成心理压力，也不要胡乱喝偏方'],
        checklist: [
          { id: 'keep-warm', text: '提醒注意腹部和脚部保暖' },
          { id: 'sleep-early', text: '陪她早点关灯睡觉' },
        ],
      };
    case 'luteal':
      return {
        title: '平稳黄体期 · 保持规律作息',
        summary: '目前距离下次经期还有一段时间，身体相对平稳，继续保持温和饮食与运动节奏。',
        tips: [
          '记录下她平时喜欢的暖心零食或热饮，方便经前随时准备',
          '坚持早睡少喝浓茶咖啡，有助于减轻即将到来的经前不适',
        ],
        avoid: ['避免过度劳累与频繁冷饮'],
        checklist: [
          { id: 'water', text: '提醒喝足温水' },
          { id: 'relax', text: '睡前聊天放松' },
        ],
      };
    default:
      return {
        title: '开始第一条记录 · 解锁智能预测',
        summary: '只要记录最近 1 次经期开始日期，系统就能为你推算下次经期、排卵日和每日关怀清单。',
        tips: [
          '若记不清上次具体日子，可在“日历”页翻回上个月点选',
          '也可以先点击上方“加载示例数据”预览完整效果',
        ],
        avoid: ['不需要追求一次记全，后续随时补录即可'],
        checklist: [{ id: 'first-log', text: '记录最近一次经期' }],
      };
  }
}
