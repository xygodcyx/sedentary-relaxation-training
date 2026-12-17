import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { StageResult } from '../../types/game';

interface StageProps {
  paused: boolean;
  onComplete: (result: StageResult) => void;
}

interface NeckStep {
  label: string;
  voice: string;
  durationMs: number;
  guide: string;
  rigTilt: number;
  rigNod: number;
}

const PREP_MS = 3000;

const NECK_STEPS: NeckStep[] = [
  {
    label: '向左慢倾 30°',
    voice: '头向左缓慢倾倒，双肩下沉不动',
    durationMs: 6000,
    guide: '双肩自然下垂不动，左耳缓慢靠向左肩，感受右侧颈部温和拉伸。',
    rigTilt: -26,
    rigNod: 0,
  },
  {
    label: '向右慢倾 30°',
    voice: '慢慢回正，再向右缓慢倾倒',
    durationMs: 6000,
    guide: '保持左肩沉稳，右耳缓慢靠向右肩，不要耸肩代偿。',
    rigTilt: 26,
    rigNod: 0,
  },
  {
    label: '收下巴微低 15°',
    voice: '回正，收下巴轻轻低头，放松后颈',
    durationMs: 6000,
    guide: '先水平向后微收下巴，再轻轻低头 15°，拉松后颈枕下肌。',
    rigTilt: 0,
    rigNod: 11,
  },
  {
    label: '回正中立深呼吸',
    voice: '缓慢抬头回正，深吸一口气放松',
    durationMs: 4000,
    guide: '头顶像被轻轻向上拎起，回到中立位并放松咬肌和下巴。',
    rigTilt: 0,
    rigNod: 0,
  },
];

export function NeckStage({ paused, onComplete }: StageProps) {
  const stage = STAGES.neck;
  const [prepLeftMs, setPrepLeftMs] = useState(PREP_MS);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepProgress, setStepProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [banner, setBanner] = useState('双手离开键鼠，跟着画面缓慢做即可');

  const startedAtRef = useRef(Date.now());
  const prepRef = useRef(PREP_MS);
  const lastPrepSecRef = useRef(4);
  const progressRef = useRef(0);
  const lastTickRef = useRef(-1);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isPrep = prepLeftMs > 0;
  const step = NECK_STEPS[stepIdx];
  const nextStep = NECK_STEPS[stepIdx + 1];

  useEffect(() => {
    soundEngine.speak('第一关，颈椎解锁，请双手离开键鼠，准备开始');
    return () => soundEngine.stopVoice();
  }, []);

  // Prep countdown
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
          soundEngine.speak(NECK_STEPS[0].voice);
          setBanner('开始带练 · 全程无需碰键鼠');
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPrep]);

  // Auto-guided steps loop
  useEffect(() => {
    if (isPrep || completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    progressRef.current = 0;
    lastTickRef.current = -1;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.min(1, progressRef.current + dt / step.durationMs);
        progressRef.current = next;
        setStepProgress(next);

        const beat = Math.floor(next * 4);
        if (beat > lastTickRef.current && beat < 4) {
          lastTickRef.current = beat;
          soundEngine.playTick(next);
        }

        if (next >= 1) {
          const nextScore = Math.min(stage.maxScore, (stepIdx + 1) * 75);
          setScore(nextScore);
          soundEngine.playPerfect();
          setBanner(`DONE +75 // ${step.label}已松解`);

          if (stepIdx + 1 >= NECK_STEPS.length) {
            completedRef.current = true;
            soundEngine.playStageClear();
            window.setTimeout(() => {
              onComplete({
                zoneId: 'neck',
                score: stage.maxScore,
                maxScore: stage.maxScore,
                completedSteps: NECK_STEPS.length,
                totalSteps: NECK_STEPS.length,
                durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
                completed: true,
              });
            }, 650);
            return;
          }

          const upcoming = NECK_STEPS[stepIdx + 1];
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
  }, [isPrep, onComplete, stage.maxScore, step.durationMs, step.label, stepIdx]);

  // Smooth ease-in-hold-out rig motion
  const easeFactor = isPrep
    ? 0
    : stepProgress < 0.16
      ? stepProgress / 0.16
      : stepProgress > 0.86
        ? (1 - stepProgress) / 0.14
        : 1;
  const activeTilt = step.rigTilt * easeFactor;
  const activeNod = step.rigNod * easeFactor;

  const overallRatio = isPrep ? 0 : (stepIdx + stepProgress) / NECK_STEPS.length;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - overallRatio)));
  const remainSec = isPrep
    ? String(Math.max(1, Math.ceil(prepLeftMs / 1000)))
    : Math.max(0, ((1 - stepProgress) * step.durationMs) / 1000).toFixed(1);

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
          <svg viewBox="0 0 260 220" width="260" height="220" aria-label="颈椎倾角带练示意图">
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

            {!isPrep && (
              <g transform={`rotate(${step.rigTilt} 130 132)`}>
                <rect x="124" y="26" width="12" height="16" fill="#B8F227" stroke="#121212" strokeWidth="2.5" />
              </g>
            )}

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
              HANDS FREE
            </text>

            <g transform={`rotate(${activeTilt} 130 152) translate(0 ${activeNod})`}>
              <rect
                x="116"
                y="116"
                width="28"
                height="40"
                fill={isPrep ? '#E4DEC9' : stepProgress > 0.7 ? '#B8F227' : '#FF521B'}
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
              <rect x="108" y="76" width="44" height="16" fill="#121212" />
              <rect x="116" y="81" width="8" height="6" fill="#B8F227" />
              <rect x="136" y="81" width="8" height="6" fill="#B8F227" />
              <line x1="118" y1="104" x2="142" y2="104" stroke="#121212" strokeWidth="3" />
              <line x1="130" y1="34" x2="130" y2="56" stroke="#FF521B" strokeWidth="3" />
            </g>
          </svg>
        </div>

        <div className="control-bay">
          <div className={`coach-timer-card ${isPrep ? 'is-prep' : 'is-active'}`}>
            <div className="coach-timer-top">
              <span className="eyebrow-tag">
                {isPrep ? 'PREP // 准备姿态' : `动作 ${stepIdx + 1} / ${NECK_STEPS.length}`}
              </span>
              <span className="coach-big-sec">{remainSec}s</span>
            </div>
            <h3 className="cue-main">{isPrep ? '双手离开键鼠 · 沉肩坐直' : step.label}</h3>
            <p className="cue-detail">{isPrep ? stage.prepTip : step.guide}</p>
          </div>

          <div className="nb-meter" aria-label={`本拍进度 ${Math.round((isPrep ? 1 - prepLeftMs / PREP_MS : stepProgress) * 100)}%`}>
            <div
              className={`nb-meter-fill ${isPrep ? 'is-cobalt' : 'is-volt'}`}
              style={{
                width: `${Math.round((isPrep ? 1 - prepLeftMs / PREP_MS : stepProgress) * 100)}%`,
              }}
            />
          </div>

          <div className="next-cue-strip">
            <span className="mono-label">NEXT</span>
            <span>{isPrep ? NECK_STEPS[0].label : nextStep ? nextStep.label : '本关完成 · 自动切入下一部位'}</span>
          </div>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
