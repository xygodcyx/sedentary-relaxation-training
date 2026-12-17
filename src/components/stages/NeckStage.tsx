import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { JudgeGrade, StageResult } from '../../types/game';

interface StageProps {
  handsFree: boolean;
  onComplete: (result: StageResult) => void;
}

interface NeckStep {
  label: string;
  angleDeg: number;
  targetDurationMs: number;
  guide: string;
  rigTilt: number;
  rigNod: number;
}

const NECK_STEPS: NeckStep[] = [
  {
    label: '向左慢倾 30°',
    angleDeg: -30,
    targetDurationMs: 4800,
    guide: '双肩下沉不动，左耳缓慢靠向左肩，感受右侧颈部温和拉伸。',
    rigTilt: -26,
    rigNod: 0,
  },
  {
    label: '缓慢回正中立',
    angleDeg: 0,
    targetDurationMs: 2800,
    guide: '头顶像被轻轻向上拎起，还原中立位并放松下巴。',
    rigTilt: 0,
    rigNod: 0,
  },
  {
    label: '向右慢倾 30°',
    angleDeg: 30,
    targetDurationMs: 4800,
    guide: '保持左肩沉稳，右耳缓慢靠向右肩，不要耸肩代偿。',
    rigTilt: 26,
    rigNod: 0,
  },
  {
    label: '收下巴微低 15°',
    angleDeg: 15,
    targetDurationMs: 4800,
    guide: '先水平向后微收下巴，再轻轻低头 15°，拉松后颈枕下肌。',
    rigTilt: 0,
    rigNod: 10,
  },
];

