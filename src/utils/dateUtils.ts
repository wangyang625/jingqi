// 本地日期纯函数工具（避免使用 toISOString 引起的跨时区日期偏移 Bug）

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 判断字符串是否为合法的 YYYY-MM-DD 日期 */
export function isValidDateStr(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/** 将 Date 对象格式化为本地 YYYY-MM-DD */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 解析 YYYY-MM-DD 为本地午夜 Date 对象 */
export function parseLocalDate(dateStr: string): Date {
  const match = DATE_PATTERN.exec(dateStr);
  if (!match) {
    throw new Error(`无效的日期格式: ${dateStr}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 0, 0, 0, 0);
}

/** 获取本地今日日期 YYYY-MM-DD */
export function getTodayStr(): string {
  return formatLocalDate(new Date());
}

/** 日期加减天数 */
export function addDays(dateStr: string, delta: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + delta);
  return formatLocalDate(date);
}

/** 计算两个 YYYY-MM-DD 日期之间的天数差（target - base） */
export function diffDays(baseStr: string, targetStr: string): number {
  const base = parseLocalDate(baseStr);
  const target = parseLocalDate(targetStr);
  const utcBase = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  const utcTarget = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((utcTarget - utcBase) / 86400000);
}

/** 格式化为中文短日期，例如 "12月1日" */
export function formatShortCnDate(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** 格式化为中文完整日期与星期，例如 "12月1日 周二" */
export function formatCnDateWithWeekday(dateStr: string): string {
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const date = parseLocalDate(dateStr);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[date.getDay()]}`;
}

/** 生成指定年月（month: 1-12）的 6 行 7 列（42 格）日历矩阵（周一为每周第一天） */
export interface CalendarCell {
  date: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

export function getMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(year, month - 1, 1);
  // 转换为周一=0 ... 周日=6
  const mondayBasedIndex = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month - 1, 1 - mondayBasedIndex);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      date: formatLocalDate(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === month - 1,
    });
  }
  return cells;
}
