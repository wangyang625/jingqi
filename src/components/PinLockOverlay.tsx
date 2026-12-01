// 4 位数字密码锁全屏界面（支持解锁验证与设置新密码）
import { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { clearPinCode, setPinCode, verifyPinCode } from '../utils/pinAuth';

interface PinLockOverlayProps {
  mode: 'unlock' | 'setup';
  partnerName: string;
  onUnlocked: () => void;
  onSetupComplete: () => void;
  onCancelSetup?: () => void;
  onResetAllData?: () => void;
}

export function PinLockOverlay({
  mode,
  partnerName,
  onUnlocked,
  onSetupComplete,
  onCancelSetup,
  onResetAllData,
}: PinLockOverlayProps) {
  const [digits, setDigits] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [showForgotConfirm, setShowForgotConfirm] = useState(false);

  const triggerShake = (msg: string) => {
    setError(msg);
    setShaking(true);
    setDigits('');
    setTimeout(() => setShaking(false), 360);
  };

  const handleDigit = async (num: string) => {
    if (digits.length >= 4) return;
    const next = digits + num;
    setDigits(next);
    setError('');

    if (next.length < 4) return;

    if (mode === 'unlock') {
      const ok = await verifyPinCode(next);
      if (ok) {
        setDigits('');
        onUnlocked();
      } else {
        triggerShake('密码不正确，请重试');
      }
      return;
    }

    // setup 模式：两次输入确认
    if (firstPin === null) {
      setFirstPin(next);
      setDigits('');
      return;
    }

    if (firstPin === next) {
      await setPinCode(next);
      setDigits('');
      setFirstPin(null);
      onSetupComplete();
    } else {
      setFirstPin(null);
      triggerShake('两次输入不一致，请重新设置');
    }
  };

  const handleBackspace = () => {
    setDigits((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const title =
    mode === 'unlock'
      ? `隐私保护已锁定`
      : firstPin === null
        ? '设置 4 位数字密码'
        : '再次输入以确认密码';

  const subtitle =
    mode === 'unlock'
      ? `输入密码后查看${partnerName || '她'}的经期与关怀记录`
      : firstPin === null
        ? '用于保护你们的私密记录不被他人误看'
        : '请再输入一遍刚才设置的 4 位数字';

  return (
    <div className="pin-overlay" role="dialog" aria-modal="true" aria-label={title}>
      <div className="pin-card">
        <div className="header-logo" style={{ width: 52, height: 52, borderRadius: 16 }}>
          {mode === 'unlock' ? <Lock size={24} /> : <ShieldCheck size={24} />}
        </div>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 19 }}>{title}</h2>
          <p className="muted-note">{subtitle}</p>
        </div>

        <div className={`pin-dots ${shaking ? 'is-shake' : ''}`} aria-label={`已输入 ${digits.length} 位`}>
          {[0, 1, 2, 3].map((idx) => (
            <span key={idx} className={`pin-dot ${idx < digits.length ? 'is-filled' : ''}`} />
          ))}
        </div>

        {error ? <p className="error-text">{error}</p> : <div style={{ height: 18 }} />}

        <div className="pin-keypad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              className="pin-key"
              onClick={() => void handleDigit(n)}
            >
              {n}
            </button>
          ))}
          {mode === 'setup' && onCancelSetup ? (
            <button
              type="button"
              className="pin-key pin-key--muted"
              onClick={onCancelSetup}
            >
              <X size={18} />
            </button>
          ) : (
            <button
              type="button"
              className="pin-key pin-key--muted"
              onClick={() => setShowForgotConfirm((v) => !v)}
            >
              忘记
            </button>
          )}
          <button type="button" className="pin-key" onClick={() => void handleDigit('0')}>
            0
          </button>
          <button
            type="button"
            className="pin-key pin-key--muted"
            aria-label="删除一位"
            onClick={handleBackspace}
          >
            <Delete size={18} />
          </button>
        </div>

        {showForgotConfirm && mode === 'unlock' && (
          <div className="card" style={{ width: '100%', padding: 12, textAlign: 'left' }}>
            <p className="muted-note" style={{ marginBottom: 10 }}>
              本地密码采用不可逆哈希保存，无法找回。若确实忘记，可选择清除密码锁并清空本地数据后重新使用。
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setShowForgotConfirm(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ flex: 1 }}
                onClick={() => {
                  clearPinCode();
                  onResetAllData?.();
                  onUnlocked();
                }}
              >
                重置应用
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
