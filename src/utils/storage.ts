// 本地存储读写服务
import type { AppData } from '../types/tracker';
import { DEFAULT_SETTINGS, sortPeriods } from './cycleEngine';

const DATA_STORAGE_KEY = 'mooncare_app_data_v1';

export function createEmptyAppData(): AppData {
  return {
    version: 1,
    periods: [],
    logs: {},
    careChecklist: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return createEmptyAppData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      version: 1,
      periods: Array.isArray(parsed.periods) ? sortPeriods(parsed.periods) : [],
      logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
      careChecklist:
        parsed.careChecklist && typeof parsed.careChecklist === 'object'
          ? parsed.careChecklist
          : {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
  } catch {
    return createEmptyAppData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 忽略浏览器隐私模式配额异常
  }
}
