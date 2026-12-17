import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { JudgeGrade, StageResult } from '../../types/game';

interface StageProps {
  handsFree: boolean;
  onComplete: (result: StageResult) => void;
}

type BreathPhaseKey = 'inhale' | 'hold' | 'exhale' | 'rest';

const BOX_PHASES: { key: BreathPhaseKey; label: string; cue: string }[] = [
  { key: 'inhale', label: '吸气', cue: '用鼻缓慢深吸 4 秒（按住同步）' },
  { key: 'hold', label: '屏息', cue: '柔和停顿 4 秒，放松肩膀与眉心' },
  { key: 'exhale', label: '呼气', cue: '松开按钮，经口均匀呼尽 4 秒' },
  { key: 'rest', label: '静息', cue: '空肺停顿 4 秒，感受心率慢下来' },
];

const EYE_TRACK_MS = 8000;
const FAR_LOOK_MS = 5000;
const PHASE_MS = 4000;
const BOX_CYCLES = 2; // 8 phases total = 32s

export function BreathStage({ handsFree, onComplete }: StageProps) {
  const stage = STAGES.breath;
  const [subMode, setSubMode] = useState<'eye' | 'far' | 'box'>('eye');
  const [eyeElapsed, setEyeElapsed] = useState(0);
  const [farElapsed, setFarElapsed] = useState(0);

  const [boxStepIdx, setBoxStepIdx] = useState(0); // 0..7
  const [boxPhaseProgress, setBoxPhaseProgress] = useState(0);
  const [holding, setHolding] = useState(false);

  const [score, setScore] = useState(0);
  const [judge, setJudge] = useState<{ grade: JudgeGrade; text: string } | null>(null);

  const startedAtRef = useRef(Date.now());
  const holdingRef = useRef(false);
  const scoreRef = useRef(0);
  const perfRef = useRef(0);
  const syncedMsRef = useRef(0);
  const completedRef = useRef(false);

  holdingRef.current = holding;

  // Phase 1: Figure-8 Eye Tracking (8s)
  useEffect(() => {
    if (subMode !== 'eye') return;
    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const elapsed = now - start;
      setEyeElapsed(elapsed);
      if (elapsed >= EYE_TRACK_MS) {
        soundEngine.playGood();
        scoreRef.current += 30;
        perfRef.current += 1;
        setScore(scoreRef.current);
        setJudge({ grade: 'PERFECT', text: '眼周追焦完成 +30 // 请抬眼看 6 米外远处' });
        setSubMode('far');
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [subMode]);

  // Phase 2: 20-20-20 Distant Look (5s)
  useEffect(() => {
    if (subMode !== 'far') return;
    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const elapsed = now - start;
      setFarElapsed(elapsed);
      if (elapsed >= FAR_LOOK_MS) {
        soundEngine.playPerfect();
        scoreRef.current += 30;
        perfRef.current += 1;
        setScore(scoreRef.current);
        setJudge({ grade: 'PERFECT', text: '睫状肌已放空 +30 // 进入 4-4-4-4 方盒呼吸' });
        soundEngine.playBreathPhase('inhale');
        setSubMode('box');
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [subMode]);

  // Phase 3: 4-4-4-4 Box Breathing (2 full cycles = 8 edges)
  useEffect(() => {
    if (subMode !== 'box' || completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    let elapsedInPhase = 0;
    syncedMsRef.current = 0;

    const currentPhase = BOX_PHASES[boxStepIdx % 4];

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      elapsedInPhase += dt;

      // Check sync accuracy: inhale expects holding, exhale expects released; hold/rest always synced
      const isSynced =
        handsFree ||
        currentPhase.key === 'hold' ||
        currentPhase.key === 'rest' ||
        (currentPhase.key === 'inhale' && holdingRef.current) ||
        (currentPhase.key === 'exhale' && !holdingRef.current);
      if (isSynced) {
        syncedMsRef.current += dt;
      }

      const ratio = Math.min(1, elapsedInPhase / PHASE_MS);
      setBoxPhaseProgress(ratio);

      if (elapsedInPhase >= PHASE_MS) {
        const syncRate = syncedMsRef.current / PHASE_MS;
        const pts = syncRate >= 0.55 ? 30 : 20;
        const isPerf = syncRate >= 0.55;
        scoreRef.current += pts;
        if (isPerf) perfRef.current += 1;
        setScore(scoreRef.current);
        setJudge({
          grade: isPerf ? 'PERFECT' : 'GOOD',
          text: `${currentPhase.label}节拍完成 +${pts}`,
        });

        const nextStep = boxStepIdx + 1;
        if (nextStep >= BOX_CYCLES * 4) {
          completedRef.current = true;
          soundEngine.playStageClear();
          onComplete({
            zoneId: 'breath',
            score: Math.min(stage.maxScore, scoreRef.current),
            maxScore: stage.maxScore,
            perfectCount: perfRef.current,
            goodCount: BOX_CYCLES * 4 + 2 - perfRef.current,
            totalSteps: BOX_CYCLES * 4 + 2,
            durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
            completed: true,
          });
          return;
        }

        const nextPhaseKey = BOX_PHASES[nextStep % 4].key;
        soundEngine.playBreathPhase(nextPhaseKey);
        setBoxStepIdx(nextStep);
        setBoxPhaseProgress(0);
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [boxStepIdx, handsFree, onComplete, stage.maxScore, subMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        soundEngine.unlock();
        setHolding(true);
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
  }, []);

  // Figure-8 parametric position
  const theta = (eyeElapsed / EYE_TRACK_MS) * Math.PI * 4;
  const eyeX = 140 + 96 * Math.sin(theta);
  const eyeY = 90 + 44 * Math.sin(theta * 2);

  // Box perimeter runner coordinates (0..100%)
  const phaseIdx = boxStepIdx % 4;
  const p = boxPhaseProgress * 100;
  let runnerLeft = '0%';
  let runnerTop = '0%';
  if (phaseIdx === 0) {
    runnerLeft = `${p}%`;
    runnerTop = '0%';
  } else if (phaseIdx === 1) {
    runnerLeft = '100%';
    runnerTop = `${p}%`;
  } else if (phaseIdx === 2) {
    runnerLeft = `${100 - p}%`;
    runnerTop = '100%';
  } else {
    runnerLeft = '0%';
    runnerTop = `${100 - p}%`;
  }

  const totalProgress =
    subMode === 'eye'
      ? (eyeElapsed / EYE_TRACK_MS) * 0.2
      : subMode === 'far'
        ? 0.2 + (farElapsed / FAR_LOOK_MS) * 0.15
        : 0.35 + ((boxStepIdx + boxPhaseProgress) / (BOX_CYCLES * 4)) * 0.65;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - totalProgress)));

  const currentBoxPhase = BOX_PHASES[phaseIdx];
  const remainPhaseSec = Math.max(1, Math.ceil((1 - boxPhaseProgress) * 4));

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
          <div className="score-chip">紧张度 {stiffnessLeft}%</div>
          <div className="score-chip">SCORE {score}</div>
        </div>
      </div>

      <div className="judge-banner" aria-live="polite">
        {judge ? (
          <div className={`judge-stamp is-${judge.grade.toLowerCase()}`}>{judge.text}</div>
        ) : (
          <div className="mono-label">先给眼肌松绑，再用 4-4-4-4 方盒呼吸关闭紧绷模式</div>
        )}
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          {subMode === 'eye' && (
            <svg viewBox="0 0 280 180" width="280" height="180" aria-label="8字眼球追踪轨道">
              <path
                d="M 140 90 C 185 20, 240 20, 240 90 C 240 160, 185 160, 140 90 C 95 20, 40 20, 40 90 C 40 160, 95 160, 140 90 Z"
                fill="none"
                stroke="#121212"
                strokeWidth="3"
                strokeDasharray="6 5"
              />
              <rect
                x={eyeX - 14}
                y={eyeY - 14}
                width="28"
                height="28"
                fill="#FF521B"
                stroke="#121212"
                strokeWidth="3"
              />
              <circle cx={eyeX} cy={eyeY} r="4" fill="#FFFFFF" />
            </svg>
          )}

          {subMode === 'far' && (
            <div
              style={{
                width: '100%',
                minHeight: 220,
                background: '#121212',
                color: '#B8F227',
                border: '3px solid #121212',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 18,
                textAlign: 'center',
                gap: 8,
              }}
            >
              <div className="mono-label" style={{ color: '#FFFFFF' }}>
                EYES OFF SCREEN
              </div>
              <div style={{ fontSize: 28, fontWeight: 900 }}>抬眼看窗外 / 远处</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 44, fontWeight: 900 }}>
                {Math.max(1, Math.ceil((FAR_LOOK_MS - farElapsed) / 1000))}s
              </div>
              <div style={{ fontSize: 13, color: '#E4DEC9' }}>听到提示音再看回屏幕</div>
            </div>
          )}

          {subMode === 'box' && (
            <div className={`breath-box-wrap phase-${currentBoxPhase.key}`}>
              <div
                className={`breath-runner phase-${currentBoxPhase.key}`}
                style={{ left: runnerLeft, top: runnerTop }}
              />
              <div>
                <div className="mono-label" style={{ marginBottom: 4 }}>
                  第 {Math.floor(boxStepIdx / 4) + 1} / {BOX_CYCLES} 轮
                </div>
                <div className="breath-center-phase">{currentBoxPhase.label}</div>
                <div className="breath-center-sec">{remainPhaseSec}</div>
              </div>
            </div>
          )}
        </div>

        <div className="control-bay">
          {subMode === 'eye' && (
            <div className="cue-box">
              <div className="cue-step-label">
                步骤 1 / 3 · 剩余 {Math.max(0, (EYE_TRACK_MS - eyeElapsed) / 1000).toFixed(1)}s
              </div>
              <h3 className="cue-main">头部不动 · 眼球慢追红块</h3>
              <p className="cue-detail">
                下巴保持静止，只转动眼球沿着 8 字轨道平缓追随，缓解长期紧盯近距屏幕的僵硬感。
              </p>
            </div>
          )}

          {subMode === 'far' && (
            <div className="cue-box">
              <div className="cue-step-label">步骤 2 / 3 · 20-20-20 远眺放松</div>
              <h3 className="cue-main">视线离开屏幕看远处</h3>
              <p className="cue-detail">
                寻找房间最远处或窗外物体，自然眨眼 2 次，5 秒后会有轻音提醒进入呼吸训练。
              </p>
            </div>
          )}

          {subMode === 'box' && (
            <>
              <div className="cue-box">
                <div className="cue-step-label">
                  步骤 3 / 3 · 4-4-4-4 方盒呼吸 ({boxStepIdx + 1} / {BOX_CYCLES * 4})
                </div>
                <h3 className="cue-main">{currentBoxPhase.label} · 4 秒</h3>
                <p className="cue-detail">{currentBoxPhase.cue}</p>
              </div>

              <button
                type="button"
                className={`nb-btn big-action-btn ${
                  holding
                    ? 'nb-btn-cobalt is-pressed'
                    : currentBoxPhase.key === 'inhale'
                      ? 'nb-btn-cobalt'
                      : currentBoxPhase.key === 'exhale'
                        ? 'nb-btn-volt'
                        : ''
                }`}
                disabled={handsFree}
                onPointerDown={() => {
                  soundEngine.unlock();
                  setHolding(true);
                }}
                onPointerUp={() => setHolding(false)}
                onPointerLeave={() => setHolding(false)}
                onPointerCancel={() => setHolding(false)}
              >
                {handsFree
                  ? `免手跟拍中：${currentBoxPhase.label} (${remainPhaseSec}s)`
                  : currentBoxPhase.key === 'inhale'
                    ? holding
                      ? '正在深吸气 · 保持按住'
                      : '按住同步吸气 (SPACE)'
                    : currentBoxPhase.key === 'exhale'
                      ? holding
                        ? '松开按钮彻底呼气！'
                        : '正在缓慢呼气 · 保持松开'
                      : `${currentBoxPhase.label}中 · 跟随节拍即可`}
              </button>
            </>
          )}

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