export function NeckStage({ handsFree, onComplete }: StageProps) {
  const stage = STAGES.neck;
  const [stepIdx, setStepIdx] = useState(0);
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [goodCount, setGoodCount] = useState(0);
  const [judge, setJudge] = useState<{ grade: JudgeGrade; text: string } | null>(null);
  const [lockedTransition, setLockedTransition] = useState(false);

  const startedAtRef = useRef(Date.now());
  const progressRef = useRef(0);
  const lastTickStepRef = useRef(-1);
  const completedRef = useRef(false);

  const step = NECK_STEPS[stepIdx];
  const stiffnessLeft = Math.max(
    0,
    Math.round(stage.initialStiffness * (1 - (stepIdx + progress) / NECK_STEPS.length)),
  );

  const advanceStep = useCallback(
    (grade: JudgeGrade, points: number, nextScore: number, nextPerf: number, nextGood: number) => {
      setLockedTransition(true);
      setHolding(false);
      setScore(nextScore);
      setPerfectCount(nextPerf);
      setGoodCount(nextGood);
      setJudge({
        grade,
        text: grade === 'PERFECT' ? `PERFECT +${points} // 稳定释放` : `GOOD +${points} // 已松解`,
      });
      if (grade === 'PERFECT') {
        soundEngine.playPerfect();
      } else {
        soundEngine.playGood();
      }

      window.setTimeout(() => {
        if (stepIdx + 1 >= NECK_STEPS.length) {
          if (!completedRef.current) {
            completedRef.current = true;
            soundEngine.playStageClear();
            onComplete({
              zoneId: 'neck',
              score: Math.min(stage.maxScore, nextScore),
              maxScore: stage.maxScore,
              perfectCount: nextPerf,
              goodCount: nextGood,
              totalSteps: NECK_STEPS.length,
              durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
              completed: true,
            });
          }
          return;
        }
        progressRef.current = 0;
        lastTickStepRef.current = -1;
        setProgress(0);
        setStepIdx((prev) => prev + 1);
        setLockedTransition(false);
      }, 820);
    },
    [onComplete, stage.maxScore, stepIdx],
  );

  useEffect(() => {
    if (lockedTransition) return;
    if (!holding && !handsFree) return;

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      const next = Math.min(1, progressRef.current + dt / step.targetDurationMs);
      progressRef.current = next;
      setProgress(next);

      const quarter = Math.floor(next * 4);
      if (quarter > lastTickStepRef.current && quarter < 4) {
        lastTickStepRef.current = quarter;
        soundEngine.playTick(next);
      }

      if (next >= 1) {
        const pts = 75;
        advanceStep('PERFECT', pts, score + pts, perfectCount + 1, goodCount);
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    advanceStep,
    goodCount,
    handsFree,
    holding,
    lockedTransition,
    perfectCount,
    score,
    step.targetDurationMs,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        soundEngine.unlock();
        if (!lockedTransition) setHolding(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        setHolding(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [lockedTransition]);

  const activeTilt = step.rigTilt * Math.min(1, progress * 1.25);
  const activeNod = step.rigNod * Math.min(1, progress * 1.25);
  const remainSec = Math.max(0, ((1 - progress) * step.targetDurationMs) / 1000).toFixed(1);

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
          <div className="mono-label">
            {handsFree
              ? '免手模式已开启：跟随画面倾角缓慢保持姿势'
              : '按住下方大开关（或长按空格）同步倾头保持'}
          </div>
        )}
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          <svg viewBox="0 0 260 220" width="260" height="220" aria-label="颈椎倾角仪示意图">
            {/* Protractor Arc */}
            <path
              d="M 45 110 A 85 85 0 0 1 215 110"
              fill="none"
              stroke="#121212"
              strokeWidth="2.5"
              strokeDasharray="6 4"
            />
            <line x1="130" y1="22" x2="130" y2="38" stroke="#121212" strokeWidth="3" />
            <text x="34" y="104" fontSize="11" fontWeight="900" fontFamily="monospace">
              -30°
            </text>
            <text x="122" y="16" fontSize="11" fontWeight="900" fontFamily="monospace">
              0°
            </text>
            <text x="206" y="104" fontSize="11" fontWeight="900" fontFamily="monospace">
              +30°
            </text>

            {/* Target angle marker */}
            <g transform={`rotate(${step.rigTilt} 130 132)`}>
              <rect x="124" y="26" width="12" height="16" fill="#B8F227" stroke="#121212" strokeWidth="2.5" />
            </g>

            {/* Fixed Shoulders */}
            <path
              d="M 48 196 L 74 156 L 186 156 L 212 196 Z"
              fill="#FFFFFF"
              stroke="#121212"
              strokeWidth="3.5"
            />
            <rect x="78" y="166" width="104" height="18" fill="#121212" />
            <text
              x="130"
              y="179"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="900"
              fill="#B8F227"
              fontFamily="monospace"
            >
              SHOULDERS LOCKED
            </text>

            {/* Rotating Neck + Head Rig */}
            <g transform={`rotate(${activeTilt} 130 152) translate(0 ${activeNod})`}>
              <rect
                x="116"
                y="116"
                width="28"
                height="40"
                fill={progress >= 0.9 ? '#B8F227' : '#FF521B'}
                stroke="#121212"
                strokeWidth="3"
              />
              <rect
                x="96"
                y="56"
                width="68"
                height="64"
                fill="#FFFFFF"
                stroke="#121212"
                strokeWidth="3.5"
              />
              {/* Face visor */}
              <rect x="108" y="76" width="44" height="16" fill="#121212" />
              <rect x="116" y="81" width="8" height="6" fill="#B8F227" />
              <rect x="136" y="81" width="8" height="6" fill="#B8F227" />
              <line x1="118" y1="104" x2="142" y2="104" stroke="#121212" strokeWidth="3" />
              {/* Centerline needle */}
              <line x1="130" y1="34" x2="130" y2="56" stroke="#FF521B" strokeWidth="3" />
            </g>
          </svg>
        </div>

        <div className="control-bay">
          <div className="cue-box">
            <div className="cue-step-label">
              动作 {stepIdx + 1} / {NECK_STEPS.length} · 剩余 {remainSec}s
            </div>
            <h3 className="cue-main">{step.label}</h3>
            <p className="cue-detail">{step.guide}</p>
          </div>

          <div className="nb-meter" aria-label={`当前动作保持进度 ${Math.round(progress * 100)}%`}>
            <div
              className={`nb-meter-fill ${progress >= 0.85 ? 'is-volt' : ''}`}
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>

          <button
            type="button"
            className={`nb-btn big-action-btn ${
              holding || handsFree ? 'nb-btn-volt is-pressed' : 'nb-btn-accent'
            }`}
            disabled={lockedTransition}
            onPointerDown={() => {
              soundEngine.unlock();
              if (!lockedTransition) setHolding(true);
            }}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
            onPointerCancel={() => setHolding(false)}
          >
            {handsFree
              ? `免手同步中 (${Math.round(progress * 100)}%)`
              : holding
                ? `稳住别松 · ${remainSec}s`
                : '按住倾头保持 (SPACE)'}
          </button>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
