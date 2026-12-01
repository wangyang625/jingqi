// 生成标准 iCalendar (.ics) 提醒文件，支持导入手机系统日历实现准时弹窗
import type { PredictedCycle, UserSettings } from '../types/tracker';
import { triggerFileDownload } from './backup';
import { addDays, getTodayStr } from './dateUtils';

function toIcsDate(dateStr: string): string {
  return dateStr.replace(/-/g, '');
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** 生成未来周期的 .ics 日历事件文本 */
export function buildReminderIcs(
  predictions: PredictedCycle[],
  settings: UserSettings
): string {
  const partner = settings.partnerName.trim() || '她';
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const events: string[] = [];

  predictions.forEach((pred, index) => {
    const remindDays = [...settings.remindDaysBefore].sort((a, b) => b - a);
    remindDays.forEach((daysBefore) => {
      const eventDate = addDays(pred.startDate, -daysBefore);
      const nextDate = addDays(eventDate, 1);
      const title =
        daysBefore === 0
          ? `[暖期] ${partner}预计今日迎来经期`
          : `[暖期] 距离${partner}经期还有 ${daysBefore} 天`;
      const desc =
        daysBefore === 0
          ? `记得备好卫生巾、暖宝宝与温热饮品，多陪陪${partner}。`
          : `提前检查卫生巾库存与暖贴，注意少吃生冷食物。`;

      events.push(
        [
          'BEGIN:VEVENT',
          `UID:mooncare-period-${index + 1}-d${daysBefore}-${eventDate}@mooncare.local`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART;VALUE=DATE:${toIcsDate(eventDate)}`,
          `DTEND;VALUE=DATE:${toIcsDate(nextDate)}`,
          `SUMMARY:${escapeIcsText(title)}`,
          `DESCRIPTION:${escapeIcsText(desc)}`,
          'BEGIN:VALARM',
          'TRIGGER:PT9H',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(title)}`,
          'END:VALARM',
          'END:VEVENT',
        ].join('\r\n')
      );
    });

    if (settings.enableOvulationReminder) {
      const ovDate = pred.ovulationDate;
      const ovNext = addDays(ovDate, 1);
      const ovTitle = `[暖期] ${partner}预计排卵日`;
      events.push(
        [
          'BEGIN:VEVENT',
          `UID:mooncare-ovulation-${index + 1}-${ovDate}@mooncare.local`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART;VALUE=DATE:${toIcsDate(ovDate)}`,
          `DTEND;VALUE=DATE:${toIcsDate(ovNext)}`,
          `SUMMARY:${escapeIcsText(ovTitle)}`,
          `DESCRIPTION:${escapeIcsText(`今日处于易孕窗口峰值，请留意${partner}作息与防护。`)}`,
          'BEGIN:VALARM',
          'TRIGGER:PT9H',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(ovTitle)}`,
          'END:VALARM',
          'END:VEVENT',
        ].join('\r\n')
      );
    }
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MoonCare//Period Tracker//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function exportReminderIcs(
  predictions: PredictedCycle[],
  settings: UserSettings
): boolean {
  if (predictions.length === 0) return false;
  const content = buildReminderIcs(predictions, settings);
  const filename = `mooncare-reminders-${getTodayStr()}.ics`;
  return triggerFileDownload(content, filename, 'text/calendar;charset=utf-8');
}
