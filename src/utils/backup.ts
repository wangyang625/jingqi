// JSON / CSV 数据备份与恢复工具
import type { AppData, DailyLog, FlowLevel, PainLevel, PeriodRecord } from '../types/tracker';
import { DEFAULT_SETTINGS, sortPeriods } from './cycleEngine';
import { getTodayStr, isValidDateStr } from './dateUtils';

const VALID_FLOWS: FlowLevel[] = ['none', 'spotting', 'light', 'medium', 'heavy'];
const VALID_THEMES = ['rose', 'peach', 'lavender'] as const;

/** 触发浏览器文件下载（兼容 WebView 降级处理） */
export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): boolean {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}

/** 序列化 JSON 备份内容 */
export function serializeBackupJson(data: AppData): string {
  return JSON.stringify(
    {
      app: 'MoonCare',
      exportedAt: new Date().toISOString(),
      ...data,
    },
    null,
    2
  );
}

/** 导出 JSON 备份文件，若下载失败则尝试复制到剪贴板 */
export async function exportBackupJson(
  data: AppData
): Promise<{ ok: boolean; method: 'download' | 'clipboard' | 'failed'; filename: string }> {
  const json = serializeBackupJson(data);
  const filename = `mooncare-backup-${getTodayStr()}.json`;
  const downloaded = triggerFileDownload(json, filename, 'application/json;charset=utf-8');
  if (downloaded) {
    return { ok: true, method: 'download', filename };
  }
  try {
    await navigator.clipboard.writeText(json);
    return { ok: true, method: 'clipboard', filename };
  } catch {
    return { ok: false, method: 'failed', filename };
  }
}

