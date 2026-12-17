import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { JudgeGrade, StageResult } from '../../types/game';

interface StageProps {
  handsFree: boolean;
  onComplete: (result: StageResult) => void;
}

const FINGERS = [
  { name: '拇指', key: 'A', code: 'KeyA', altCode: 'Digit1' },
  { name: '食指', key: 'S', code: 'KeyS', altCode: 'Digit2' },
  { name: '中指', key: 'D', code: 'KeyD', altCode: 'Digit3' },
  { name: '无名', key: 'F', code: 'KeyF', altCode: 'Digit4' },
  { name: '小指', key: 'G', code: 'KeyG', altCode: 'Digit5' },
];

const WAVE_SEQUENCE = [0, 1, 2, 3, 4, 4, 3, 2, 1, 0];

export function WristStage({ handsFree, onComplete }: StageProps) {
  const stage = STAGES.wrist;
  const [subPhase, setSubPhase] = useState<'stretch-left' | 'stretch-right' | 'fingers'>(
    'stretch-left',
  );
  const [stretchProgress, setStretchProgress] = useState(0);
  const [stretchRunning, setStretchRunning] = useState(false);

  const [waveIdx, setWaveIdx] = useState(0);
  const [lastHitFinger, setLastHitFinger] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [judge, setJudge] = useState<{ grade: JudgeGrade; text: string } | null>(null);

  const startedAtRef = useRef(Date.now());
  const progressRef = useRef(0);
  const completedRef = useRef(false);

  const totalUnits = 2 + WAVE_SEQUENCE.length;
  const doneUnits =
    subPhase === 'stretch-left'
      ? stretchProgress
      : subPhase === 'stretch-right'
        ? 1 + stretchProgress
        : 2 + waveIdx;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - doneUnits / totalUnits)));

  // Stretch timer (Left then Right forearm)
  useEffect(() => {
    if (subPhase === 'fingers') return;
    if (!stretchRunning && !handsFree) return;

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      const next = Math.min(1, progressRef.current + dt / 4500);
      progressRef.current = next;
      setStretchProgress(next);

      if (next >= 1) {
        soundEngine.playPerfect();
        setScore((s) => s + 50);
        setPerfectCount((p) => p + 1);
        setJudge({
          grade: 'PERFECT',
          text: subPhase === 'stretch-left' ? '左前臂已拉开 +50' : '右前臂已拉开 +50 // 进入五指波浪',
        });
        progressRef.current = 0;
        setStretchProgress(0);
        setStretchRunning(false);
        if (subPhase === 'stretch-left') {
          setSubPhase('stretch-right');
        } else {
          setSubPhase('fingers');
        }
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [handsFree, stretchRunning, subPhase]);

  const hitFinger = useCallback(
    (fingerIndex: number) => {
      if (subPhase !== 'fingers' || completedRef.current) return;
      const expected = FINGERS[WAVE_SEQUENCE[waveIdx]];
      if (fingerIndex !== WAVE_SEQUENCE[waveIdx]) {
        soundEngine.playClick();
        setJudge({ grade: 'OK', text: `请张开并按下「${expected.name} (${expected.key})」` });
        return;
      }

      soundEngine.playFingerKey(fingerIndex);
      setLastHitFinger(fingerIndex);
      const nextScore = score + 20;
      const nextPerf = perfectCount + 1;
      setScore(nextScore);
      setPerfectCount(nextPerf);
      setJudge({ grade: 'PERFECT', text: `${expected.name}充分张开 +20` });

      window.setTimeout(() => setLastHitFinger(null), 260);

      if (waveIdx + 1 >= WAVE_SEQUENCE.length) {
        completedRef.current = true;
        window.setTimeout(() => {
          soundEngine.playStageClear();
          onComplete({
            zoneId: 'wrist',
            score: Math.min(stage.maxScore, nextScore),
            maxScore: stage.maxScore,
            perfectCount: nextPerf,
            goodCount: 0,
            totalSteps: 2 + WAVE_SEQUENCE.length,
            durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
            completed: true,
          });
        }, 420);
        return;
      }

      setWaveIdx((prev) => prev + 1);
    },
    [onComplete, perfectCount, score, stage.maxScore, subPhase, waveIdx],
  );

  // Hands-free wave pacing
  useEffect(() => {
    if (!handsFree || subPhase !== 'fingers' || completedRef.current) return;
    const timer = window.setTimeout(() => {
      hitFinger(WAVE_SEQUENCE[waveIdx]);
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [handsFree, hitFinger, subPhase, waveIdx]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      soundEngine.unlock();
      if (subPhase !== 'fingers' && e.code === 'Space') {
        e.preventDefault();
        setStretchRunning(true);
        return;
      }
      if (subPhase === 'fingers') {
        const idx = FINGERS.findIndex((f) => f.code === e.code || f.altCode === e.code);
        if (idx >= 0) {
          e.preventDefault();
          hitFinger(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hitFinger, subPhase]);

  const targetFinger = WAVE_SEQUENCE[waveIdx];

  return (
    <div className="arena-card">
      <div className="arena-header">
        <div>
          <div className="arena-title-row">
            <span className="zone-code">{stage.code}</span>
            <h2 className="arena-title">{stage.title}</h2>
            <span className="mono-label">{stage.enTitle}</span>
          </div>
        </div>
        <div className="arena-score-box">
          <div className="score-chip">僵硬 {stiffnessLeft}%</div>
          <div className="score-chip">SCORE {score}</div>
        </div>
      </div>

      <div className="judge-banner" aria-live="polite">
        {judge ? (
          <div className={`judge-stamp is-${judge.grade.toLowerCase()}`}>{judge.text}</div>
        ) : (
          <div className="mono-label">告别键鼠手 · 前臂推掌牵拉 + 五指节奏波浪</div>
        )}
      </div>

      {subPhase !== 'fingers' ? (
        <div className="arena-body">
          <div className="visual-bay">
            <svg viewBox="0 0 260 200" width="260" height="200" aria-label="前臂推掌拉伸示意图">
              <g transform={subPhase === 'stretch-right' ? 'translate(260 0) scale(-1 1)' : undefined}>
                {/* Forearm horizontal */}
                <rect x="24" y="92" width="132" height="32" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
                {/* Wrist joint */}
                <circle cx="158" cy="108" r="18" fill={stretchRunning || handsFree ? '#B8F227' : '#FF521B'} stroke="#121212" strokeWidth="3" />
                {/* Palm flexed upward */}
                <rect x="164" y="42" width="28" height="66" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
                {/* Assist pull arrow */}
                <path
                  d="M 218 58 L 196 58 M 204 50 L 196 58 L 204 66"
                  fill="none"
                  stroke="#FF521B"
                  strokeWidth="4"
                />
                {/* Tension lines along underside */}
                <line x1="44" y1="138" x2="148" y2="138" stroke="#121212" strokeWidth="2.5" strokeDasharray="6 4" />
              </g>
              <text x="130" y="176" textAnchor="middle" fontSize="12" fontWeight="900" fontFamily="monospace">
                {subPhase === 'stretch-left' ? 'LEFT FOREARM STRETCH' : 'RIGHT FOREARM STRETCH'}
              </text>
            </svg>
          </div>

          <div className="control-bay">
            <div className="cue-box">
              <div className="cue-step-label">
                阶段 1/2 · {subPhase === 'stretch-left' ? '左手前臂' : '右手前臂'}
              </div>
              <h3 className="cue-main">
                {subPhase === 'stretch-left' ? '伸直左臂 · 轻拉手掌回勾' : '换右手臂 · 轻拉手掌回勾'}
              </h3>
              <p className="cue-detail">
                手肘打直，掌心朝前，另一只手轻压四指往自己方向温和回拉，保持 4.5 秒。
              </p>
            </div>

            <div className="nb-meter">
              <div
                className="nb-meter-fill is-volt"
                style={{ width: `${Math.round(stretchProgress * 100)}%` }}
              />
            </div>

            <button
              type="button"
              className={`nb-btn big-action-btn ${
                stretchRunning || handsFree ? 'nb-btn-volt' : 'nb-btn-accent'
              }`}
              disabled={stretchRunning || handsFree}
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setStretchRunning(true);
              }}
            >
              {stretchRunning || handsFree
                ? `保持牵拉中 · ${Math.max(0, 4.5 * (1 - stretchProgress)).toFixed(1)}s`
                : '我已摆好姿势 · 开始 4.5s 计时 (SPACE)'}
            </button>

            <div className="safety-line">{stage.safetyNote}</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="cue-box">
            <div className="cue-step-label">
              阶段 2/2 · 五指波浪松解 ({waveIdx + 1} / {WAVE_SEQUENCE.length})
            </div>
            <h3 className="cue-main">
              全力张开「{FINGERS[targetFinger].name}」并点击对应琴键
            </h3>
            <p className="cue-detail">
              先将五指用力撑开成扇形，再逐指点按（键盘支持 A S D F G 或 1-5），顺带活动手腕肌腱。
            </p>
          </div>

          <div className="finger-grid">
            {FINGERS.map((f, idx) => {
              const isTarget = idx === targetFinger;
              const isHit = lastHitFinger === idx;
              return (
                <button
                  key={f.key}
                  type="button"
                  className={`finger-key ${isTarget ? 'is-target' : ''} ${isHit ? 'is-hit' : ''}`}
                  onClick={() => {
                    soundEngine.unlock();
                    hitFinger(idx);
                  }}
                >
                  <span style={{ fontSize: 16 }}>{f.name}</span>
                  <span className="finger-hotkey">{f.key}</span>
                </button>
              );
            })}
          </div>

          <div className="nb-meter">
            <div
              className="nb-meter-fill is-volt"
              style={{ width: `${Math.round((waveIdx / WAVE_SEQUENCE.length) * 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
