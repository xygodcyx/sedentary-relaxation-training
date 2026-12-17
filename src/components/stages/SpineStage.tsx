import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { STAGES } from '../../data/stages';
import type { JudgeGrade, StageResult } from '../../types/game';

interface StageProps {
  handsFree: boolean;
  onComplete: (result: StageResult) => void;
}

interface SpinePosture {
  title: string;
  detail: string;
  segments: [number, number];
}

const POSTURES: SpinePosture[] = [
  {
    title: '背后交握 · 打开胸廓',
    detail: '双手在背后十指交握向后轻拉，肩胛骨夹紧展开含胸驼背。跟随节拍深呼吸打卡 2 次。',
    segments: [0, 1],
  },
  {
    title: '坐姿左转 · 看向后方',
    detail: '骨盆坐稳椅面不动，右手轻扶左膝外侧，上半身缓慢左转拉伸胸腰椎。打卡 2 次。',
    segments: [2, 3],
  },
  {
    title: '坐姿右转 · 看向后方',
    detail: '保持脊柱拉长，左手扶右膝外侧，上半身缓慢右转，用呼气加深扭转。打卡 2 次。',
    segments: [4, 5],
  },
];

const VERTEBRAE_LABELS = ['T1 胸一', 'T2 胸二', 'T3 胸三', 'T4 胸四', 'T5 胸五', 'T6 腰一'];
const INITIAL_OFFSETS = [-24, 20, -26, 22, -18, 24];

export function SpineStage({ handsFree, onComplete }: StageProps) {
  const stage = STAGES.spine;
  const [lockedCount, setLockedCount] = useState(0);
  const [cursor, setCursor] = useState(0); // 0..100 ping-pong
  const [score, setScore] = useState(0);
  const [perfectCount, setPerfectCount] = useState(0);
  const [goodCount, setGoodCount] = useState(0);
  const [judge, setJudge] = useState<{ grade: JudgeGrade; text: string } | null>(null);
  const [cooldown, setCooldown] = useState(false);

  const startedAtRef = useRef(Date.now());
  const cursorRef = useRef(0);
  const dirRef = useRef(1);
  const handsFreeArmedRef = useRef(true);
  const completedRef = useRef(false);

  const postureIdx = Math.min(POSTURES.length - 1, Math.floor(lockedCount / 2));
  const posture = POSTURES[postureIdx];
  const stiffnessLeft = Math.max(
    0,
    Math.round(stage.initialStiffness * (1 - lockedCount / VERTEBRAE_LABELS.length)),
  );

  const triggerLock = useCallback(
    (forcePerfect = false) => {
      if (cooldown || completedRef.current) return;
      const pos = cursorRef.current;
      const inSweetSpot = forcePerfect || (pos >= 36 && pos <= 64);
      const grade: JudgeGrade = inSweetSpot ? 'PERFECT' : 'GOOD';
      const pts = inSweetSpot ? 50 : 38;

      const nextLocked = lockedCount + 1;
      const nextScore = score + pts;
      const nextPerf = perfectCount + (inSweetSpot ? 1 : 0);
      const nextGood = goodCount + (inSweetSpot ? 0 : 1);

      setCooldown(true);
      setLockedCount(nextLocked);
      setScore(nextScore);
      setPerfectCount(nextPerf);
      setGoodCount(nextGood);
      setJudge({
        grade,
        text: inSweetSpot
          ? `CLACK! ${VERTEBRAE_LABELS[lockedCount]} 校准归位 +${pts}`
          : `${VERTEBRAE_LABELS[lockedCount]} 已复位 +${pts}`,
      });
      soundEngine.playClack(lockedCount);

      if (nextLocked >= VERTEBRAE_LABELS.length) {
        completedRef.current = true;
        window.setTimeout(() => {
          soundEngine.playStageClear();
          onComplete({
            zoneId: 'spine',
            score: Math.min(stage.maxScore, nextScore),
            maxScore: stage.maxScore,
            perfectCount: nextPerf,
            goodCount: nextGood,
            totalSteps: VERTEBRAE_LABELS.length,
            durationSec: Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
            completed: true,
          });
        }, 720);
        return;
      }

      window.setTimeout(() => setCooldown(false), 620);
    },
    [cooldown, goodCount, lockedCount, onComplete, perfectCount, score, stage.maxScore],
  );

  // Smooth slow ping-pong breath cadence bar (one sweep every ~2.4s)
  useEffect(() => {
    if (completedRef.current) return;
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(60, now - lastTs);
      lastTs = now;
      if (!cooldown) {
        let next = cursorRef.current + dirRef.current * (dt / 2300) * 100;
        if (next >= 100) {
          next = 100;
          dirRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          dirRef.current = 1;
        }
        cursorRef.current = next;
        setCursor(next);

        if (next < 22 || next > 78) {
          handsFreeArmedRef.current = true;
        }
        if (handsFree && handsFreeArmedRef.current && Math.abs(next - 50) < 2.2) {
          handsFreeArmedRef.current = false;
          triggerLock(true);
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [cooldown, handsFree, triggerLock]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        soundEngine.unlock();
        triggerLock(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerLock]);

  const inZone = cursor >= 36 && cursor <= 64;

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
          <div className="mono-label">把扭曲的 6 节脊柱积木逐节校准归位</div>
        )}
      </div>

      <div className="arena-body">
        <div className="visual-bay">
          <div className="spine-stack" aria-label={`已校准 ${lockedCount} / 6 节脊柱`}>
            {VERTEBRAE_LABELS.map((label, idx) => {
              const aligned = idx < lockedCount;
              const isCurrent = idx === lockedCount;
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
                  <span>{aligned ? 'LOCKED' : isCurrent ? 'NOW' : 'SKEW'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="control-bay">
          <div className="cue-box">
            <div className="cue-step-label">
              体式 {postureIdx + 1} / {POSTURES.length} · 已校准 {lockedCount} / 6 节
            </div>
            <h3 className="cue-main">{posture.title}</h3>
            <p className="cue-detail">{posture.detail}</p>
          </div>

          {/* Timing Lock Track */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="tension-row">
              <span className="mono-label">呼吸校准条</span>
              <span className="mono-label">{inZone ? '进入中心绿区！' : '等待游标滑入绿区'}</span>
            </div>
            <div
              style={{
                height: 28,
                border: '3px solid #121212',
                background: '#FFFFFF',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '36%',
                  width: '28%',
                  top: 0,
                  bottom: 0,
                  background: '#B8F227',
                  borderLeft: '2px dashed #121212',
                  borderRight: '2px dashed #121212',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: `calc(${cursor}% - 8px)`,
                  top: 0,
                  bottom: 0,
                  width: 16,
                  background: inZone ? '#121212' : '#FF521B',
                  borderLeft: '2px solid #121212',
                  borderRight: '2px solid #121212',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            className={`nb-btn big-action-btn ${inZone ? 'nb-btn-volt' : 'nb-btn-accent'}`}
            disabled={cooldown || handsFree}
            onClick={() => {
              soundEngine.unlock();
              triggerLock(false);
            }}
          >
            {handsFree
              ? '免手自动对齐中 · 保持当前扩胸/转体'
              : inZone
                ? '立刻校准打卡！(SPACE)'
                : '呼气保持 · 校准打卡 (SPACE)'}
          </button>

          <div className="safety-line">{stage.safetyNote}</div>
        </div>
      </div>
    </div>
  );
}
