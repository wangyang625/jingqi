// 设置与隐私/备份管理视图
import { useRef, useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Download,
  FileSpreadsheet,
  Lock,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppData, ThemeTone, UserSettings } from '../types/tracker';
import { isNativeAndroid } from '../utils/notifications';

interface SettingsViewProps {
  data: AppData;
  pinEnabled: boolean;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onOpenPinSetup: () => void;
  onDisablePin: () => void;
  onLockNow: () => void;
  onSyncNotifications: () => void;
  onSendTestNotification: () => void;
  onExportIcs: () => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onImportJsonText: (rawText: string) => void;
  onLoadSampleData: () => void;
  onClearAllData: () => void;
}

const REMIND_OPTIONS = [
  { day: 3, label: '提前 3 天' },
  { day: 1, label: '提前 1 天' },
  { day: 0, label: '当天提醒' },
];

const THEME_OPTIONS: Array<{ value: ThemeTone; label: string }> = [
  { value: 'rose', label: '暖樱粉' },
  { value: 'peach', label: '蜜桃奶油' },
  { value: 'lavender', label: '薰衣草雾' },
];

export function SettingsView({
  data,
  pinEnabled,
  onUpdateSettings,
  onOpenPinSetup,
  onDisablePin,
  onLockNow,
  onSyncNotifications,
  onSendTestNotification,
  onExportIcs,
  onExportJson,
  onExportCsv,
  onImportJsonText,
  onLoadSampleData,
  onClearAllData,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const { settings } = data;
  const nativeAndroid = isNativeAndroid();

  const toggleRemindDay = (day: number) => {
    const exists = settings.remindDaysBefore.includes(day);
    const next = exists
      ? settings.remindDaysBefore.filter((d) => d !== day)
      : [...settings.remindDaysBefore, day].sort((a, b) => b - a);
    onUpdateSettings({ remindDaysBefore: next });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportJsonText(text);
    e.target.value = '';
  };

  return (
    <>
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">基础与主题设置</h2>
        </div>

        <div className="field-group">
          <div className="field-row">
            <label className="field-label" htmlFor="partner-name-input">
              <span>她的昵称</span>
              <span className="field-desc">将用于关怀提示与日历提醒文案</span>
            </label>
            <input
              id="partner-name-input"
              type="text"
              className="text-input"
              style={{ width: 132 }}
              maxLength={16}
              value={settings.partnerName}
              onChange={(e) => onUpdateSettings({ partnerName: e.target.value })}
            />
          </div>

          <div className="field-row">
            <label className="field-label" htmlFor="cycle-len-input">
              <span>默认周期长度（天）</span>
              <span className="field-desc">历史不足 2 次时按此天数推算</span>
            </label>
            <input
              id="cycle-len-input"
              type="number"
              min={20}
              max={45}
              className="number-input"
              value={settings.defaultCycleLength}
              onChange={(e) =>
                onUpdateSettings({
                  defaultCycleLength: Math.max(20, Math.min(45, Number(e.target.value) || 28)),
                })
              }
            />
          </div>

          <div className="field-row">
            <label className="field-label" htmlFor="period-len-input">
              <span>默认经期天数（天）</span>
              <span className="field-desc">未标记结束时按此天数预估</span>
            </label>
            <input
              id="period-len-input"
              type="number"
              min={2}
              max={10}
              className="number-input"
              value={settings.defaultPeriodLength}
              onChange={(e) =>
                onUpdateSettings({
                  defaultPeriodLength: Math.max(2, Math.min(10, Number(e.target.value) || 5)),
                })
              }
            />
          </div>

          <div>
            <p className="section-label">主题色调</p>
            <div className="chip-list">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${settings.themeTone === opt.value ? 'is-active' : ''}`}
                  onClick={() => onUpdateSettings({ themeTone: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Bell size={18} color="var(--accent)" />
            暖心提醒设置
          </h2>
          <span className="badge">{nativeAndroid ? '安卓原生通知' : '日历 + 本地引擎'}</span>
        </div>

        <div className="field-group">
          <div>
            <p className="section-label">经期提醒节点</p>
            <div className="chip-list">
              {REMIND_OPTIONS.map((opt) => (
                <button
                  key={opt.day}
                  type="button"
                  className={`chip ${
                    settings.remindDaysBefore.includes(opt.day) ? 'is-active' : ''
                  }`}
                  onClick={() => toggleRemindDay(opt.day)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-row">
            <label className="field-label" htmlFor="remind-hour-select">
              <span>提醒时间</span>
              <span className="field-desc">安卓通知默认在此时刻推送</span>
            </label>
            <select
              id="remind-hour-select"
              className="select-input"
              value={settings.remindHour}
              onChange={(e) => onUpdateSettings({ remindHour: Number(e.target.value) })}
            >
              {[7, 8, 9, 10, 12, 18, 20, 21].map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <div className="field-label">
              <span>排卵日提醒</span>
              <span className="field-desc">排卵日当天同步生成提醒</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enableOvulationReminder}
              className={`switch-btn ${settings.enableOvulationReminder ? 'is-on' : ''}`}
              onClick={() =>
                onUpdateSettings({ enableOvulationReminder: !settings.enableOvulationReminder })
              }
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className="action-row">
            <button type="button" className="btn btn-soft btn-sm" onClick={onExportIcs}>
              <CalendarPlus size={15} />
              导出 .ics 日历
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSyncNotifications}>
              <Bell size={15} />
              {nativeAndroid ? '立即同步安卓通知' : '检测通知能力'}
            </button>
          </div>

          {nativeAndroid && (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-block"
              onClick={onSendTestNotification}
            >
              发送 3 秒后测试通知
            </button>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Shield size={18} color="var(--accent)" />
            隐私与密码锁
          </h2>
          <span className="badge">{pinEnabled ? '已开启密码锁' : '未开启'}</span>
        </div>

        <div className="field-group">
          <div className="field-row">
            <div className="field-label">
              <span>低调伪装标题</span>
              <span className="field-desc">网页标签显示为“日常备忘笔记”</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.disguiseTitle}
              className={`switch-btn ${settings.disguiseTitle ? 'is-on' : ''}`}
              onClick={() => onUpdateSettings({ disguiseTitle: !settings.disguiseTitle })}
            >
              <span className="switch-knob" />
            </button>
          </div>

          <div className="action-row">
            {pinEnabled ? (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onLockNow}>
                  <Lock size={15} />
                  立即锁定
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={onDisablePin}>
                  关闭密码锁
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ gridColumn: 'span 2' }}
                onClick={onOpenPinSetup}
              >
                <Lock size={15} />
                设置 4 位数字密码锁
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">数据备份与管理</h2>
        </div>

        <div className="field-group">
          <div className="action-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportJson}>
              <Download size={15} />
              导出 JSON 备份
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              导入 JSON 恢复
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => void handleFileChange(e)}
          />

          <div className="action-row">
            <button type="button" className="btn btn-soft btn-sm" onClick={onExportCsv}>
              <FileSpreadsheet size={15} />
              导出 CSV 表格
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={onLoadSampleData}>
              <Sparkles size={15} />
              加载演示数据
            </button>
          </div>

          {!confirmClear ? (
            <button
              type="button"
              className="btn btn-danger btn-sm btn-block"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={15} />
              清空全部本地记录
            </button>
          ) : (
            <div className="tips-box">
              <p className="muted-note" style={{ marginBottom: 8 }}>
                确认要清空所有经期与每日状态记录吗？建议先导出 JSON 备份。
              </p>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmClear(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setConfirmClear(false);
                    onClearAllData();
                  }}
                >
                  确认清空
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
