import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { StageResult } from '../../types/game';

interface StageProps {
  paused: boolean;
  onComplete: (result: StageResult) => void;
}

interface WristStep {
  mode: 'stretch-left' | 'stretch-right' | 'spread' | 'fist' | 'shake';
  title: string;
  voice: string;
  guide: string;
  durationMs: number;
  points: number;
}

const PREP_MS = 3000;

const WRIST_STEPS: WristStep[] = [
  {
    mode: 'stretch-left',
    title: '左臂伸直 · 推掌回勾',
    voice: '伸直左手臂，掌心朝前，右手轻轻回拉左手四指',
    guide: '保持左手肘打直，用右手温和把左手四指往自己方向轻拉，感受左前臂内侧舒展。',
    durationMs: 6000,
    points: 75,
  },
  {
    mode: 'stretch-right',
    title: '右臂伸直 · 推掌回勾',
    voice: '换右手臂伸直，左手轻轻回拉右手四指',
    guide: '换右手打直掌心朝前，左手温和回勾右手手指，缓解鼠标手前臂紧绷。',
    durationMs: 6000,
    points: 75,
  },
  {
    mode: 'spread',
    title: '双手空中 · 五指全力张开',
    voice: '双手举到胸前，五指用力张开到最大',
    guide: '彻底离开键盘，双手在空中将十根手指用力撑成扇形，保持 4 秒打开掌筋。',
    durationMs: 4000,
    points: 50,
  },
  {
    mode: 'fist',
    title: '双手握拳 · 轻压蓄力',
    voice: '双手收拢用力握拳，保持 4 秒',
    guide: '大拇指包在外侧轻稳握拳，带动整个前臂肌群收紧，为彻底甩松蓄力。',
    durationMs: 4000,
    points: 50,
  },
  {
    mode: 'shake',
    title: '空中自由甩腕 · 彻底抖松',
    voice: '松开拳头，像甩水一样自由抖松双手和手腕',
    guide: '像洗完手甩水一样，放松手腕和十指在空中自然轻甩，清空键盘鼠标疲劳。',
    durationMs: 5000,
    points: 50,
  },
];

const FINGER_NAMES = ['拇', '食', '中', '无', '小'];

