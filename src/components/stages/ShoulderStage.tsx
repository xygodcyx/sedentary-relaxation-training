import { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { StageResult } from '../../types/game';

interface StageProps {
  paused: boolean;
  onComplete: (result: StageResult) => void;
}

const PREP_MS = 3000;
const CHARGE_MS = 3000;
const DROP_MS = 4000;
const TOTAL_ROUNDS = 4;

export function ShoulderStage({ paused, onComplete }: StageProps) {
  const stage = STAGES.shoulder;
  const [phase, setPhase] = useState<'prep' | 'shrug' | 'drop'>('prep');
  const [round, setRound] = useState(0);
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [ventBurst, setVentBurst] = useState(false);
  const [banner, setBanner] = useState('双手自然垂放身侧，跟着节拍耸肩再坠肩');

  const startedAtRef = useRef(Date.now());
  const progressRef = useRef(0);
  const lastPrepSecRef = useRef(4);
  const lastTickRef = useRef(-1);
  const completedRef = useRef(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    soundEngine.speak('第二关，斜方卸货，请双手自然下垂，准备开始');
    return () => soundEngine.stopVoice();
  }, []);

  useEffect(() => {
    if (completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();
    progressRef.current = 0;
    lastTickRef.current = -1;
    lastPrepSecRef.current = 4;

    const duration = phase === 'prep' ? PREP_MS : phase === 'shrug' ? CHARGE_MS : DROP_MS;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      if (!pausedRef.current) {
        const next = Math.min(1, progressRef.current + dt / duration);
        progressRef.current = next;
        setPhaseProgress(next);

        if (phase === 'prep') {
          const sec = Math.ceil(((1 - next) * PREP_MS) / 1000);
          if (sec < lastPrepSecRef.current && sec > 0) {
            lastPrepSecRef.current = sec;
            soundEngine.playCountdownBeep(false);
          }
        } else if (phase === 'shrug') {
          const tick = Math.floor(next * 3);
          if (tick > lastTickRef.current && tick < 3) {
            lastTickRef.current = tick;
            soundEngine.playTick(next);
          }
        }

        if (next >= 1) {
          if (phase === 'prep') {
            soundEngine.playCountdownBeep(true);
            soundEngine.speak('用力耸肩贴近耳朵，吸气蓄力');
            setBanner('第 1 组 // 吸气用力耸肩！');
            setPhase('shrug');
            setPhaseProgress(0);
            return;
          }

          if (phase === 'shrug') {
            soundEngine.playVent();
            window.setTimeout(() => soundEngine.playPerfect(), 120);
            soundEngine.speak('呼气，瞬间松肩坠落');
            setVentBurst(true);
            window.setTimeout(() => setVentBurst(false), 650);
            const nextScore = Math.min(stage.maxScore, (round + 1) * 75);
            setScore(nextScore);
            setBanner(`DROP! +75 // 彻底叹气坠肩 (${round + 1}/${TOTAL_ROUNDS})`);
            setPhase('drop');
            setPhaseProgress(0);
            return;
          }

          // Finished drop phase
          if (round + 1 >= TOTAL_ROUNDS) {
            completedRef.current = true;
            soundEngine.playStageClear();
            window.setTimeout(() => {
              onComplete({
                zoneId: 'shoulder',
                score: stage.maxScore,
                maxScore: stage.maxScore,
                completedSteps: TOTAL_ROUNDS,
                totalSteps: TOTAL_ROUNDS,
                durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
                completed: true,
              });
            }, 550);
            return;
          }

          const nextRound = round + 1;
          soundEngine.speak('再次吸气，用力耸肩');
          setRound(nextRound);
          setBanner(`第 ${nextRound + 1} 组 // 吸气用力耸肩！`);
          setPhase('shrug');
          setPhaseProgress(0);
          return;
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [onComplete, phase, round, stage.maxScore]);

  const pressure = phase === 'shrug' ? Math.round(phaseProgress * 92) : 0;
  const shrugLift = phase === 'shrug' ? phaseProgress * 26 : phase === 'drop' ? -10 : 0;
  const overallProgress =
    phase === 'prep'
      ? 0
      : (round + (phase === 'shrug' ? phaseProgress * 0.45 : 0.45 + phaseProgress * 0.55)) /
        TOTAL_ROUNDS;
  const stiffnessLeft = Math.max(0, Math.round(stage.initialStiffness * (1 - overallProgress)));

  const durationSec = phase === 'prep' ? 3 : phase === 'shrug' ? 3 : 4;
  const remainSec =
    phase === 'prep'
      ? String(Math.max(1, Math.ceil((1 - phaseProgress) * 3)))
      : Math.max(0, (1 - phaseProgress) * durationSec).toFixed(1);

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
        <div className={`judge-stamp ${phase === 'drop' ? 'is-perfect' : phase === 'shrug' ? 'is-good' : 'is-ok'}`}>
          {paused ? '已暂停带练' : banner}
        </div>
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          <div className="hydraulic-wrap">
            <svg viewBox="0 0 180 220" width="180" height="220" aria-label="双肩耸起与自然下坠示意图">
              <rect x="64" y="24" width="52" height="52" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
              <rect x="74" y="42" width="32" height="12" fill="#121212" />
              <rect x="80" y="46" width="6" height="4" fill="#FFFFFF" />
              <rect x="94" y="46" width="6" height="4" fill="#FFFFFF" />
              <rect x="78" y="76" width="24" height="28" fill="#E4DEC9" stroke="#121212" strokeWidth="3" />

              <g transform={`translate(0 ${-shrugLift})`}>
                <path
                  d="M 18 134 L 58 104 L 122 104 L 162 134 L 146 154 L 34 154 Z"
                  fill={phase === 'drop' ? '#B8F227' : phase === 'shrug' ? '#FF521B' : '#FFFFFF'}
                  stroke="#121212"
                  strokeWidth="3.5"
                />
                {phase === 'shrug' && (
                  <>
                    <path d="M 38 96 V 74 M 30 82 L 38 74 L 46 82" fill="none" stroke="#FF521B" strokeWidth="3.5" />
                    <path d="M 142 96 V 74 M 134 82 L 142 74 L 150 82" fill="none" stroke="#FF521B" strokeWidth="3.5" />
                  </>
                )}
                {phase === 'drop' && (
                  <>
                    <path d="M 38 80 V 104 M 30 96 L 38 104 L 46 96" fill="none" stroke="#121212" strokeWidth="3.5" />
                    <path d="M 142 80 V 104 M 134 96 L 142 104 L 150 96" fill="none" stroke="#121212" strokeWidth="3.5" />
                  </>
                )}
              </g>

              {ventBurst && (
                <g stroke="#121212" strokeWidth="3">
                  <line x1="12" y1="114" x2="36" y2="122" />
                  <line x1="168" y1="114" x2="144" y2="122" />
                  <line x1="16" y1="142" x2="40" y2="136" />
                  <line x1="164" y1="142" x2="140" y2="136" />
                </g>
              )}

              <rect x="52" y="152" width="76" height="54" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
              <text x="90" y="184" textAnchor="middle" fontSize="11" fontWeight="900" fontFamily="monospace">
                {phase === 'shrug' ? 'SHRUG UP' : phase === 'drop' ? 'DROP LOW' : 'READY'}
              </text>
            </svg>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div className="gauge-column" aria-label={`肩部蓄压 ${pressure}%`}>
                <div className="gauge-zone-over" />
                <div className="gauge-zone-target" />
                <div
                  className={`gauge-fill ${pressure >= 72 ? 'in-zone' : ''}`}
                  style={{ height: `${pressure}%` }}
                />
              </div>
              <span className="mono-label">{pressure}%</span>
            </div>
          </div>
        </div>

        <div className="control-bay">
          <div className={`coach-timer-card ${phase === 'prep' ? 'is-prep' : phase === 'shrug' ? 'is-warn' : 'is-active'}`}>
            <div className="coach-timer-top">
              <span className="eyebrow-tag">
                {phase === 'prep'
                  ? 'PREP // 准备姿态'
                  : `第 ${round + 1} / ${TOTAL_ROUNDS} 组 · ${phase === 'shrug' ? '吸气蓄紧' : '呼气泄压'}`}
              </span>
              <span className="coach-big-sec">{remainSec}s</span>
            </div>
            <h3 className="cue-main">
              {phase === 'prep'
                ? '双手离桌自然垂放'
                : phase === 'shrug'
                  ? '用力耸肩贴近耳朵！'
                  : '长叹一口气 · 彻底坠肩'}
            </h3>
            <p className="cue-detail">
              {phase === 'prep'
                ? stage.prepTip
                : phase === 'shrug'
                  ? '越用力收紧斜方肌，下一秒松开时肌肉放松得越彻底。'
                  : '感受双肩像脱掉重物一样自然下沉，完全不要用力撑着。'}
            </p>
          </div>

          <div className="nb-meter">
            <div
              className={`nb-meter-fill ${phase === 'drop' ? 'is-volt' : phase === 'prep' ? 'is-cobalt' : ''}`}
              style={{ width: `${Math.round(phaseProgress * 100)}%` }}
            />
          </div>

          <div className="next-cue-strip">
            <span className="mono-label">NEXT</span>
            <span>
              {phase === 'prep'
                ? '用力耸肩 3 秒'
                : phase === 'shrug'
                  ? '听见泄压声瞬间沉肩 4 秒'
                  : round + 1 < TOTAL_ROUNDS
                    ? `第 ${round + 2} 组耸肩蓄力`
                    : '本关完成 · 自动切入下一部位'}
            </span>
          </div>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
