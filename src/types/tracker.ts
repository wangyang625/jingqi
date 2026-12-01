// 暖期 MoonCare 核心数据模型定义

/** 流量等级 */
export type FlowLevel = 'none' | 'spotting' | 'light' | 'medium' | 'heavy';

/** 痛经程度：0=无痛，1=轻微，2=明显，3=严重 */
export type PainLevel = 0 | 1 | 2 | 3;

/** 主题色方案 */
export type ThemeTone = 'rose' | 'peach' | 'lavender';

/** 当前周期所处阶段 */
export type CyclePhase =
  | 'period'
  | 'pms'
  | 'ovulation'
  | 'fertile'
  | 'follicular'
  | 'luteal'
  | 'late'
  | 'unknown';

/** 一次完整或进行中的经期记录 */
export interface PeriodRecord {
  id: string;
  /** 经期开始日期 (YYYY-MM-DD) */
  startDate: string;
  /** 经期结束日期 (YYYY-MM-DD)，未填写表示尚未结束（或按默认天数推算） */
  endDate?: string;
}

/** 每日状态记录 */
export interface DailyLog {
  /** 日期 (YYYY-MM-DD) */
  date: string;
  flow?: FlowLevel;
  pain?: PainLevel;
  mood: string[];
  symptoms: string[];
  habits: string[];
  note: string;
  updatedAt: string;
}

/** 用户个性化配置 */
export interface UserSettings {
  partnerName: string;
  defaultCycleLength: number;
  defaultPeriodLength: number;
  /** 提前几天提醒，例如 [3, 1, 0] */
  remindDaysBefore: number[];
  /** 每日提醒小时 (0-23) */
  remindHour: number;
  enableOvulationReminder: boolean;
  themeTone: ThemeTone;
  /** 低调标题伪装，将浏览器标签页名称隐藏为“备忘笔记” */
  disguiseTitle: boolean;
  /** 切到后台自动锁定分钟数，0 表示仅手动锁定 */
  autoLockMinutes: number;
}

/** 持久化主数据结构 */
export interface AppData {
  version: 1;
  periods: PeriodRecord[];
  logs: Record<string, DailyLog>;
  /** 按日期 YYYY-MM-DD 记录已勾选的关怀小事 ID */
  careChecklist: Record<string, string[]>;
  settings: UserSettings;
}

/** 统计指标结果 */
export interface CycleStats {
  averageCycleLength: number;
  averagePeriodLength: number;
  cycleCount: number;
  completedPeriodsCount: number;
  shortestCycle: number | null;
  longestCycle: number | null;
  stdDeviation: number | null;
  regularityLabel: string;
  /** 历史各周期记录明细（供图表展示） */
  historySeries: Array<{
    startDate: string;
    label: string;
    cycleLength: number | null;
    periodLength: number;
  }>;
}

/** 未来周期预测结果 */
export interface PredictedCycle {
  cycleIndex: number;
  startDate: string;
  endDate: string;
  ovulationDate: string;
  fertileStart: string;
  fertileEnd: string;
  pmsStart: string;
  pmsEnd: string;
}

/** 日历单日状态 */
export interface DayStatus {
  date: string;
  isActualPeriod: boolean;
  isOngoingPeriod: boolean;
  isPredictedPeriod: boolean;
  isOvulation: boolean;
  isFertile: boolean;
  isPms: boolean;
  cycleDay: number | null;
}

/** 今日首页总览信息 */
export interface TodaySummary {
  phase: CyclePhase;
  phaseLabel: string;
  headline: string;
  subline: string;
  /** 距下次经期天数（大于0为倒计时，0为预计今天，负数表示推迟） */
  daysUntilNextPeriod: number | null;
  /** 若当前在经期中，表示第几天（从 1 开始） */
  periodDayIndex: number | null;
  /** 当前周期第几天 */
  cycleDay: number | null;
  /** 周期进度百分比 0-100 */
  progressPercent: number;
  nextPeriodDate: string | null;
  nextOvulationDate: string | null;
  ongoingPeriod: PeriodRecord | null;
  stats: CycleStats;
  predictions: PredictedCycle[];
}

/** 阶段贴心照顾建议 */
export interface CareAdvice {
  title: string;
  summary: string;
  tips: string[];
  avoid: string[];
  checklist: Array<{ id: string; text: string }>;
}

/** 顶部导航 Tab */
export type ActiveTab = 'today' | 'calendar' | 'stats' | 'settings';
