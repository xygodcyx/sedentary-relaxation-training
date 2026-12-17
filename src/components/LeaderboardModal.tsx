import { useCallback, useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { toyBridge, type RankBoard, type RankPeriod } from '../sdk/toyBridge';
import type { MyRankInfo, RankEntry, UserSaveData } from '../types/game';
import { RefreshIcon, TrophyIcon } from './Icons';

interface LeaderboardModalProps {
  open: boolean;
  saveData: UserSaveData;
  onClose: () => void;
}

const PERIOD_LABELS: { id: RankPeriod; label: string }[] = [
  { id: 'all', label: '总榜' },
  { id: 'week', label: '本周' },
  { id: 'day', label: '今日' },
];

export function LeaderboardModal({ open, saveData, onClose }: LeaderboardModalProps) {
  const [board, setBoard] = useState<RankBoard>(1);
  const [period, setPeriod] = useState<RankPeriod>('all');
  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<RankEntry[]>([]);
  const [myRank, setMyRank] = useState<MyRankInfo>({ rank: null, score: 0, inRank: false });
  const [fromCloud, setFromCloud] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBoard = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setErrorMsg(null);
      const res = await toyBridge.fetchLeaderboard(board, period, forceRefresh);
      setEntries(res.entries);
      setMyRank(res.myRank);
      setFromCloud(res.fromCloud);
      if (res.errorMessage) setErrorMsg(res.errorMessage);
      setLoading(false);
    },
    [board, period],
  );

  useEffect(() => {
    if (!open) return;
    loadBoard(false);
  }, [loadBoard, open]);

  if (!open) return null;

  const localDisplayScore = board === 1 ? saveData.totalPoints : saveData.bestSessionScore;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="B站松弛排行榜"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <TrophyIcon size={22} />
            <h2 className="panel-title">B站 Toy 松弛榜</h2>
          </div>
          <button
            type="button"
            className="nb-btn nb-btn-sm"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
          >
            关闭
          </button>
        </div>

        <div className="tab-row">
          <button
            type="button"
            className={`nb-btn nb-btn-sm ${board === 1 ? 'nb-btn-ink' : ''}`}
            onClick={() => {
              soundEngine.playClick();
              setBoard(1);
            }}
          >
            累计松绑总分
          </button>
          <button
            type="button"
            className={`nb-btn nb-btn-sm ${board === 2 ? 'nb-btn-ink' : ''}`}
            onClick={() => {
              soundEngine.playClick();
              setBoard(2);
            }}
          >
            单次精准最高分
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div className="tab-row">
            {PERIOD_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nb-btn nb-btn-sm ${period === item.id ? 'nb-btn-volt' : ''}`}
                onClick={() => {
                  soundEngine.playClick();
                  setPeriod(item.id);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="nb-btn nb-btn-sm"
            disabled={loading}
            onClick={() => {
              soundEngine.playClick();
              loadBoard(true);
            }}
          >
            <RefreshIcon size={14} />
            刷新
          </button>
        </div>

        <div className="rank-item is-me">
          <div className="rank-num">{myRank.inRank && myRank.rank ? `#${myRank.rank}` : 'ME'}</div>
          <div className="rank-user">
            <span className="rank-name">
              我的成绩（{board === 1 ? '累计松绑分' : '单轮最高分'}）
            </span>
          </div>
          <div className="rank-score">
            {fromCloud && myRank.score > 0 ? myRank.score : localDisplayScore}
          </div>
        </div>

        {errorMsg && <div className="sync-banner is-warn">{errorMsg}</div>}

        {loading ? (
          <div className="sync-banner">正在读取榜单数据...</div>
        ) : !fromCloud ? (
          <div className="sync-banner">
            当前在本地浏览器模式运行。发布并在 B站 Toy 页面打开后，将自动展示全站玩家实时排行。
          </div>
        ) : entries.length === 0 ? (
          <div className="sync-banner">该时间段暂无上榜记录，完成一轮松绑即可抢占榜首！</div>
        ) : (
          <div className="rank-list">
            {entries.map((item) => (
              <div key={`${item.rank}-${item.nickname}`} className={`rank-item ${item.isMe ? 'is-me' : ''}`}>
                <div className="rank-num">#{item.rank}</div>
                <div className="rank-user">
                  {item.avatar && (
                    <img src={item.avatar} alt="" className="user-avatar" referrerPolicy="no-referrer" />
                  )}
                  <span className="rank-name">{item.nickname}</span>
                </div>
                <div className="rank-score">{item.score}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
