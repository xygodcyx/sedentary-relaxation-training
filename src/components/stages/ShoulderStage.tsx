import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { JudgeGrade, StageResult } from '../../types/game';

interface StageProps {
  handsFree: boolean;
  onComplete: (result: StageResult) => void;
}

const TOTAL_ROUNDS = 4;
const TARGET_MIN = 72;
const TARGET_MAX = 92;

export function ShoulderStage({ handsFree, onComplete }: StageProps) {
  const stage = STAGES.shoulder;
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'charging' | 'relaxing'>('ready');
  const [pressure, setPressure] = useState(0);
  const [score, setScore] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [goodCount, setGoodCount] = useState(0);
  const [judge, setJudge] = useState<{ grade: JudgeGrade; text: string } | null>(null);
  const [hint, setHint] = useState('用力耸肩贴近耳朵并按住蓄压，进绿区瞬间松手坠肩！');
  const [ventBurst, setVentBurst] = useState(false);

  const startedAtRef = useRef(Date.now());
  const pressureRef = useRef(0);
  const tickStageRef = useRef(0);
  const completedRef = useRef(false);

  const stiffnessLeft = Math.max(
    0,
    Math.round(stage.initialStiffness * (1 - round / TOTAL_ROUNDS)),
  );

  const triggerRelease = useCallback(
    (releasedAt: number) => {
      if (releasedAt < 52) {
        pressureRef.current = 0;
        setPressure(0);
        setPhase('ready');
        setHint('耸得还不够高！按久一点等压力条撞进绿区再瞬间松肩。');
        soundEngine.playClick();
        return;
      }

      const inTarget = releasedAt >= TARGET_MIN && releasedAt <= TARGET_MAX;
      const grade: JudgeGrade = inTarget ? 'PERFECT' : 'GOOD';
      const pts = inTarget ? 75 : 55;
      const nextScore = score + pts;
      const nextPerf = perfectCount + (inTarget ? 1 : 0);
      const nextGood = goodCount + (inTarget ? 0 : 1);

      setPhase('relaxing');
      setVentBurst(true);
      pressureRef.current = 0;
      setPressure(0);
      setScore(nextScore);
      setPerfectCount(nextPerf);
      setGoodCount(nextGood);
      setJudge({
        grade,
        text: inTarget
          ? `PERFECT DROP +${pts} // 叹气坠肩！`
          : `GOOD DROP +${pts} // 压力已释放`,
      });
      setHint('长叹一口气，感受双肩像铁块一样自然垂落 2 秒……');
      soundEngine.playVent();
      if (inTarget) {
        window.setTimeout(() => soundEngine.playPerfect(), 120);
      }

      window.setTimeout(() => setVentBurst(false), 550);

      window.setTimeout(() => {
        if (round + 1 >= TOTAL_ROUNDS) {
          if (!completedRef.current) {
            completedRef.current = true;
            soundEngine.playStageClear();
            onComplete({
              zoneId: 'shoulder',
              score: Math.min(stage.maxScore, nextScore),
              maxScore: stage.maxScore,
              perfectCount: nextPerf,
              goodCount: nextGood,
              totalSteps: TOTAL_ROUNDS,
              durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
              completed: true,
            });
          }
          return;
        }
        setRound((r) => r + 1);
        setPhase('ready');
        setHint('准备好下一组：吸气耸肩蓄压，进绿区松手泄压！');
      }, 2100);
    },
    [goodCount, onComplete, perfectCount, round, score, stage.maxScore],
  );

  // Charging RAF loop
  useEffect(() => {
    if (phase !== 'charging') return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;
      // Takes ~2.6s to climb from 0 to 100
      const next = Math.min(100, pressureRef.current + (dt / 2600) * 100);
      pressureRef.current = next;
      setPressure(next);

      const bucket = Math.floor(next / 20);
      if (bucket > tickStageRef.current) {
        tickStageRef.current = bucket;
        soundEngine.playTick(next / 100);
      }

      if (handsFree && next >= 82) {
        triggerRelease(82);
        return;
      }

      if (next >= 100) {
        triggerRelease(100);
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [handsFree, phase, triggerRelease]);

  // Hands-free auto-start each round
  useEffect(() => {
    if (!handsFree || phase !== 'ready') return;
    const timer = window.setTimeout(() => {
      tickStageRef.current = 0;
      setPhase('charging');
      setHint('吸气用力耸肩贴近耳朵！等待绿区泄压……');
    }, 650);
    return () => window.clearTimeout(timer);
  }, [handsFree, phase, round]);

  const startCharge = useCallback(() => {
    soundEngine.unlock();
    if (phase !== 'ready' || handsFree) return;
    tickStageRef.current = 0;
    pressureRef.current = 0;
    setPressure(0);
    setPhase('charging');
    setHint('用力耸肩往上提！压力条进入绿区立刻松手！');
  }, [handsFree, phase]);

  const endCharge = useCallback(() => {
    if (phase !== 'charging' || handsFree) return;
    triggerRelease(pressureRef.current);
  }, [handsFree, phase, triggerRelease]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        startCharge();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        endCharge();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [endCharge, startCharge]);

  const shrugLift = phase === 'charging' ? (pressure / 100) * 26 : phase === 'relaxing' ? -10 : 0;
  const inGreen = pressure >= TARGET_MIN && pressure <= TARGET_MAX;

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
          <div className="mono-label">PMR 渐进式肌肉放松 · 蓄紧再放才是真松弛</div>
        )}
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          <div className="hydraulic-wrap">
            <svg viewBox="0 0 180 220" width="180" height="220" aria-label="双肩耸起与下坠示意图">
              {/* Head */}
              <rect x="64" y="24" width="52" height="52" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
              <rect x="74" y="42" width="32" height="12" fill="#121212" />
              <rect x="80" y="46" width="6" height="4" fill="#FFFFFF" />
              <rect x="94" y="46" width="6" height="4" fill="#FFFFFF" />

              {/* Neck */}
              <rect x="78" y="76" width="24" height="28" fill="#E4DEC9" stroke="#121212" strokeWidth="3" />

              {/* Movable Shoulder Bar */}
              <g transform={`translate(0 ${-shrugLift})`}>
                <path
                  d="M 18 134 L 58 104 L 122 104 L 162 134 L 146 154 L 34 154 Z"
                  fill={inGreen ? '#B8F227' : phase === 'charging' ? '#FF521B' : '#FFFFFF'}
                  stroke="#121212"
                  strokeWidth="3.5"
                />
                {/* Directional Arrows */}
                {phase === 'charging' && (
                  <>
                    <path d="M 38 96 V 74 M 30 82 L 38 74 L 46 82" fill="none" stroke="#FF521B" strokeWidth="3.5" />
                    <path d="M 142 96 V 74 M 134 82 L 142 74 L 150 82" fill="none" stroke="#FF521B" strokeWidth="3.5" />
                  </>
                )}
                {phase === 'relaxing' && (
                  <>
                    <path d="M 38 80 V 104 M 30 96 L 38 104 L 46 96" fill="none" stroke="#121212" strokeWidth="3.5" />
                    <path d="M 142 80 V 104 M 134 96 L 142 104 L 150 96" fill="none" stroke="#121212" strokeWidth="3.5" />
                  </>
                )}
              </g>

              {/* Vent steam lines */}
              {ventBurst && (
                <g stroke="#121212" strokeWidth="3">
                  <line x1="12" y1="114" x2="36" y2="122" />
                  <line x1="168" y1="114" x2="144" y2="122" />
                  <line x1="16" y1="142" x2="40" y2="136" />
                  <line x1="164" y1="142" x2="140" y2="136" />
                </g>
              )}

              {/* Torso base */}
              <rect x="52" y="152" width="76" height="54" fill="#FFFFFF" stroke="#121212" strokeWidth="3.5" />
              <text x="90" y="184" textAnchor="middle" fontSize="11" fontWeight="900" fontFamily="monospace">
                {phase === 'charging' ? 'TENSE' : phase === 'relaxing' ? 'DROPPED' : 'READY'}
              </text>
            </svg>

            {/* Vertical Hydraulic Pressure Gauge */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div className="gauge-column" aria-label={`耸肩蓄压 ${Math.round(pressure)}%`}>
                <div className="gauge-zone-over" />
                <div className="gauge-zone-target" />
                <div
                  className={`gauge-fill ${inGreen ? 'in-zone' : ''}`}
                  style={{ height: `${pressure}%` }}
                />
              </div>
              <span className="mono-label">{Math.round(pressure)}%</span>
            </div>
          </div>
        </div>

        <div className="control-bay">
          <div className="cue-box">
            <div className="cue-step-label">
              第 {round + 1} / {TOTAL_ROUNDS} 组 · 绿区区间 {TARGET_MIN}%-{TARGET_MAX}%
            </div>
            <h3 className="cue-main">
              {phase === 'charging'
                ? inGreen
                  ? '就是现在！松手坠肩！'
                  : '吸气用力耸肩！'
                : phase === 'relaxing'
                  ? '呼气彻底沉肩'
                  : '准备耸肩蓄压'}
            </h3>
            <p className="cue-detail">{hint}</p>
          </div>

          <button
            type="button"
            className={`nb-btn big-action-btn ${
              phase === 'charging'
                ? inGreen
                  ? 'nb-btn-volt is-pressed'
                  : 'nb-btn-ink is-pressed'
                : phase === 'relaxing'
                  ? 'nb-btn-volt'
                  : 'nb-btn-accent'
            }`}
            disabled={phase === 'relaxing' || handsFree}
            onPointerDown={startCharge}
            onPointerUp={endCharge}
            onPointerLeave={endCharge}
            onPointerCancel={endCharge}
          >
            {handsFree
              ? phase === 'charging'
                ? '免手蓄压中 · 准备松肩'
                : '免手放松体验中...'
              : phase === 'charging'
                ? inGreen
                  ? '立刻松手泄压！'
                  : `按住耸肩蓄力 ${Math.round(pressure)}%`
                : phase === 'relaxing'
                  ? '双肩已卸货 · 体会下沉'
                  : '按住耸肩蓄压 (SPACE)'}
          </button>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