/** 解析并严格校验导入的 JSON 备份文本 */
export function parseAndValidateBackup(
  rawText: string
): { ok: true; data: AppData } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: '文件不是有效的 JSON 格式，请检查后重试' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '备份数据结构无效' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.periods)) {
    return { ok: false, error: '缺少经期记录列表 (periods)' };
  }

  const normalizedPeriods: PeriodRecord[] = [];
  for (let i = 0; i < obj.periods.length; i += 1) {
    const item = obj.periods[i] as Record<string, unknown> | undefined;
    if (!item || typeof item.startDate !== 'string' || !isValidDateStr(item.startDate)) {
      return { ok: false, error: `第 ${i + 1} 条经期开始日期格式无效` };
    }
    let endDate: string | undefined;
    if (item.endDate !== undefined && item.endDate !== null && item.endDate !== '') {
      if (typeof item.endDate !== 'string' || !isValidDateStr(item.endDate)) {
        return { ok: false, error: `第 ${i + 1} 条经期结束日期格式无效` };
      }
      if (item.endDate < item.startDate) {
        return { ok: false, error: `第 ${i + 1} 条经期结束日期早于开始日期` };
      }
      endDate = item.endDate;
    }
    normalizedPeriods.push({
      id: typeof item.id === 'string' && item.id ? item.id : `imported-${i}-${item.startDate}`,
      startDate: item.startDate,
      endDate,
    });
  }

  const normalizedLogs: Record<string, DailyLog> = {};
  if (obj.logs && typeof obj.logs === 'object' && !Array.isArray(obj.logs)) {
    for (const [dateKey, rawLog] of Object.entries(obj.logs as Record<string, unknown>)) {
      if (!isValidDateStr(dateKey) || !rawLog || typeof rawLog !== 'object') continue;
      const l = rawLog as Record<string, unknown>;
      const flow =
        typeof l.flow === 'string' && VALID_FLOWS.includes(l.flow as FlowLevel)
          ? (l.flow as FlowLevel)
          : undefined;
      const pain =
        typeof l.pain === 'number' && [0, 1, 2, 3].includes(l.pain)
          ? (l.pain as PainLevel)
          : undefined;

      normalizedLogs[dateKey] = {
        date: dateKey,
        flow,
        pain,
        mood: Array.isArray(l.mood) ? l.mood.filter((x): x is string => typeof x === 'string') : [],
        symptoms: Array.isArray(l.symptoms)
          ? l.symptoms.filter((x): x is string => typeof x === 'string')
          : [],
        habits: Array.isArray(l.habits)
          ? l.habits.filter((x): x is string => typeof x === 'string')
          : [],
        note: typeof l.note === 'string' ? l.note : '',
        updatedAt: typeof l.updatedAt === 'string' ? l.updatedAt : new Date().toISOString(),
      };
    }
  }

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};

  const themeTone = VALID_THEMES.includes(rawSettings.themeTone as (typeof VALID_THEMES)[number])
    ? (rawSettings.themeTone as (typeof VALID_THEMES)[number])
    : DEFAULT_SETTINGS.themeTone;

  const normalizedChecklist: Record<string, string[]> = {};
  if (obj.careChecklist && typeof obj.careChecklist === 'object') {
    for (const [k, v] of Object.entries(obj.careChecklist as Record<string, unknown>)) {
      if (isValidDateStr(k) && Array.isArray(v)) {
        normalizedChecklist[k] = v.filter((x): x is string => typeof x === 'string');
      }
    }
  }

  return {
    ok: true,
    data: {
      version: 1,
      periods: sortPeriods(normalizedPeriods),
      logs: normalizedLogs,
      careChecklist: normalizedChecklist,
      settings: {
        partnerName:
          typeof rawSettings.partnerName === 'string' && rawSettings.partnerName.trim()
            ? rawSettings.partnerName.trim().slice(0, 20)
            : DEFAULT_SETTINGS.partnerName,
        defaultCycleLength: clampInt(
          rawSettings.defaultCycleLength,
          20,
          45,
          DEFAULT_SETTINGS.defaultCycleLength
        ),
        defaultPeriodLength: clampInt(
          rawSettings.defaultPeriodLength,
          2,
          10,
          DEFAULT_SETTINGS.defaultPeriodLength
        ),
        remindDaysBefore: Array.isArray(rawSettings.remindDaysBefore)
          ? rawSettings.remindDaysBefore.filter(
              (n): n is number => typeof n === 'number' && n >= 0 && n <= 7
            )
          : DEFAULT_SETTINGS.remindDaysBefore,
        remindHour: clampInt(rawSettings.remindHour, 6, 22, DEFAULT_SETTINGS.remindHour),
        enableOvulationReminder:
          typeof rawSettings.enableOvulationReminder === 'boolean'
            ? rawSettings.enableOvulationReminder
            : DEFAULT_SETTINGS.enableOvulationReminder,
        themeTone,
        disguiseTitle:
          typeof rawSettings.disguiseTitle === 'boolean'
            ? rawSettings.disguiseTitle
            : DEFAULT_SETTINGS.disguiseTitle,
        autoLockMinutes: clampInt(
          rawSettings.autoLockMinutes,
          0,
          60,
          DEFAULT_SETTINGS.autoLockMinutes
        ),
      },
    },
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

const FLOW_LABEL: Record<FlowLevel, string> = {
  none: '无',
  spotting: '点滴',
  light: '偏少',
  medium: '适中',
  heavy: '较多',
};

const PAIN_LABEL: Record<PainLevel, string> = {
  0: '无痛',
  1: '轻微',
  2: '明显',
  3: '严重',
};

/** 生成带 UTF-8 BOM 的 CSV 内容（Excel 打开中文不乱码） */
export function buildBackupCsv(data: AppData): string {
  const lines: string[] = [];
  lines.push(['记录类型', '日期/开始日期', '结束日期', '流量', '痛经', '情绪', '症状', '习惯照顾', '备注'].map(escapeCsvCell).join(','));

  for (const period of sortPeriods(data.periods)) {
    lines.push(
      [
        '经期区间',
        period.startDate,
        period.endDate || '进行中',
        '',
        '',
        '',
        '',
        '',
        '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  const logDates = Object.keys(data.logs).sort();
  for (const date of logDates) {
    const log = data.logs[date];
    lines.push(
      [
        '每日状态',
        log.date,
        '',
        log.flow ? FLOW_LABEL[log.flow] : '',
        log.pain !== undefined ? PAIN_LABEL[log.pain] : '',
        log.mood.join(' / '),
        log.symptoms.join(' / '),
        log.habits.join(' / '),
        log.note,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function exportBackupCsv(data: AppData): boolean {
  const csv = buildBackupCsv(data);
  const filename = `mooncare-records-${getTodayStr()}.csv`;
  return triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
}
