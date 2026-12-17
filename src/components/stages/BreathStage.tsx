import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { StageResult } from '../../types/game';

interface StageProps {
  paused: boolean;
  onComplete: (result: StageResult) => void;
}

type BreathPhaseKey = 'inhale' | 'hold' | 'exhale' | 'rest';

const BOX_PHASES: { key: BreathPhaseKey; label: string; voice: string; cue: string }[] = [
  { key: 'inhale', label: '吸气', voice: '慢吸气', cue: '用鼻平缓深吸 4 秒，腹部自然隆起' },
  { key: 'hold', label: '屏息', voice: '轻轻屏息', cue: '柔和停顿 4 秒，放松肩膀与眉心' },
  { key: 'exhale', label: '呼气', voice: '缓慢呼气', cue: '经口细长呼尽 4 秒，把紧绷感吐出来' },
  { key: 'rest', label: '静息', voice: '停顿放松', cue: '空肺静息 4 秒，感受心率慢下来' },
];

const PREP_MS = 3000;
const EYE_TRACK_MS = 9000;
const FAR_LOOK_MS = 6000;
const PHASE_MS = 4000;
const BOX_CYCLES = 2; // 8 edges = 32s

export function BreathStage({ paused, onComplete }: StageProps) {
  const stage = STAGES.breath;
  const [subMode, setSubMode] = useState<'prep' | 'eye' | 'far' | 'box'>('prep');
  const [phaseElapsed, setPhaseElapsed] = useState(0);
  const [boxStepIdx, setBoxStepIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [banner, setBanner] = useState('靠在椅背上彻底放手，跟着光块与呼吸音放松');

  const startedAtRef = useRef(Date.now());
  const elapsedRef = useRef(0);
  const lastPrepSecRef = useRef(4);
  const scoreRef = useRef(0);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    soundEngine.speak('第五关，眼肌与呼吸，请向后靠在椅背上，双手放松，准备开始');
    return () => soundEngine.stopVoice();
  }, []);

  useEffect(() => {
    if (completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    elapsedRef.current = 0;
    lastPrepSecRef.current = 4;

    const targetMs =
      subMode === 'prep'
        ? PREP_MS
        : subMode === 'eye'
          ? EYE_TRACK_MS
          : subMode === 'far'
            ? FAR_LOOK_MS
            : PHASE_MS;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.min(targetMs, elapsedRef.current + dt);
        elapsedRef.current = next;
        setPhaseElapsed(next);

        if (subMode === 'prep') {
          const sec = Math.ceil((PREP_MS - next) / 1000);
          if (sec < lastPrepSecRef.current && sec > 0) {
            lastPrepSecRef.current = sec;
            soundEngine.playCountdownBeep(false);
          }
        }

        if (next >= targetMs) {
          if (subMode === 'prep') {
            soundEngine.playCountdownBeep(true);
            soundEngine.speak('头部不动，只用眼球缓慢追踪橙色方块');
            setBanner('步骤 1/3 // 8 字慢速眼动');
            setSubMode('eye');
            setPhaseElapsed(0);
            return;
          }

          if (subMode === 'eye') {
            soundEngine.playGood();
            soundEngine.speak('现在抬眼看向窗外或最远处，听到提示音再看回来');
            scoreRef.current += 30;
            setScore(scoreRef.current);
            setBanner('眼周追焦完成 +30 // 请抬眼看 6 米外远处');
            setSubMode('far');
            setPhaseElapsed(0);
            return;
          }

          if (subMode === 'far') {
            soundEngine.playPerfect();
            soundEngine.playBreathPhase('inhale');
            soundEngine.speak('看回屏幕或闭上眼睛，方盒呼吸，慢吸气');
            scoreRef.current += 30;
            setScore(scoreRef.current);
            setBanner('睫状肌已放空 +30 // 4-4-4-4 方盒呼吸');
            setSubMode('box');
            setPhaseElapsed(0);
            return;
          }

          // Box breath step complete
          const completedPhase = BOX_PHASES[boxStepIdx % 4];
          scoreRef.current += 30;
          setScore(Math.min(stage.maxScore, scoreRef.current));
          setBanner(`${completedPhase.label}完成 +30`);

          const nextStep = boxStepIdx + 1;
          if (nextStep >= BOX_CYCLES * 4) {
            completedRef.current = true;
            soundEngine.playStageClear();
            window.setTimeout(() => {
              onComplete({
                zoneId: 'breath',
                score: stage.maxScore,
                maxScore: stage.maxScore,
                completedSteps: BOX_CYCLES * 4 + 2,
                totalSteps: BOX_CYCLES * 4 + 2,
                durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
                completed: true,
              });
            }, 600);
            return;
          }

          const upcoming = BOX_PHASES[nextStep % 4];
          soundEngine.playBreathPhase(upcoming.key);
          soundEngine.speak(upcoming.voice);
          setBoxStepIdx(nextStep);
          setPhaseElapsed(0);
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [boxStepIdx, onComplete, stage.maxScore, subMode]);

  const theta = (phaseElapsed / EYE_TRACK_MS) * Math.PI * 4;
  const eyeX = 140 + 96 * Math.sin(theta);
  const eyeY = 90 + 44 * Math.sin(theta * 2);

  const phaseIdx = boxStepIdx % 4;
  const boxRatio = subMode === 'box' ? phaseElapsed / PHASE_MS : 0;
  const p = boxRatio * 100;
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
    subMode === 'prep'
      ? 0
      : subMode === 'eye'
        ? (phaseElapsed / EYE_TRACK_MS) * 0.2
        : subMode === 'far'
          ? 0.2 + (phaseElapsed / FAR_LOOK_MS) * 0.15
          : 0.35 + ((boxStepIdx + boxRatio) / (BOX_CYCLES * 4)) * 0.65;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - totalProgress)));

  const currentBoxPhase = BOX_PHASES[phaseIdx];
  const remainPhaseSec =
    subMode === 'prep'
      ? String(Math.max(1, Math.ceil((PREP_MS - phaseElapsed) / 1000)))
      : subMode === 'eye'
        ? Math.max(0, (EYE_TRACK_MS - phaseElapsed) / 1000).toFixed(1)
        : subMode === 'far'
          ? String(Math.max(1, Math.ceil((FAR_LOOK_MS - phaseElapsed) / 1000)))
          : String(Math.max(1, Math.ceil((PHASE_MS - phaseElapsed) / 1000)));

  return (
    <div className="arena-card">
      <div className="arena-header">
        <div className="arena-title-row">
          <span className="zone-code">{stage.code}</span>
          <h2 className="arena-title">{stage.title}</h2>
          <span className="mono-label">{stage.enTitle}</span>
        </div>
        <div className="arena-score-box">
          <div className="score-chip">紧张度 {stiffnessLeft}%</div>
          <div className="score-chip">SCORE {score}</div>
        </div>
      </div>

      <div className="judge-banner" aria-live="polite">
        <div className={`judge-stamp ${subMode === 'prep' ? 'is-ok' : 'is-perfect'}`}>
          {paused ? '已暂停带练' : banner}
        </div>
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          {(subMode === 'prep' || subMode === 'eye') && (
            <svg viewBox="0 0 280 180" width="280" height="180" aria-label="8字眼球追踪轨道">
              <path
                d="M 140 90 C 185 20, 240 20, 240 90 C 240 160, 185 160, 140 90 C 95 20, 40 20, 40 90 C 40 160, 95 160, 140 90 Z"
                fill="none"
                stroke="#121212"
                strokeWidth="3"
                strokeDasharray="6 5"
              />
              <rect
                x={(subMode === 'prep' ? 140 : eyeX) - 14}
                y={(subMode === 'prep' ? 90 : eyeY) - 14}
                width="28"
                height="28"
                fill={subMode === 'prep' ? '#B8F227' : '#FF521B'}
                stroke="#121212"
                strokeWidth="3"
              />
              <circle cx={subMode === 'prep' ? 140 : eyeX} cy={subMode === 'prep' ? 90 : eyeY} r="4" fill="#FFFFFF" />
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
                {remainPhaseSec}s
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
          <div
            className={`coach-timer-card ${
              subMode === 'prep'
                ? 'is-prep'
                : subMode === 'box' && currentBoxPhase.key === 'inhale'
                  ? 'is-cobalt'
                  : 'is-active'
            }`}
          >
            <div className="coach-timer-top">
              <span className="eyebrow-tag">
                {subMode === 'prep'
                  ? 'PREP // 准备姿态'
                  : subMode === 'eye'
                    ? '步骤 1 / 3 · 8字眼动'
                    : subMode === 'far'
                      ? '步骤 2 / 3 · 远眺放松'
                      : `步骤 3 / 3 · 方盒呼吸 (${boxStepIdx + 1}/${BOX_CYCLES * 4})`}
              </span>
              <span className="coach-big-sec">{remainPhaseSec}s</span>
            </div>
            <h3 className="cue-main">
              {subMode === 'prep'
                ? '靠回椅背 · 放开双手'
                : subMode === 'eye'
                  ? '头部不动 · 眼球慢追橙块'
                  : subMode === 'far'
                    ? '视线离开屏幕看最远处'
                    : `${currentBoxPhase.label} · 4 秒`}
            </h3>
            <p className="cue-detail">
              {subMode === 'prep'
                ? stage.prepTip
                : subMode === 'eye'
                  ? '下巴保持静止，只转动眼球沿着 8 字轨道平缓追随，松解长期紧盯屏幕的僵硬眼肌。'
                  : subMode === 'far'
                    ? '看房间最远处或窗外物体并自然眨眼 2 次，倒计时结束会有轻音提醒。'
                    : currentBoxPhase.cue}
            </p>
          </div>

          <div className="nb-meter">
            <div
              className={`nb-meter-fill ${
                subMode === 'box' && currentBoxPhase.key === 'inhale'
                  ? 'is-cobalt'
                  : subMode === 'prep'
                    ? 'is-cobalt'
                    : 'is-volt'
              }`}
              style={{ width: `${Math.round(totalProgress * 100)}%` }}
            />
          </div>

          <div className="next-cue-strip">
            <span className="mono-label">NEXT</span>
            <span>
              {subMode === 'prep'
                ? '8 字慢速眼动 9 秒'
                : subMode === 'eye'
                  ? '抬眼远眺放空 6 秒'
                  : subMode === 'far'
                    ? '4-4-4-4 方盒呼吸 2 轮'
                    : boxStepIdx + 1 < BOX_CYCLES * 4
                      ? `${BOX_PHASES[(boxStepIdx + 1) % 4].label} 4 秒`
                      : '全部训练完成 · 生成松绑检定单'}
            </span>
          </div>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