export function WristStage({ paused, onComplete }: StageProps) {
  const stage = STAGES.wrist;
  const [prepLeftMs, setPrepLeftMs] = useState(PREP_MS);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepProgress, setStepProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [banner, setBanner] = useState('双手彻底离开键盘鼠标，悬空跟练');

  const startedAtRef = useRef(Date.now());
  const prepRef = useRef(PREP_MS);
  const lastPrepSecRef = useRef(4);
  const progressRef = useRef(0);
  const lastBeatRef = useRef(-1);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isPrep = prepLeftMs > 0;
  const step = WRIST_STEPS[stepIdx];
  const nextStep = WRIST_STEPS[stepIdx + 1];

  useEffect(() => {
    soundEngine.speak('第三关，腕管减压，请双手离开键盘鼠标，准备开始');
    return () => soundEngine.stopVoice();
  }, []);

  useEffect(() => {
    if (!isPrep) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.max(0, prepRef.current - dt);
        prepRef.current = next;
        setPrepLeftMs(next);

        const sec = Math.ceil(next / 1000);
        if (sec < lastPrepSecRef.current && sec > 0) {
          lastPrepSecRef.current = sec;
          soundEngine.playCountdownBeep(false);
        }

        if (next <= 0) {
          soundEngine.playCountdownBeep(true);
          soundEngine.speak(WRIST_STEPS[0].voice);
          setBanner('开始腕管带练 · 全程悬空跟做');
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPrep]);

  useEffect(() => {
    if (isPrep || completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    progressRef.current = 0;
    lastBeatRef.current = -1;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.min(1, progressRef.current + dt / step.durationMs);
        progressRef.current = next;
        setStepProgress(next);

        if (step.mode === 'spread' || step.mode === 'shake') {
          const beat = Math.floor(next * 5);
          if (beat > lastBeatRef.current && beat < 5) {
            lastBeatRef.current = beat;
            soundEngine.playFingerKey(beat);
          }
        } else {
          const beat = Math.floor(next * 3);
          if (beat > lastBeatRef.current && beat < 3) {
            lastBeatRef.current = beat;
            soundEngine.playTick(next);
          }
        }

        if (next >= 1) {
          const accScore = WRIST_STEPS.slice(0, stepIdx + 1).reduce((s, item) => s + item.points, 0);
          setScore(Math.min(stage.maxScore, accScore));
          soundEngine.playPerfect();
          setBanner(`DONE +${step.points} // ${step.title}完成`);

          if (stepIdx + 1 >= WRIST_STEPS.length) {
            completedRef.current = true;
            soundEngine.playStageClear();
            window.setTimeout(() => {
              onComplete({
                zoneId: 'wrist',
                score: stage.maxScore,
                maxScore: stage.maxScore,
                completedSteps: WRIST_STEPS.length,
                totalSteps: WRIST_STEPS.length,
                durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
                completed: true,
              });
            }, 600);
            return;
          }

          const upcoming = WRIST_STEPS[stepIdx + 1];
          soundEngine.speak(upcoming.voice);
          setStepIdx((prev) => prev + 1);
          setStepProgress(0);
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPrep, onComplete, stage.maxScore, step.durationMs, step.mode, step.points, step.title, stepIdx]);

  const overallRatio = isPrep ? 0 : (stepIdx + stepProgress) / WRIST_STEPS.length;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - overallRatio)));
  const remainSec = isPrep
    ? String(Math.max(1, Math.ceil(prepLeftMs / 1000)))
    : Math.max(0, ((1 - stepProgress) * step.durationMs) / 1000).toFixed(1);

  const activeWaveIdx = Math.floor(stepProgress * 5) % 5;
  const shakeOffset = step.mode === 'shake' ? Math.sin(stepProgress * Math.PI * 12) * 8 : 0;

  return (
    <div className="arena-card">
      <div className="arena-header">
        <div className="arena-title-row">
          <span className="zone-code">{stage.code}</span>
          <h2 className="arena-title">{stage.title}</h2>
          <span className="mono-label">{stage.enTitle}</span>
        </div>
        <div className="arena-score-box">
          <div className="score-chip">僵硬 {stiffnessLeft}%</div>
          <div className="score-chip">SCORE {score}</div>
        </div>
      </div>

      <div className="judge-banner" aria-live="polite">
        <div className={`judge-stamp ${isPrep ? 'is-ok' : 'is-perfect'}`}>
          {paused ? '已暂停带练' : banner}
        </div>
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          {isPrep || step.mode === 'stretch-left' || step.mode === 'stretch-right' ? (
            <svg viewBox="0 0 260 200" width="260" height="200" aria-label="前臂推掌拉伸带练图">
              <g
                transform={
                  !isPrep && step.mode === 'stretch-right'
                    ? 'translate(260 0) scale(-1 1)'
                    : undefined
                }
              >
                <rect x="24" y="92" width="132" height="32" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
                <circle
                  cx="158"
                  cy="108"
                  r="18"
                  fill={isPrep ? '#E4DEC9' : '#B8F227'}
                  stroke="#121212"
                  strokeWidth="3"
                />
                <rect x="164" y="42" width="28" height="66" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
                <path
                  d="M 218 58 L 196 58 M 204 50 L 196 58 L 204 66"
                  fill="none"
                  stroke="#FF521B"
                  strokeWidth="4"
                />
                <line x1="44" y1="138" x2="148" y2="138" stroke="#121212" strokeWidth="2.5" strokeDasharray="6 4" />
              </g>
              <text x="130" y="178" textAnchor="middle" fontSize="12" fontWeight="900" fontFamily="monospace">
                {isPrep
                  ? 'HANDS OFF DESK'
                  : step.mode === 'stretch-left'
                    ? 'LEFT FOREARM STRETCH'
                    : 'RIGHT FOREARM STRETCH'}
              </text>
            </svg>
          ) : (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
              <div
                className="finger-visual-row"
                style={{ transform: `translateX(${shakeOffset}px)` }}
                aria-label="空中五指开合节奏示意"
              >
                {FINGER_NAMES.map((name, idx) => {
                  const isSpread = step.mode === 'spread';
                  const isFist = step.mode === 'fist';
                  const isWaveHit = (isSpread || step.mode === 'shake') && idx <= activeWaveIdx;
                  return (
                    <div
                      key={name}
                      className={`finger-bar ${isFist ? 'is-fist' : ''} ${
                        isWaveHit ? 'is-lit' : ''
                      }`}
                    >
                      <span>{name}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mono-label">
                {step.mode === 'spread'
                  ? 'SPREAD WIDE // 十指用力撑开'
                  : step.mode === 'fist'
                    ? 'CLENCH FIST // 稳稳握拳蓄力'
                    : 'SHAKE LOOSE // 空中自由甩松手腕'}
              </div>
            </div>
          )}
        </div>

        <div className="control-bay">
          <div className={`coach-timer-card ${isPrep ? 'is-prep' : 'is-active'}`}>
            <div className="coach-timer-top">
              <span className="eyebrow-tag">
                {isPrep ? 'PREP // 准备姿态' : `动作 ${stepIdx + 1} / ${WRIST_STEPS.length}`}
              </span>
              <span className="coach-big-sec">{remainSec}s</span>
            </div>
            <h3 className="cue-main">{isPrep ? '彻底放开键盘与鼠标' : step.title}</h3>
            <p className="cue-detail">{isPrep ? stage.prepTip : step.guide}</p>
          </div>

          <div className="nb-meter">
            <div
              className={`nb-meter-fill ${isPrep ? 'is-cobalt' : 'is-volt'}`}
              style={{
                width: `${Math.round((isPrep ? 1 - prepLeftMs / PREP_MS : stepProgress) * 100)}%`,
              }}
            />
          </div>

          <div className="next-cue-strip">
            <span className="mono-label">NEXT</span>
            <span>{isPrep ? WRIST_STEPS[0].title : nextStep ? nextStep.title : '本关完成 · 自动切入下一部位'}</span>
          </div>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
