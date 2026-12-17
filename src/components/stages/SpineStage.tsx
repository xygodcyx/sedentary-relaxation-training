import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { StageResult } from '../../types/game';

interface StageProps {
  paused: boolean;
  onComplete: (result: StageResult) => void;
}

interface SpinePosture {
  title: string;
  voice: string;
  detail: string;
  durationMs: number;
}

const PREP_MS = 3000;

const POSTURES: SpinePosture[] = [
  {
    title: '背后交握 · 挺胸开肩',
    voice: '双手在背后十指交握，向后轻拉，展开胸口保持呼吸',
    detail: '双手在身后交握向后轻展，肩胛骨向脊柱中间收拢，彻底拉开含胸驼背。',
    durationMs: 8000,
  },
  {
    title: '坐姿向左缓慢转体',
    voice: '松开双手，右手扶左膝，上半身缓慢向左扭转看后方',
    detail: '臀部与骨盆稳坐椅面不动，右手轻扶左膝外侧，随呼气柔和加深左转。',
    durationMs: 8000,
  },
  {
    title: '坐姿向右缓慢转体',
    voice: '慢慢回正，换左手扶右膝，上半身缓慢向右扭转看后方',
    detail: '保持脊柱向上拉长，左手轻扶右膝外侧，上半身缓慢右转，舒展腰背肌群。',
    durationMs: 8000,
  },
];

const VERTEBRAE_LABELS = ['T1 胸一', 'T2 胸二', 'T3 胸三', 'T4 胸四', 'T5 胸五', 'T6 腰一'];
const INITIAL_OFFSETS = [-24, 20, -26, 22, -18, 24];

export function SpineStage({ paused, onComplete }: StageProps) {
  const stage = STAGES.spine;
  const [prepLeftMs, setPrepLeftMs] = useState(PREP_MS);
  const [postureIdx, setPostureIdx] = useState(0);
  const [postureProgress, setPostureProgress] = useState(0);
  const [lockedCount, setLockedCount] = useState(0);
  const [score, setScore] = useState(0);
  const [banner, setBanner] = useState('上半身离开桌面，跟着呼吸节拍把 6 节脊柱拉直');

  const startedAtRef = useRef(Date.now());
  const prepRef = useRef(PREP_MS);
  const lastPrepSecRef = useRef(4);
  const progressRef = useRef(0);
  const midSnappedRef = useRef(false);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const isPrep = prepLeftMs > 0;
  const posture = POSTURES[postureIdx];
  const nextPosture = POSTURES[postureIdx + 1];

  useEffect(() => {
    soundEngine.speak('第四关，胸椎开闸，请坐稳椅面，双手离开桌面，准备开始');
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
          soundEngine.speak(POSTURES[0].voice);
          setBanner('体式 1/3 // 背后交握展开胸廓');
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
    midSnappedRef.current = false;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.min(1, progressRef.current + dt / posture.durationMs);
        progressRef.current = next;
        setPostureProgress(next);

        // Snap first vertebra of this posture halfway through (at 4s)
        if (!midSnappedRef.current && next >= 0.5) {
          midSnappedRef.current = true;
          const idx = postureIdx * 2;
          setLockedCount(idx + 1);
          setScore((idx + 1) * 50);
          soundEngine.playClack(idx);
          setBanner(`CLACK! ${VERTEBRAE_LABELS[idx]} 校准归位 +50`);
        }

        if (next >= 1) {
          const secondIdx = postureIdx * 2 + 1;
          const nextLocked = secondIdx + 1;
          setLockedCount(nextLocked);
          setScore(Math.min(stage.maxScore, nextLocked * 50));
          soundEngine.playClack(secondIdx);
          setBanner(`CLACK! ${VERTEBRAE_LABELS[secondIdx]} 校准归位 +50`);

          if (postureIdx + 1 >= POSTURES.length) {
            completedRef.current = true;
            soundEngine.playStageClear();
            window.setTimeout(() => {
              onComplete({
                zoneId: 'spine',
                score: stage.maxScore,
                maxScore: stage.maxScore,
                completedSteps: VERTEBRAE_LABELS.length,
                totalSteps: VERTEBRAE_LABELS.length,
                durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
                completed: true,
              });
            }, 650);
            return;
          }

          const upcoming = POSTURES[postureIdx + 1];
          soundEngine.speak(upcoming.voice);
          setPostureIdx((prev) => prev + 1);
          setPostureProgress(0);
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isPrep, onComplete, posture.durationMs, postureIdx, stage.maxScore]);

  const overallRatio = isPrep ? 0 : (postureIdx + postureProgress) / POSTURES.length;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - overallRatio)));
  const remainSec = isPrep
    ? String(Math.max(1, Math.ceil(prepLeftMs / 1000)))
    : Math.max(0, ((1 - postureProgress) * posture.durationMs) / 1000).toFixed(1);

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
          <div className="spine-stack" aria-label={`已校准 ${lockedCount} / 6 节脊柱`}>
            {VERTEBRAE_LABELS.map((label, idx) => {
              const aligned = idx < lockedCount;
              const isCurrent = !isPrep && idx === lockedCount;
              const tx = aligned ? 0 : INITIAL_OFFSETS[idx];
              return (
                <div
                  key={label}
                  className={`vertebra-block ${
                    aligned ? 'is-aligned' : isCurrent ? 'is-active' : 'is-misaligned'
                  }`}
                  style={{ transform: `translateX(${tx}px)` }}
                >
                  <span>{label}</span>
                  <span>{aligned ? 'LOCKED' : isCurrent ? 'ALIGNING' : 'SKEW'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="control-bay">
          <div className={`coach-timer-card ${isPrep ? 'is-prep' : 'is-active'}`}>
            <div className="coach-timer-top">
              <span className="eyebrow-tag">
                {isPrep ? 'PREP // 准备姿态' : `体式 ${postureIdx + 1} / ${POSTURES.length}`}
              </span>
              <span className="coach-big-sec">{remainSec}s</span>
            </div>
            <h3 className="cue-main">{isPrep ? '坐稳骨盆 · 解放双手' : posture.title}</h3>
            <p className="cue-detail">{isPrep ? stage.prepTip : posture.detail}</p>
          </div>

          <div className="nb-meter">
            <div
              className={`nb-meter-fill ${isPrep ? 'is-cobalt' : 'is-volt'}`}
              style={{
                width: `${Math.round((isPrep ? 1 - prepLeftMs / PREP_MS : postureProgress) * 100)}%`,
              }}
            />
          </div>

          <div className="next-cue-strip">
            <span className="mono-label">NEXT</span>
            <span>
              {isPrep ? POSTURES[0].title : nextPosture ? nextPosture.title : '本关完成 · 自动切入下一部位'}
            </span>
          </div>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
