import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { BodyBlueprint } from './components/BodyBlueprint';
import {
  ArrowLeftIcon,
  ClockIcon,
  PauseIcon,
  PlayIcon,
  SkipIcon,
  SoundIcon,
  TrophyIcon,
  VoiceIcon,
  ZoneIcon,
} from './components/Icons';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ResultReceipt } from './components/ResultReceipt';
import { BreathStage } from './components/stages/BreathStage';
import { NeckStage } from './components/stages/NeckStage';
import { ShoulderStage } from './components/stages/ShoulderStage';
import { SpineStage } from './components/stages/SpineStage';
import { WristStage } from './components/stages/WristStage';
import {
  DEFAULT_SAVE,
  QUICK_ORDER,
  STAGES,
  STAGE_ORDER,
  calcGrade,
  getTodayKey,
  getYesterdayKey,
} from './data/stages';
import { readLocalSave, toyBridge, writeLocalSave } from './sdk/toyBridge';
import type {
  ContainerSafeArea,
  GameMode,
  StageResult,
  SyncStatus,
  ToyUserProfile,
  UserSaveData,
  ZoneId,
} from './types/game';

type ScreenView = 'home' | 'playing' | 'result';

const REMINDER_SECONDS = 45 * 60;

function initialStiffnessMap(): Record<ZoneId, number> {
  return {
    neck: STAGES.neck.initialStiffness,
    shoulder: STAGES.shoulder.initialStiffness,
    wrist: STAGES.wrist.initialStiffness,
    spine: STAGES.spine.initialStiffness,
    breath: STAGES.breath.initialStiffness,
  };
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function App() {
  const [view, setView] = useState<ScreenView>('home');
  const [selectedZone, setSelectedZone] = useState<ZoneId>('neck');
  const [stiffness, setStiffness] = useState<Record<ZoneId, number>>(initialStiffnessMap);

  const [saveData, setSaveData] = useState<UserSaveData>(() => readLocalSave());
  const [profile, setProfile] = useState<ToyUserProfile>({
    nickname: '工位练习生',
    isBilibili: false,
  });
  const [safeArea, setSafeArea] = useState<ContainerSafeArea>({
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  });

  // Active guided session queue
  const [sessionMode, setSessionMode] = useState<GameMode>('full');
  const [queue, setQueue] = useState<ZoneId[]>(STAGE_ORDER);
  const [queueIndex, setQueueIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [sessionResults, setSessionResults] = useState<StageResult[]>([]);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    kind: 'idle',
    message: '准备同步记录...',
  });

  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [reminderLeftSec, setReminderLeftSec] = useState<number | null>(null);

  const saveRef = useRef(saveData);
  const dirtySaveRef = useRef(false);
  saveRef.current = saveData;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Boot: load Bilibili Toy profile, cloud save (once), and container safe-area
  useEffect(() => {
    let active = true;
    soundEngine.setEnabled(saveRef.current.soundEnabled);
    soundEngine.setVoiceEnabled(saveRef.current.voiceEnabled);

    toyBridge.fetchUserProfile().then((p) => {
      if (active) setProfile(p);
    });

    toyBridge.loadSave().then(({ data, warning }) => {
      if (!active) return;
      setSaveData(data);
      soundEngine.setEnabled(data.soundEnabled);
      soundEngine.setVoiceEnabled(data.voiceEnabled);
      if (warning) showToast(warning);
    });

    const unsubSafe = toyBridge.subscribeContainerSafeArea((sa) => {
      if (active) setSafeArea(sa);
    });

    const flushDirtyOnExit = () => {
      if (dirtySaveRef.current) {
        dirtySaveRef.current = false;
        toyBridge.persistSave(saveRef.current).catch(() => {});
      }
    };

    const unsubClose = toyBridge.subscribePageClose(flushDirtyOnExit);
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushDirtyOnExit();
    };
    document.addEventListener('visibilitychange', onVisChange);

    return () => {
      active = false;
      unsubSafe();
      unsubClose();
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [showToast]);

  // Optional 45-minute next break reminder countdown
  useEffect(() => {
    if (reminderLeftSec === null || reminderLeftSec <= 0) return;
    const timer = window.setTimeout(() => {
      setReminderLeftSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          soundEngine.playStageClear();
          soundEngine.speak('已经连续久坐 45 分钟，起身松一下颈肩吧');
          showToast('已连续久坐 45 分钟，立刻放手松一下颈肩！');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [reminderLeftSec, showToast]);

  const toggleSound = () => {
    const next = !saveData.soundEnabled;
    soundEngine.setEnabled(next);
    if (next) soundEngine.playClick();
    const updated = { ...saveData, soundEnabled: next };
    setSaveData(updated);
    writeLocalSave(updated);
    dirtySaveRef.current = true;
  };

  const toggleVoice = () => {
    soundEngine.unlock();
    soundEngine.playClick();
    const next = !saveData.voiceEnabled;
    soundEngine.setVoiceEnabled(next);
    const updated = { ...saveData, voiceEnabled: next };
    setSaveData(updated);
    writeLocalSave(updated);
    dirtySaveRef.current = true;
    showToast(next ? '已开启中文语音带练（可闭眼听口令）' : '已关闭语音口令（保留节拍提示音）');
  };

  const startSession = (mode: GameMode, singleZone?: ZoneId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    const nextQueue =
      mode === 'full' ? STAGE_ORDER : mode === 'quick' ? QUICK_ORDER : [singleZone ?? selectedZone];
    setSessionMode(mode);
    setQueue(nextQueue);
    setQueueIndex(0);
    setPaused(false);
    setSessionResults([]);
    setNewlyUnlockedBadges([]);
    if (reminderLeftSec === 0) setReminderLeftSec(null);
    setView('playing');
  };

  const finalizeSession = useCallback(async (allResults: StageResult[]) => {
    soundEngine.stopVoice();
    soundEngine.playFinish();
    const completedOnly = allResults.filter((r) => r.completed);
    const sessionScore = allResults.reduce((sum, r) => sum + r.score, 0);
    const maxScore = allResults.reduce((sum, r) => sum + r.maxScore, 0);
    const durationMin = Math.max(
      1,
      Math.round(allResults.reduce((sum, r) => sum + r.durationSec, 0) / 60),
    );
    const grade = calcGrade(sessionScore, maxScore);

    const prev = saveRef.current;
    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    let streakDays = prev.streakDays;
    if (prev.lastTrainDate === today) {
      streakDays = Math.max(1, prev.streakDays);
    } else if (prev.lastTrainDate === yesterday) {
      streakDays = prev.streakDays + 1;
    } else {
      streakDays = 1;
    }

    const nextCounts = { ...prev.zoneClearCounts };
    completedOnly.forEach((r) => {
      nextCounts[r.zoneId] = (nextCounts[r.zoneId] || 0) + 1;
    });

    const totalSessions = prev.totalSessions + (completedOnly.length > 0 ? 1 : 0);
    const totalPoints = prev.totalPoints + sessionScore;
    const bestSessionScore = Math.max(prev.bestSessionScore, sessionScore);
    const totalMinutes = prev.totalMinutes + durationMin;

    const badgeSet = new Set(prev.unlockedBadges);
    const freshBadges: string[] = [];
    const unlock = (id: string) => {
      if (!badgeSet.has(id)) {
        badgeSet.add(id);
        freshBadges.push(id);
      }
    };

    if (completedOnly.length > 0) unlock('first_reset');
    if (completedOnly.length >= STAGE_ORDER.length) unlock('full_clear');
    if (completedOnly.length > 0 && grade === 'S') unlock('s_rank');
    if (streakDays >= 3) unlock('streak_3');
    if (totalSessions >= 10) unlock('veteran_10');

    const draftSave: UserSaveData = {
      ...prev,
      totalSessions,
      totalPoints,
      bestSessionScore,
      totalMinutes,
      streakDays,
      lastTrainDate: today,
      zoneClearCounts: nextCounts,
      unlockedBadges: Array.from(badgeSet),
    };

    setSaveData(draftSave);
    writeLocalSave(draftSave);
    setNewlyUnlockedBadges(freshBadges);
    setView('result');
    setSyncStatus({ kind: 'syncing', message: '正在同步至 B站 Toy 云存档与排行榜...' });

    const rankRes = await toyBridge.submitScoresOnSettlement(
      draftSave.totalPoints,
      draftSave.bestSessionScore,
      draftSave.lastSubmittedTotalPoints,
      draftSave.lastSubmittedBestScore,
    );

    const finalSave: UserSaveData = {
      ...draftSave,
      lastSubmittedTotalPoints: rankRes.submittedTotal,
      lastSubmittedBestScore: rankRes.submittedBest,
    };
    setSaveData(finalSave);

    const saveRes = await toyBridge.persistSave(finalSave);
    dirtySaveRef.current = false;

    if (saveRes.rateLimited || rankRes.rateLimited) {
      setSyncStatus({
        kind: 'rate_limited',
        message: '请求较频繁，本地记录已安全保存，稍后再次结算将自动补传',
      });
    } else if (saveRes.synced) {
      setSyncStatus({
        kind: 'synced',
        message: rankRes.submittedAny
          ? 'B站 Toy 云存档与排行榜成绩已同步'
          : 'B站 Toy 云存档已同步',
      });
    } else {
      setSyncStatus({
        kind: 'local',
        message: saveRes.message,
      });
    }
  }, []);

  const handleStageComplete = useCallback(
    (result: StageResult) => {
      if (result.completed) {
        setStiffness((prev) => ({ ...prev, [result.zoneId]: 0 }));
      }
      const updatedResults = [...sessionResults, result];
      setSessionResults(updatedResults);
      setPaused(false);

      if (queueIndex + 1 < queue.length) {
        setQueueIndex((idx) => idx + 1);
      } else {
        finalizeSession(updatedResults);
      }
    },
    [finalizeSession, queue.length, queueIndex, sessionResults],
  );

  const handleSkipStage = () => {
    soundEngine.stopVoice();
    soundEngine.playClick();
    const zoneId = queue[queueIndex];
    const cfg = STAGES[zoneId];
    handleStageComplete({
      zoneId,
      score: 0,
      maxScore: cfg.maxScore,
      completedSteps: 0,
      totalSteps: 1,
      durationSec: 0,
      completed: false,
    });
  };

  const activeZone = queue[queueIndex] ?? 'neck';

  const shellStyle = useMemo(
    () => ({
      paddingTop: safeArea.top > 0 ? `${safeArea.top + 12}px` : undefined,
      paddingBottom: safeArea.bottom > 0 ? `${safeArea.bottom + 24}px` : undefined,
    }),
    [safeArea.bottom, safeArea.top],
  );

  const allCleared = STAGE_ORDER.every((z) => stiffness[z] === 0);

  return (
    <div className="app-shell" style={shellStyle}>
      {/* Global Neo-Brutalist Top HUD */}
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            PR
          </div>
          <div>
            <h1 className="brand-title">久坐松绑</h1>
            <div className="brand-sub">POSTURE RESET // 纯自动声画带练</div>
          </div>
        </div>

        <div className="topbar-controls">
          <div className="user-pill" title={profile.isBilibili ? '已接入 B站 Toy 环境' : '本地预览模式'}>
            {profile.avatar ? (
              <img
                src={profile.avatar}
                alt=""
                className="user-avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className={`user-env-dot ${profile.isBilibili ? '' : 'is-local'}`} />
            )}
            <span>{profile.nickname}</span>
          </div>

          <button
            type="button"
            className={`nb-btn nb-btn-icon ${saveData.voiceEnabled ? 'is-active' : ''}`}
            onClick={toggleVoice}
            title="开启或关闭中文语音动作口令"
          >
            <VoiceIcon enabled={saveData.voiceEnabled} size={15} />
            语音{saveData.voiceEnabled ? '' : ' 关'}
          </button>

          <button
            type="button"
            className="nb-btn nb-btn-icon"
            onClick={toggleSound}
            aria-label={saveData.soundEnabled ? '关闭节拍音' : '开启节拍音'}
          >
            <SoundIcon enabled={saveData.soundEnabled} size={16} />
          </button>

          <button
            type="button"
            className="nb-btn nb-btn-icon nb-btn-volt"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              setLeaderboardOpen(true);
            }}
          >
            <TrophyIcon size={15} />
            榜单
          </button>
        </div>
      </header>

      {/* Active 45-min sedentary reminder strip */}
      {reminderLeftSec !== null && (
        <div className={`reminder-bar ${reminderLeftSec === 0 ? 'is-due' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900 }}>
            <ClockIcon size={18} />
            {reminderLeftSec === 0
              ? '已坐满 45 分钟！立刻放开键鼠来一轮带练'
              : `下次久坐松绑倒计时：${formatCountdown(reminderLeftSec)}`}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {reminderLeftSec === 0 && (
              <button
                type="button"
                className="nb-btn nb-btn-sm nb-btn-volt"
                onClick={() => startSession('quick')}
              >
                立刻开练
              </button>
            )}
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              onClick={() => setReminderLeftSec(null)}
            >
              关闭提醒
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: HOME COCKPIT */}
      {view === 'home' && (
        <main className="cockpit-grid">
          <BodyBlueprint
            stiffness={stiffness}
            selectedZone={selectedZone}
            onSelectZone={(z) => {
              soundEngine.unlock();
              soundEngine.playClick();
              setSelectedZone(z);
            }}
            onStartZone={(z) => startSession('single', z)}
          />

          <div className="cockpit-right">
            <section className="nb-card launch-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="eyebrow-tag">HANDS-FREE GUIDED BREAK</span>
                {allCleared && (
                  <button
                    type="button"
                    className="nb-btn nb-btn-sm"
                    onClick={() => {
                      soundEngine.playClick();
                      setStiffness(initialStiffnessMap());
                    }}
                  >
                    重置僵硬值
                  </button>
                )}
              </div>

              <h2 className="launch-headline">坐麻了？点一下，放开双手直接跟练</h2>
              <p className="launch-sub">
                纯自动声画带练，全程无需按键盘或点屏幕。靠在椅背上跟着节拍与语音口令，3 分钟解除颈肩腕僵硬。
              </p>

              <div className="launch-actions">
                <button
                  type="button"
                  className="nb-btn nb-btn-accent nb-btn-lg"
                  onClick={() => startSession('full')}
                >
                  完整带练 · 5关
                </button>
                <button
                  type="button"
                  className="nb-btn nb-btn-volt nb-btn-lg"
                  onClick={() => startSession('quick')}
                >
                  急速救急 · 3关
                </button>
              </div>

              <div className="stats-strip">
                <div className="stat-box">
                  <div className="stat-val">{saveData.totalSessions}</div>
                  <div className="stat-key">累计带练次数</div>
                </div>
                <div className="stat-box">
                  <div className="stat-val">{saveData.streakDays} 天</div>
                  <div className="stat-key">连续打卡</div>
                </div>
                <div className="stat-box">
                  <div className="stat-val">{saveData.totalPoints}</div>
                  <div className="stat-key">松弛总积分</div>
                </div>
              </div>
            </section>

            {/* 5 Clickable Zone Cards */}
            <section className="zone-list" aria-label="部位单项带练列表">
              {STAGE_ORDER.map((zoneId) => {
                const cfg = STAGES[zoneId];
                const val = stiffness[zoneId];
                const isCleared = val === 0;
                const isSelected = selectedZone === zoneId;
                return (
                  <button
                    key={zoneId}
                    type="button"
                    className={`zone-row ${isSelected ? 'is-selected' : ''} ${
                      isCleared ? 'is-cleared' : ''
                    }`}
                    onMouseEnter={() => setSelectedZone(zoneId)}
                    onClick={() => {
                      setSelectedZone(zoneId);
                      startSession('single', zoneId);
                    }}
                  >
                    <div className="zone-icon-box">
                      <ZoneIcon zone={zoneId} size={20} />
                    </div>
                    <div>
                      <div className="zone-row-title">
                        <span className="zone-code">{cfg.code}</span>
                        <span>{cfg.title}</span>
                      </div>
                      <div className="zone-row-desc">{cfg.shortDesc}</div>
                    </div>
                    <span className={`zone-tag ${isCleared ? 'is-done' : 'is-stiff'}`}>
                      {isCleared ? '已松开' : `${val}%`}
                    </span>
                  </button>
                );
              })}
            </section>
          </div>
        </main>
      )}

      {/* VIEW 2: ACTIVE GUIDED STAGE ARENA */}
      {view === 'playing' && (
        <main className="stage-shell">
          <div className="stage-topbar">
            <button
              type="button"
              className="nb-btn nb-btn-sm"
              onClick={() => {
                soundEngine.stopVoice();
                soundEngine.playClick();
                setPaused(false);
                setView('home');
              }}
            >
              <ArrowLeftIcon size={15} />
              返回蓝图
            </button>

            <div className="stage-progress-track" aria-label={`关卡进度 ${queueIndex + 1} / ${queue.length}`}>
              {queue.map((z, idx) => (
                <div
                  key={z}
                  className={`stage-pip ${
                    idx < queueIndex ? 'is-done' : idx === queueIndex ? 'is-current' : ''
                  }`}
                />
              ))}
            </div>

            <div className="stage-actions">
              <button
                type="button"
                className={`nb-btn nb-btn-sm ${paused ? 'nb-btn-volt' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  if (!paused) soundEngine.stopVoice();
                  setPaused((p) => !p);
                }}
              >
                {paused ? <PlayIcon size={14} /> : <PauseIcon size={14} />}
                {paused ? '继续' : '暂停'}
              </button>
              <button type="button" className="nb-btn nb-btn-sm" onClick={handleSkipStage}>
                <SkipIcon size={14} />
                跳过
              </button>
            </div>
          </div>

          {activeZone === 'neck' && (
            <NeckStage key={`neck-${queueIndex}`} paused={paused} onComplete={handleStageComplete} />
          )}
          {activeZone === 'shoulder' && (
            <ShoulderStage
              key={`shoulder-${queueIndex}`}
              paused={paused}
              onComplete={handleStageComplete}
            />
          )}
          {activeZone === 'wrist' && (
            <WristStage key={`wrist-${queueIndex}`} paused={paused} onComplete={handleStageComplete} />
          )}
          {activeZone === 'spine' && (
            <SpineStage key={`spine-${queueIndex}`} paused={paused} onComplete={handleStageComplete} />
          )}
          {activeZone === 'breath' && (
            <BreathStage
              key={`breath-${queueIndex}`}
              paused={paused}
              onComplete={handleStageComplete}
            />
          )}
        </main>
      )}

      {/* VIEW 3: SETTLEMENT RECEIPT */}
      {view === 'result' && (
        <main>
          <ResultReceipt
            results={sessionResults}
            saveData={saveData}
            newlyUnlockedBadges={newlyUnlockedBadges}
            profile={profile}
            syncStatus={syncStatus}
            reminderActive={reminderLeftSec !== null}
            onToggleReminder={() => {
              soundEngine.playClick();
              if (reminderLeftSec !== null) {
                setReminderLeftSec(null);
                showToast('已关闭久坐提醒');
              } else {
                setReminderLeftSec(REMINDER_SECONDS);
                showToast('已开启 45 分钟后久坐提醒（保持页面打开生效）');
              }
            }}
            onShareImage={async (dataUrl) => {
              soundEngine.playClick();
              const res = await toyBridge.shareResultImage(dataUrl);
              showToast(res.message);
            }}
            onOpenLeaderboard={() => {
              soundEngine.playClick();
              setLeaderboardOpen(true);
            }}
            onBackHome={() => {
              soundEngine.playClick();
              setView('home');
            }}
            onReplay={() => startSession(sessionMode, queue[0])}
          />
        </main>
      )}

      <LeaderboardModal
        open={leaderboardOpen}
        saveData={saveData}
        onClose={() => setLeaderboardOpen(false)}
      />

      {toast && (
        <div className="nb-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export { DEFAULT_SAVE };
