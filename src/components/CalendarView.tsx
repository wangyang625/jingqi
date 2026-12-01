// 月历视图：展示实际经期、预测经期、易孕期、排卵日与选中日期的快速编辑面板
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Droplets, NotebookPen, RotateCcw } from 'lucide-react';
import type { DailyLog, PeriodRecord, PredictedCycle, UserSettings } from '../types/tracker';
import { getDayStatus } from '../utils/cycleEngine';
import { formatCnDateWithWeekday, getMonthGrid, parseLocalDate } from '../utils/dateUtils';

interface CalendarViewProps {
  todayStr: string;
  periods: PeriodRecord[];
  predictions: PredictedCycle[];
  logs: Record<string, DailyLog>;
  settings: UserSettings;
  onSetPeriodStart: (date: string) => void;
  onSetPeriodEnd: (date: string) => void;
  onRemovePeriodDay: (date: string) => void;
  onOpenLogModal: (date: string) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export function CalendarView({
  todayStr,
  periods,
  predictions,
  logs,
  settings,
  onSetPeriodStart,
  onSetPeriodEnd,
  onRemovePeriodDay,
  onOpenLogModal,
}: CalendarViewProps) {
  const initial = parseLocalDate(todayStr);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const cells = getMonthGrid(viewYear, viewMonth);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = parseLocalDate(todayStr);
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth() + 1);
    setSelectedDate(todayStr);
  };

  const selectedStatus = getDayStatus(selectedDate, periods, predictions, settings, todayStr);
  const selectedLog = logs[selectedDate];

  const getPhaseTags = () => {
    const tags: string[] = [];
    if (selectedStatus.isActualPeriod) tags.push('实际经期');
    else if (selectedStatus.isPredictedPeriod) tags.push('预测经期');
    if (selectedStatus.isOvulation) tags.push('预计排卵日');
    else if (selectedStatus.isFertile) tags.push('易孕期');
    if (selectedStatus.isPms) tags.push('经前关怀期');
    if (selectedStatus.cycleDay) tags.push(`周期第 ${selectedStatus.cycleDay} 天`);
    if (tags.length === 0) tags.push('普通日期');
    return tags;
  };

  return (
    <>
      <section className="card">
        <div className="cal-toolbar">
          <h2 className="cal-month-title">
            {viewYear} 年 {viewMonth} 月
          </h2>
          <div className="cal-nav-group">
            <button type="button" className="icon-pill-btn" onClick={goToday}>
              <RotateCcw size={13} />
              今天
            </button>
            <button
              type="button"
              className="icon-pill-btn"
              aria-label="上个月"
              onClick={goPrevMonth}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="icon-pill-btn"
              aria-label="下个月"
              onClick={goNextMonth}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="cal-weekdays">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="cal-grid">
          {cells.map((cell) => {
            const status = getDayStatus(cell.date, periods, predictions, settings, todayStr);
            const hasLog = Boolean(logs[cell.date]);
            const classNames = ['cal-cell'];
            if (!cell.inCurrentMonth) classNames.push('is-outside');
            if (status.isActualPeriod) classNames.push('is-actual');
            else if (status.isPredictedPeriod) classNames.push('is-predicted');
            else if (status.isOvulation) classNames.push('is-ovulation');
            else if (status.isFertile) classNames.push('is-fertile');
            else if (status.isPms) classNames.push('is-pms');

            if (cell.date === todayStr) classNames.push('is-today');
            if (cell.date === selectedDate) classNames.push('is-selected');

            return (
              <button
                key={cell.date}
                type="button"
                className={classNames.join(' ')}
                aria-label={`${cell.date}`}
                onClick={() => setSelectedDate(cell.date)}
              >
                <span>{cell.dayNumber}</span>
                <span className="cal-dot-row">
                  {hasLog && <span className="cal-log-dot" title="有状态记录" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cal-legend">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--period-bg)' }} />
            实际经期
          </span>
          <span className="legend-item">
            <span
              className="legend-swatch"
              style={{
                background: 'var(--predicted-bg)',
                border: '1px dashed var(--predicted-border)',
              }}
            />
            预测经期
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--ovulation-bg)' }} />
            排卵日
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--fertile-bg)' }} />
            易孕期
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--pms-bg)' }} />
            经前期
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h3 className="card-title">{formatCnDateWithWeekday(selectedDate)}</h3>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => onOpenLogModal(selectedDate)}
          >
            <NotebookPen size={14} />
            {selectedLog ? '编辑状态' : '记状态'}
          </button>
        </div>

        <div className="chip-list" style={{ marginBottom: 12 }}>
          {getPhaseTags().map((tag) => (
            <span key={tag} className="badge">
              {tag}
            </span>
          ))}
        </div>

        <div className="action-row" style={{ marginBottom: selectedLog ? 12 : 0 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onSetPeriodStart(selectedDate)}
          >
            <Droplets size={15} />
            设为经期开始
          </button>
          {selectedStatus.isActualPeriod ? (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onRemovePeriodDay(selectedDate)}
            >
              取消该日经期标记
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onSetPeriodEnd(selectedDate)}
            >
              设为经期结束
            </button>
          )}
        </div>

        {selectedLog && (
          <div className="tips-box">
            <h4 className="tips-box-title">当日记录摘要</h4>
            <div className="chip-list">
              {selectedLog.mood.map((m) => (
                <span key={m} className="chip">
                  {m}
                </span>
              ))}
              {selectedLog.symptoms.map((s) => (
                <span key={s} className="chip">
                  {s}
                </span>
              ))}
              {selectedLog.habits.map((h) => (
                <span key={h} className="chip">
                  {h}
                </span>
              ))}
            </div>
            {selectedLog.note && (
              <p className="muted-note" style={{ marginTop: 8 }}>
                备注：{selectedLog.note}
              </p>
            )}
          </div>
        )}
      </section>
    </>
  );
}
