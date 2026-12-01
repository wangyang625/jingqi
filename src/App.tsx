// 暖期 MoonCare 主应用组件
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarDays, Heart, Lock, Moon, Settings } from 'lucide-react';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Capacitor } from '@capacitor/core';
import { CalendarView } from './components/CalendarView';
import { DailyLogModal } from './components/DailyLogModal';
import { PinLockOverlay } from './components/PinLockOverlay';
import { SettingsView } from './components/SettingsView';
import { StatsView } from './components/StatsView';
import { ToastBanner, type ToastState } from './components/ToastBanner';
import { TodayView } from './components/TodayView';
import { createSampleData } from './data/sampleData';
import type { ActiveTab, AppData, DailyLog, PeriodRecord, UserSettings } from './types/tracker';
import { exportBackupCsv, exportBackupJson, parseAndValidateBackup } from './utils/backup';
import { getTodaySummary, sortPeriods } from './utils/cycleEngine';
import { addDays, formatCnDateWithWeekday, getTodayStr } from './utils/dateUtils';
import { exportReminderIcs } from './utils/icsExport';
import { sendTestNotification, syncCycleNotifications } from './utils/notifications';
import { clearPinCode, isPinEnabled } from './utils/pinAuth';
import { createEmptyAppData, loadAppData, saveAppData } from './utils/storage';

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [logModalDate, setLogModalDate] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [pinEnabled, setPinEnabled] = useState<boolean>(() => isPinEnabled());
  const [locked, setLocked] = useState<boolean>(() => isPinEnabled());
  const [settingUpPin, setSettingUpPin] = useState<boolean>(false);

  const todayStr = getTodayStr();
  const summary = useMemo(
    () => getTodaySummary(todayStr, data.periods, data.settings),
    [todayStr, data.periods, data.settings]
  );

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    setToast({ id: Date.now(), tone, message });
  }, []);

  // 持久化数据
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // 同步主题与标签页伪装标题
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', data.settings.themeTone);
    document.title = data.settings.disguiseTitle ? '日常备忘笔记' : '暖期 · MoonCare';
    if (Capacitor.isNativePlatform()) {
      void StatusBar.setStyle({ style: Style.Light }).catch(() => undefined);
    }
  }, [data.settings.themeTone, data.settings.disguiseTitle]);

  // 自动消隐提示条
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 开始一次经期记录（支持当天或日历选中任意日）
  const handleSetPeriodStart = (date: string) => {
    setData((prev) => {
      const existingSame = prev.periods.find((p) => p.startDate === date);
      if (existingSame) {
        return prev;
      }
      // 如果该日期正落在某条记录内，避免重复添加
      const inside = prev.periods.find(
        (p) => date >= p.startDate && p.endDate && date <= p.endDate
      );
      if (inside) {
        return prev;
      }
      const nextPeriod: PeriodRecord = {
        id: `p-${Date.now().toString(36)}`,
        startDate: date,
      };
      return {
        ...prev,
        periods: sortPeriods([...prev.periods, nextPeriod]),
      };
    });
    showToast(`已记录 ${date} 为经期开始日`, 'success');
  };

  // 结束最近一次不晚于 date 的经期
  const handleSetPeriodEnd = (date: string) => {
    let updated = false;
    setData((prev) => {
      const sorted = sortPeriods(prev.periods);
      // 优先找尚未填写 endDate 且 startDate <= date 的记录
      let targetIdx = -1;
      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        if (!sorted[i].endDate && sorted[i].startDate <= date) {
          targetIdx = i;
          break;
        }
      }
      // 其次找最近一次开始日期不晚于 date 的记录更新其结束日
      if (targetIdx === -1) {
        for (let i = sorted.length - 1; i >= 0; i -= 1) {
          if (sorted[i].startDate <= date) {
            targetIdx = i;
            break;
          }
        }
      }
      if (targetIdx === -1) {
        return prev;
      }
      const next = [...sorted];
      next[targetIdx] = { ...next[targetIdx], endDate: date };
      updated = true;
      return { ...prev, periods: next };
    });
    if (updated) {
      showToast(`已更新经期结束日期为 ${date}`, 'success');
    } else {
      showToast('请先设置一次经期开始日期', 'warning');
    }
  };

  // 从日历移除某日的经期标记
  const handleRemovePeriodDay = (date: string) => {
    setData((prev) => {
      const nextPeriods: PeriodRecord[] = [];
      for (const p of prev.periods) {
        const effectiveEnd =
          p.endDate ?? addDays(p.startDate, Math.max(1, prev.settings.defaultPeriodLength) - 1);
        if (date < p.startDate || date > effectiveEnd) {
          nextPeriods.push(p);
          continue;
        }
        if (p.startDate === date && effectiveEnd === date) {
          // 单日记录直接移除
          continue;
        }
        if (p.startDate === date) {
          nextPeriods.push({ ...p, startDate: addDays(date, 1), endDate: p.endDate });
        } else {
          nextPeriods.push({ ...p, endDate: addDays(date, -1) });
        }
      }
      return { ...prev, periods: sortPeriods(nextPeriods) };
    });
    showToast(`已取消 ${date} 的经期标记`, 'info');
  };

  const handleDeletePeriod = (id: string) => {
    setData((prev) => ({
      ...prev,
      periods: prev.periods.filter((p) => p.id !== id),
    }));
    showToast('已删除该条经期记录', 'info');
  };

  const handleSaveLog = (log: DailyLog) => {
    setData((prev) => ({
      ...prev,
      logs: { ...prev.logs, [log.date]: log },
    }));
    setLogModalDate(null);
    showToast(`已保存 ${log.date} 的状态记录`, 'success');
  };

  const handleDeleteLog = (date: string) => {
    setData((prev) => {
      const nextLogs = { ...prev.logs };
      delete nextLogs[date];
      return { ...prev, logs: nextLogs };
    });
    setLogModalDate(null);
    showToast(`已删除 ${date} 的状态记录`, 'info');
  };

  const handleToggleCareItem = (itemId: string) => {
    setData((prev) => {
      const current = prev.careChecklist[todayStr] ?? [];
      const exists = current.includes(itemId);
      const nextList = exists ? current.filter((id) => id !== itemId) : [...current, itemId];
      return {
        ...prev,
        careChecklist: { ...prev.careChecklist, [todayStr]: nextList },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<UserSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleLoadSampleData = () => {
    setData(createSampleData(todayStr));
    showToast('已加载 4 个月演示数据，快看看日历和趋势图表吧！', 'success');
  };

  const handleExportJson = async () => {
    const res = await exportBackupJson(data);
    if (res.method === 'download') {
      showToast(`已导出备份文件 ${res.filename}`, 'success');
    } else if (res.method === 'clipboard') {
      showToast('已将 JSON 备份内容复制到剪贴板', 'success');
    } else {
      showToast('导出失败，请检查浏览器权限', 'warning');
    }
  };

  const handleExportCsv = () => {
    const ok = exportBackupCsv(data);
    showToast(ok ? '已导出 CSV 表格文件（可用 Excel 打开）' : '导出 CSV 失败', ok ? 'success' : 'warning');
  };

  const handleImportJsonText = (rawText: string) => {
    const result = parseAndValidateBackup(rawText);
    if (!result.ok) {
      showToast(result.error, 'warning');
      return;
    }
    setData(result.data);
    showToast(`成功恢复 ${result.data.periods.length} 条经期记录`, 'success');
  };

  const handleExportIcs = () => {
    if (summary.predictions.length === 0) {
      showToast('请先记录至少一次经期，才能生成未来日历提醒', 'warning');
      return;
    }
    const ok = exportReminderIcs(summary.predictions, data.settings);
    showToast(
      ok
        ? '已生成 .ics 日历文件，打开即可导入手机系统日历提醒'
        : '生成 .ics 日历文件失败',
      ok ? 'success' : 'warning'
    );
  };

  const handleSyncNotifications = async () => {
    const res = await syncCycleNotifications(summary.predictions, data.settings);
    showToast(res.message, res.scheduledCount > 0 ? 'success' : 'info');
  };

  const handleSendTestNotification = async () => {
    const res = await sendTestNotification(data.settings.partnerName);
    showToast(res.message, res.ok ? 'success' : 'warning');
  };

  const handleClearAllData = () => {
    setData(createEmptyAppData());
    showToast('已清空所有本地记录', 'info');
  };

  return (
    <div className="app-viewport">
      <div className="app-shell">
        <header className="app-header">
          <div className="header-brand">
            <div className="header-logo" aria-hidden="true">
              <Moon size={19} />
            </div>
            <div className="header-title-group">
              <h1 className="header-title">
                {data.settings.disguiseTitle ? '日常备忘笔记' : '暖期 · MoonCare'}
              </h1>
              <p className="header-subtitle">
                {formatCnDateWithWeekday(todayStr)} · 守护{data.settings.partnerName || '她'}
              </p>
            </div>
          </div>

          <div className="header-actions">
            {pinEnabled && (
              <button
                type="button"
                className="icon-pill-btn"
                onClick={() => setLocked(true)}
              >
                <Lock size={14} />
                锁定
              </button>
            )}
          </div>
        </header>

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        <main className="main-content">
          {activeTab === 'today' && (
            <TodayView
              todayStr={todayStr}
              partnerName={data.settings.partnerName}
              summary={summary}
              todayLog={data.logs[todayStr]}
              checkedCareIds={data.careChecklist[todayStr] ?? []}
              hasAnyPeriods={data.periods.length > 0}
              onStartPeriodToday={() => handleSetPeriodStart(todayStr)}
              onEndPeriodToday={() => handleSetPeriodEnd(todayStr)}
              onOpenTodayLog={() => setLogModalDate(todayStr)}
              onToggleCareItem={handleToggleCareItem}
              onLoadSampleData={handleLoadSampleData}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              todayStr={todayStr}
              periods={data.periods}
              predictions={summary.predictions}
              logs={data.logs}
              settings={data.settings}
              onSetPeriodStart={handleSetPeriodStart}
              onSetPeriodEnd={handleSetPeriodEnd}
              onRemovePeriodDay={handleRemovePeriodDay}
              onOpenLogModal={(d) => setLogModalDate(d)}
            />
          )}

          {activeTab === 'stats' && (
            <StatsView
              stats={summary.stats}
              periods={data.periods}
              logs={data.logs}
              onDeletePeriod={handleDeletePeriod}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              data={data}
              pinEnabled={pinEnabled}
              onUpdateSettings={handleUpdateSettings}
              onOpenPinSetup={() => setSettingUpPin(true)}
              onDisablePin={() => {
                clearPinCode();
                setPinEnabled(false);
                showToast('已关闭隐私密码锁', 'info');
              }}
              onLockNow={() => setLocked(true)}
              onSyncNotifications={() => void handleSyncNotifications()}
              onSendTestNotification={() => void handleSendTestNotification()}
              onExportIcs={handleExportIcs}
              onExportJson={() => void handleExportJson()}
              onExportCsv={handleExportCsv}
              onImportJsonText={handleImportJsonText}
              onLoadSampleData={handleLoadSampleData}
              onClearAllData={handleClearAllData}
            />
          )}
        </main>

        <nav className="bottom-nav" aria-label="主导航">
          <button
            type="button"
            className={`nav-item ${activeTab === 'today' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('today')}
          >
            <Heart size={20} />
            <span>今日</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'calendar' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('calendar')}
          >
            <CalendarDays size={20} />
            <span>日历</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'stats' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('stats')}
          >
            <BarChart3 size={20} />
            <span>统计</span>
          </button>
          <button
            type="button"
            className={`nav-item ${activeTab === 'settings' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={20} />
            <span>设置</span>
          </button>
        </nav>
      </div>

      {logModalDate && (
        <DailyLogModal
          date={logModalDate}
          existingLog={data.logs[logModalDate]}
          onSave={handleSaveLog}
          onDelete={handleDeleteLog}
          onClose={() => setLogModalDate(null)}
        />
      )}

      {locked && (
        <PinLockOverlay
          mode="unlock"
          partnerName={data.settings.partnerName}
          onUnlocked={() => {
            setLocked(false);
            setPinEnabled(isPinEnabled());
          }}
          onSetupComplete={() => undefined}
          onResetAllData={handleClearAllData}
        />
      )}

      {settingUpPin && (
        <PinLockOverlay
          mode="setup"
          partnerName={data.settings.partnerName}
          onUnlocked={() => undefined}
          onSetupComplete={() => {
            setSettingUpPin(false);
            setPinEnabled(true);
            showToast('已开启 4 位数字密码锁', 'success');
          }}
          onCancelSetup={() => setSettingUpPin(false)}
        />
      )}
    </div>
  );
}

export default App;
