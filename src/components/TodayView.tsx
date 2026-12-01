// 首页“今日”视图：SVG 倒计时圆环、快捷记录、暖心关怀清单与当日状态速览
import { CheckCircle2, Circle, Droplets, HeartHandshake, NotebookPen, Sparkles } from 'lucide-react';
import type { DailyLog, TodaySummary } from '../types/tracker';
import { getCareAdvice } from '../utils/cycleEngine';
import { formatShortCnDate } from '../utils/dateUtils';

interface TodayViewProps {
  todayStr: string;
  partnerName: string;
  summary: TodaySummary;
  todayLog?: DailyLog;
  checkedCareIds: string[];
  hasAnyPeriods: boolean;
  onStartPeriodToday: () => void;
  onEndPeriodToday: () => void;
  onOpenTodayLog: () => void;
  onToggleCareItem: (itemId: string) => void;
  onLoadSampleData: () => void;
}

const FLOW_TEXT: Record<string, string> = {
  none: '无流量',
  spotting: '点滴',
  light: '偏少',
  medium: '适中',
  heavy: '较多',
};

const PAIN_TEXT: Record<number, string> = {
  0: '无痛',
  1: '轻微不适',
  2: '明显痛感',
  3: '严重痛经',
};

export function TodayView({
  todayStr,
  partnerName,
  summary,
  todayLog,
  checkedCareIds,
  hasAnyPeriods,
  onStartPeriodToday,
  onEndPeriodToday,
  onOpenTodayLog,
  onToggleCareItem,
  onLoadSampleData,
}: TodayViewProps) {
  const advice = getCareAdvice(summary.phase, summary.periodDayIndex);
  const upcomingOvulationDate =
    summary.predictions.find((p) => p.ovulationDate >= todayStr)?.ovulationDate ??
    summary.nextOvulationDate;

  const ringRadius = 72;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset =
    circumference - (circumference * Math.min(100, Math.max(0, summary.progressPercent))) / 100;

  const badgeClass =
    summary.phase === 'period'
      ? 'badge badge--period'
      : summary.phase === 'pms'
        ? 'badge badge--pms'
        : summary.phase === 'ovulation' || summary.phase === 'fertile'
          ? 'badge badge--ovulation'
          : summary.phase === 'late'
            ? 'badge badge--late'
            : 'badge';

  const ringCaption =
    summary.phase === 'period'
      ? '大姨妈进行中'
      : summary.phase === 'late'
        ? '周期提醒'
        : summary.phase === 'unknown'
          ? '开启陪伴记录'
          : '距下次预计经期';

  return (
    <>
      <section className="card hero-card">
        <span className={badgeClass}>{summary.phaseLabel}</span>

        <div className="ring-wrapper">
          <svg className="ring-svg" viewBox="0 0 176 176" aria-hidden="true">
            <circle className="ring-track" cx="88" cy="88" r={ringRadius} />
            <circle
              className="ring-progress"
              cx="88"
              cy="88"
              r={ringRadius}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="ring-center">
            <span className="ring-caption">{ringCaption}</span>
            <span className="ring-value">{summary.headline}</span>
            {summary.cycleDay !== null && (
              <span className="ring-cycle-day">周期第 {summary.cycleDay} 天</span>
            )}
          </div>
        </div>

        <p className="hero-subline">{summary.subline}</p>

        {hasAnyPeriods && (
          <div className="hero-meta-grid">
            <div className="mini-stat">
              <span className="mini-stat-label">下次预计经期</span>
              <span className="mini-stat-value">
                {summary.nextPeriodDate ? formatShortCnDate(summary.nextPeriodDate) : '--'}
              </span>
            </div>
            <div className="mini-stat">
              <span className="mini-stat-label">下次预计排卵日</span>
              <span className="mini-stat-value">
                {upcomingOvulationDate ? formatShortCnDate(upcomingOvulationDate) : '--'}
              </span>
            </div>
          </div>
        )}

        <div className="action-row">
          {summary.ongoingPeriod ? (
            <button type="button" className="btn btn-primary" onClick={onEndPeriodToday}>
              <Droplets size={17} />
              标记今日经期结束
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onStartPeriodToday}>
              <Droplets size={17} />
              记录今日大姨妈来了
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onOpenTodayLog}>
            <NotebookPen size={17} />
            记录今日状态
          </button>
        </div>

        {!hasAnyPeriods && (
          <button type="button" className="btn btn-soft btn-sm btn-block" onClick={onLoadSampleData}>
            <Sparkles size={15} />
            先加载 4 个月演示数据体验完整预测与图表
          </button>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <HeartHandshake size={18} color="var(--accent)" />
            {advice.title}
          </h2>
          <span className="badge">{partnerName || '她'}的关怀指南</span>
        </div>

        <p className="advice-summary">{advice.summary}</p>

        <div className="checklist-group">
          {advice.checklist.map((item) => {
            const done = checkedCareIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`check-item ${done ? 'is-done' : ''}`}
                onClick={() => onToggleCareItem(item.id)}
              >
                {done ? (
                  <CheckCircle2 size={18} color="var(--success)" />
                ) : (
                  <Circle size={18} color="var(--text-muted)" />
                )}
                <span>{item.text}</span>
              </button>
            );
          })}
        </div>

        <div className="tips-columns">
          <div className="tips-box">
            <h3 className="tips-box-title">推荐这样照顾</h3>
            <ul className="tips-list">
              {advice.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
          <div className="tips-box">
            <h3 className="tips-box-title">贴心避坑提醒</h3>
            <ul className="tips-list">
              {advice.avoid.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">今日状态速览</h2>
          <button type="button" className="btn btn-soft btn-sm" onClick={onOpenTodayLog}>
            {todayLog ? '编辑' : '去记录'}
          </button>
        </div>

        {todayLog ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="chip-list">
              {todayLog.flow && <span className="chip is-active">流量：{FLOW_TEXT[todayLog.flow]}</span>}
              {todayLog.pain !== undefined && (
                <span className="chip is-active">痛感：{PAIN_TEXT[todayLog.pain]}</span>
              )}
              {todayLog.mood.map((m) => (
                <span key={`m-${m}`} className="chip">
                  情绪·{m}
                </span>
              ))}
              {todayLog.symptoms.map((s) => (
                <span key={`s-${s}`} className="chip">
                  {s}
                </span>
              ))}
              {todayLog.habits.map((h) => (
                <span key={`h-${h}`} className="chip">
                  {h}
                </span>
              ))}
            </div>
            {todayLog.note && (
              <p className="advice-summary" style={{ margin: 0 }}>
                备注：{todayLog.note}
              </p>
            )}
          </div>
        ) : (
          <p className="muted-note">今天还没有记录流量、痛经或情绪状态，点右上角“去记录”即可补充。</p>
        )}
      </section>
    </>
  );
}
