// 每日状态记录抽屉弹窗（流量、痛经、情绪、症状、饮品习惯与暖心备注）
import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { DailyLog, FlowLevel, PainLevel } from '../types/tracker';
import { formatCnDateWithWeekday } from '../utils/dateUtils';

const FLOW_OPTIONS: Array<{ value: FlowLevel; label: string }> = [
  { value: 'none', label: '无' },
  { value: 'spotting', label: '点滴' },
  { value: 'light', label: '偏少' },
  { value: 'medium', label: '适中' },
  { value: 'heavy', label: '较多' },
];

const PAIN_OPTIONS: Array<{ value: PainLevel; label: string }> = [
  { value: 0, label: '无痛' },
  { value: 1, label: '轻微' },
  { value: 2, label: '明显' },
  { value: 3, label: '严重' },
];

const MOOD_OPTIONS = ['开心', '平静', '黏人', '疲惫', '烦躁', '敏感', '怕冷', '想吃甜食'];
const SYMPTOM_OPTIONS = ['小腹坠痛', '腰酸', '胸胀', '头痛', '易困', '爆痘', '胃口差', '水肿'];
const HABIT_OPTIONS = ['喝了红糖姜茶', '多喝温水', '贴了暖宝宝', '没喝冷饮', '早睡', '散步运动'];

interface DailyLogModalProps {
  date: string;
  existingLog?: DailyLog;
  onSave: (log: DailyLog) => void;
  onDelete: (date: string) => void;
  onClose: () => void;
}

export function DailyLogModal({
  date,
  existingLog,
  onSave,
  onDelete,
  onClose,
}: DailyLogModalProps) {
  const [flow, setFlow] = useState<FlowLevel | undefined>(existingLog?.flow);
  const [pain, setPain] = useState<PainLevel | undefined>(existingLog?.pain);
  const [mood, setMood] = useState<string[]>(existingLog?.mood ?? []);
  const [symptoms, setSymptoms] = useState<string[]>(existingLog?.symptoms ?? []);
  const [habits, setHabits] = useState<string[]>(existingLog?.habits ?? []);
  const [note, setNote] = useState<string>(existingLog?.note ?? '');

  useEffect(() => {
    setFlow(existingLog?.flow);
    setPain(existingLog?.pain);
    setMood(existingLog?.mood ?? []);
    setSymptoms(existingLog?.symptoms ?? []);
    setHabits(existingLog?.habits ?? []);
    setNote(existingLog?.note ?? '');
  }, [date, existingLog]);

  const toggleItem = (list: string[], setter: (next: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setter(list.filter((x) => x !== item));
    } else {
      setter([...list, item]);
    }
  };

  const handleSubmit = () => {
    onSave({
      date,
      flow,
      pain,
      mood,
      symptoms,
      habits,
      note: note.trim(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`记录 ${date} 状态`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>记录她的状态</h3>
            <span className="muted-note">{formatCnDateWithWeekday(date)}</span>
          </div>
          <button
            type="button"
            className="icon-pill-btn"
            aria-label="关闭弹窗"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div>
            <p className="section-label">经期流量</p>
            <div className="chip-list">
              {FLOW_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${flow === opt.value ? 'is-active' : ''}`}
                  onClick={() => setFlow(flow === opt.value ? undefined : opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="section-label">痛经 / 不适程度</p>
            <div className="chip-list">
              {PAIN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${pain === opt.value ? 'is-active' : ''}`}
                  onClick={() => setPain(pain === opt.value ? undefined : opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="section-label">今日情绪（可多选）</p>
            <div className="chip-list">
              {MOOD_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${mood.includes(item) ? 'is-active' : ''}`}
                  onClick={() => toggleItem(mood, setMood, item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="section-label">身体症状（可多选）</p>
            <div className="chip-list">
              {SYMPTOM_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${symptoms.includes(item) ? 'is-active' : ''}`}
                  onClick={() => toggleItem(symptoms, setSymptoms, item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="section-label">饮品与照顾习惯</p>
            <div className="chip-list">
              {HABIT_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${habits.includes(item) ? 'is-active' : ''}`}
                  onClick={() => toggleItem(habits, setHabits, item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="section-label">暖心备注</p>
            <textarea
              className="textarea-input"
              placeholder="记一下她今天想吃什么、需要注意什么，或者暖心小事..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div className="modal-footer">
          {existingLog && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(date)}
            >
              <Trash2 size={15} />
              删除
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 2 }}
            onClick={handleSubmit}
          >
            保存记录
          </button>
        </div>
      </div>
    </div>
  );
}
