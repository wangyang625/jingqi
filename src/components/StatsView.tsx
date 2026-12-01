// 统计与趋势图表视图：核心周期指标、SVG 趋势折线/柱状图、常见症状汇总与历史时间轴
import { Activity, BarChart3, Trash2 } from 'lucide-react';
import type { CycleStats, DailyLog, PeriodRecord } from '../types/tracker';
import { diffDays, formatShortCnDate } from '../utils/dateUtils';

interface StatsViewProps {
  stats: CycleStats;
  periods: PeriodRecord[];
  logs: Record<string, DailyLog>;
  onDeletePeriod: (id: string) => void;
}

export function StatsView({ stats, periods, logs, onDeletePeriod }: StatsViewProps) {
  // 统计最常见的症状与情绪
  const symptomCounts = new Map<string, number>();
  Object.values(logs).forEach((log) => {
    [...log.symptoms, ...log.mood].forEach((tag) => {
      symptomCounts.set(tag, (symptomCounts.get(tag) ?? 0) + 1);
    });
  });

  const topTags = Array.from(symptomCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxTagCount = topTags.length > 0 ? topTags[0][1] : 1;

  // 准备最近 6 条周期趋势数据
  const recentSeries = stats.historySeries.slice(-6);
  const cycleValues = recentSeries
    .map((s) => s.cycleLength)
    .filter((v): v is number => v !== null);
  const minChartCycle = cycleValues.length > 0 ? Math.min(20, ...cycleValues) - 2 : 20;
  const maxChartCycle = cycleValues.length > 0 ? Math.max(35, ...cycleValues) + 2 : 36;

  const svgWidth = 360;
  const svgHeight = 165;
  const padX = 28;
  const padTop = 22;
  const padBottom = 32;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padTop - padBottom;

  const getYForCycle = (len: number) => {
    const ratio = (len - minChartCycle) / Math.max(1, maxChartCycle - minChartCycle);
    return padTop + plotH - ratio * plotH;
  };

  const cyclePoints = recentSeries
    .map((item, idx) => {
      if (item.cycleLength === null) return null;
      const x =
        recentSeries.length === 1
          ? padX + plotW / 2
          : padX + (idx / Math.max(1, recentSeries.length - 1)) * plotW;
      const y = getYForCycle(item.cycleLength);
      return { x, y, val: item.cycleLength, label: item.label };
    })
    .filter((pt): pt is { x: number; y: number; val: number; label: string } => pt !== null);

  const avgY = getYForCycle(stats.averageCycleLength);

  return (
    <>
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Activity size={18} color="var(--accent)" />
            周期健康总览
          </h2>
          <span className="badge">{stats.regularityLabel}</span>
        </div>

        <div className="stats-grid">
          <div className="stat-tile">
            <span className="stat-tile-label">平均周期长度</span>
            <div className="stat-tile-value">{stats.averageCycleLength} 天</div>
            <span className="stat-tile-hint">
              {stats.shortestCycle && stats.longestCycle
                ? `波动范围 ${stats.shortestCycle}–${stats.longestCycle} 天`
                : '参考默认值'}
            </span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-label">平均经期天数</span>
            <div className="stat-tile-value">{stats.averagePeriodLength} 天</div>
            <span className="stat-tile-hint">已结束 {stats.completedPeriodsCount} 次记录</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-label">累计记录周期</span>
            <div className="stat-tile-value">{stats.cycleCount} 次</div>
            <span className="stat-tile-hint">连续记录预测越准确</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-label">周期波动标准差</span>
            <div className="stat-tile-value">
              {stats.stdDeviation !== null ? `±${stats.stdDeviation} 天` : '--'}
            </div>
            <span className="stat-tile-hint">小于 3 天通常非常规律</span>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">
            <BarChart3 size={18} color="var(--accent)" />
            周期与经期趋势图
          </h2>
          <span className="muted-note">最近 {recentSeries.length} 次</span>
        </div>

        {recentSeries.length === 0 ? (
          <p className="muted-note">暂无经期历史数据，记录两次以上开始日期后即可绘制周期变化曲线。</p>
        ) : (
          <div className="chart-container">
            <svg
              className="chart-svg"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              role="img"
              aria-label="周期趋势图"
            >
              {/* 平均周期虚线 */}
              <line
                x1={padX}
                y1={avgY}
                x2={svgWidth - padX}
                y2={avgY}
                stroke="var(--border)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text x={padX} y={avgY - 5} fontSize="10" fill="var(--text-muted)">
                均值 {stats.averageCycleLength}天
              </text>

              {/* 底部经期天数柱状 */}
              {recentSeries.map((item, idx) => {
                const x =
                  recentSeries.length === 1
                    ? padX + plotW / 2
                    : padX + (idx / Math.max(1, recentSeries.length - 1)) * plotW;
                const barH = Math.min(34, Math.max(8, item.periodLength * 4));
                return (
                  <g key={item.startDate}>
                    <rect
                      x={x - 7}
                      y={svgHeight - padBottom - barH}
                      width={14}
                      height={barH}
                      rx={4}
                      fill="var(--bg-soft-strong)"
                    />
                    <text
                      x={x}
                      y={svgHeight - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--text-muted)"
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}

              {/* 周期天数折线 */}
              {cyclePoints.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={cyclePoints.map((p) => `${p.x},${p.y}`).join(' ')}
                />
              )}

              {cyclePoints.map((pt) => (
                <g key={`${pt.label}-${pt.val}`}>
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill="var(--accent)" stroke="#fff" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y={pt.y - 9}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="var(--accent-deep)"
                  >
                    {pt.val}天
                  </text>
                </g>
              ))}
            </svg>
            <p className="muted-note" style={{ marginTop: 4 }}>
              粉色圆点折线为相邻周期天数，浅粉底柱代表当次经期持续天数。
            </p>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">高频症状与情绪参考</h2>
          <span className="muted-note">累计 {Object.keys(logs).length} 篇日志</span>
        </div>

        {topTags.length === 0 ? (
          <p className="muted-note">记录她的情绪与症状后，这里会自动总结她最容易出现的不适，帮你提前照顾。</p>
        ) : (
          <div className="bar-stat-list">
            {topTags.map(([label, count]) => (
              <div key={label} className="bar-stat-row">
                <div className="bar-stat-head">
                  <span>{label}</span>
                  <span style={{ color: 'var(--text-muted)' }}>{count} 次</span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.round((count / maxTagCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">历史经期时间轴</h2>
        </div>

        {periods.length === 0 ? (
          <p className="muted-note">暂无经期区间记录。</p>
        ) : (
          <div className="history-list">
            {[...periods].reverse().map((record) => {
              const duration = record.endDate
                ? diffDays(record.startDate, record.endDate) + 1
                : null;
              return (
                <div key={record.id} className="history-item">
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>
                      {formatShortCnDate(record.startDate)} →{' '}
                      {record.endDate ? formatShortCnDate(record.endDate) : '进行中'}
                    </div>
                    <div className="muted-note">
                      {record.startDate}
                      {duration ? ` · 共 ${duration} 天` : ' · 尚未标记结束'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-pill-btn"
                    aria-label={`删除 ${record.startDate} 记录`}
                    onClick={() => onDeletePeriod(record.id)}
                  >
                    <Trash2 size={14} color="var(--danger)" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
