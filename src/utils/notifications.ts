// 安卓原生本地通知封装（Capacitor LocalNotifications），Web 环境自动优雅降级
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { PredictedCycle, UserSettings } from '../types/tracker';
import { addDays, parseLocalDate } from './dateUtils';

const CHANNEL_ID = 'mooncare-reminders';

export interface NotificationSyncResult {
  native: boolean;
  scheduledCount: number;
  message: string;
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

async function ensureChannelAndPermission(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  const current = await LocalNotifications.checkPermissions();
  let granted = current.display === 'granted';
  if (!granted) {
    const req = await LocalNotifications.requestPermissions();
    granted = req.display === 'granted';
  }
  if (!granted) return false;

  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: '经期暖心提醒',
    description: '提前提醒经期临近、经期当天与排卵日关怀通知',
    importance: 4,
    visibility: 0,
    vibration: true,
  });

  return true;
}

/** 同步未来 3 个周期的安卓本地定时通知 */
export async function syncCycleNotifications(
  predictions: PredictedCycle[],
  settings: UserSettings
): Promise<NotificationSyncResult> {
  if (!isNativeAndroid()) {
    return {
      native: false,
      scheduledCount: 0,
      message: '当前为网页/PWA 模式，建议使用下方“导出系统日历提醒 (.ics)”获取系统级弹窗通知。',
    };
  }

  try {
    const allowed = await ensureChannelAndPermission();
    if (!allowed) {
      return {
        native: true,
        scheduledCount: 0,
        message: '未获得安卓通知权限，请在系统设置中开启“暖期”通知权限。',
      };
    }

    // 清理之前排程的通知
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }

    const now = Date.now();
    const partner = settings.partnerName.trim() || '她';
    const hour = Math.max(6, Math.min(22, settings.remindHour));
    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId: string;
      schedule: { at: Date };
    }> = [];

    let nextId = 1001;
    predictions.forEach((pred) => {
      settings.remindDaysBefore.forEach((daysBefore) => {
        const dateStr = addDays(pred.startDate, -daysBefore);
        const fireAt = parseLocalDate(dateStr);
        fireAt.setHours(hour, 0, 0, 0);
        if (fireAt.getTime() <= now + 5000) return;

        const title =
          daysBefore === 0
            ? `暖期提醒：${partner}预计今天来大姨妈`
            : `暖期提醒：距离${partner}经期还有 ${daysBefore} 天`;
        const body =
          daysBefore === 0
            ? '记得备好卫生巾、暖宝宝与温水，今天多照顾她一点。'
            : '提前留意卫生用品和暖贴库存，减少生冷饮食。';

        notifications.push({
          id: nextId,
          title,
          body,
          channelId: CHANNEL_ID,
          schedule: { at: fireAt },
        });
        nextId += 1;
      });

      if (settings.enableOvulationReminder) {
        const ovAt = parseLocalDate(pred.ovulationDate);
        ovAt.setHours(hour, 0, 0, 0);
        if (ovAt.getTime() > now + 5000) {
          notifications.push({
            id: nextId,
            title: `暖期提醒：${partner}预计排卵日`,
            body: '今天处于排卵日窗口，注意作息保暖与安全防护。',
            channelId: CHANNEL_ID,
            schedule: { at: ovAt },
          });
          nextId += 1;
        }
      }
    });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }

    return {
      native: true,
      scheduledCount: notifications.length,
      message:
        notifications.length > 0
          ? `已成功在安卓系统排程 ${notifications.length} 条本地关怀提醒。`
          : '暂无需要排程的未来提醒日期。',
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : '未知错误';
    return {
      native: true,
      scheduledCount: 0,
      message: `同步安卓通知失败：${detail}`,
    };
  }
}

/** 发送一条 3 秒后触发的测试通知（仅安卓端可用） */
export async function sendTestNotification(
  partnerName: string
): Promise<{ ok: boolean; message: string }> {
  if (!isNativeAndroid()) {
    return {
      ok: false,
      message: '测试原生通知需在安卓 APK 中运行；浏览器端请使用导出 .ics 日历提醒。',
    };
  }
  try {
    const allowed = await ensureChannelAndPermission();
    if (!allowed) {
      return { ok: false, message: '未授权通知权限，请在系统设置中允许通知。' };
    }
    const partner = partnerName.trim() || '她';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 9999,
          title: '暖期 · 测试提醒',
          body: `通知通道正常工作，接下来会按时提醒你照顾${partner}。`,
          channelId: CHANNEL_ID,
          schedule: { at: new Date(Date.now() + 3000) },
        },
      ],
    });
    return { ok: true, message: '已发送测试通知，3 秒后将在手机通知栏弹出。' };
  } catch (err) {
    return {
      ok: false,
      message: `发送测试通知失败：${err instanceof Error ? err.message : '未知错误'}`,
    };
  }
}
