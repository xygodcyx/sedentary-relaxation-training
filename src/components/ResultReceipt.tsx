import { useState } from 'react';
import { BADGES, STAGES, calcGrade } from '../data/stages';
import type { StageResult, SyncStatus, ToyUserProfile, UserSaveData } from '../types/game';
import { CheckIcon, ClockIcon, ShareIcon, TrophyIcon } from './Icons';

interface ResultReceiptProps {
  results: StageResult[];
  saveData: UserSaveData;
  newlyUnlockedBadges: string[];
  profile: ToyUserProfile;
  syncStatus: SyncStatus;
  reminderActive: boolean;
  onToggleReminder: () => void;
  onShareImage: (dataUrl: string) => Promise<void>;
  onOpenLeaderboard: () => void;
  onBackHome: () => void;
  onReplay: () => void;
}

function buildReceiptDataUrl(
  results: StageResult[],
  totalScore: number,
  grade: 'S' | 'A' | 'B',
  totalDurationSec: number,
  nickname: string,
  streakDays: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm paper background
  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle drafting grid
  ctx.strokeStyle = 'rgba(18, 18, 18, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Hard offset shadow + ticket surface
  ctx.fillStyle = '#121212';
  ctx.fillRect(52, 52, 628, 868);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(40, 40, 628, 868);
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 5;
  ctx.strokeRect(40, 40, 628, 868);

  // Header band
  ctx.fillStyle = '#121212';
  ctx.fillRect(40, 40, 628, 108);
  ctx.fillStyle = '#B8F227';
  ctx.font = 'bold 20px Menlo, monospace';
  ctx.fillText('POSTURE RESET // 久坐松绑检定单', 72, 84);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('僵硬清除报告', 72, 130);

  // Grade stamp
  ctx.save();
  ctx.translate(580, 215);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#121212';
  ctx.fillRect(-52, -52, 114, 114);
  ctx.fillStyle = grade === 'S' ? '#B8F227' : grade === 'A' ? '#2457FF' : '#FF521B';
  ctx.fillRect(-58, -58, 114, 114);
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 5;
  ctx.strokeRect(-58, -58, 114, 114);
  ctx.fillStyle = grade === 'S' ? '#121212' : '#FFFFFF';
  ctx.font = '900 72px Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(grade, -1, 2);
  ctx.restore();

  // Player meta
  ctx.textAlign = 'left';
  ctx.fillStyle = '#121212';
  ctx.font = 'bold 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(`受训者：${nickname}`, 72, 200);
  ctx.fillStyle = '#4C4942';
  ctx.font = 'bold 18px Menlo, monospace';
  ctx.fillText(`耗时 ${totalDurationSec}s  |  连续打卡 ${streakDays} 天`, 72, 236);

  // Dashed divider
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(72, 276);
  ctx.lineTo(636, 276);
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Stage rows
  let y = 304;
  results.forEach((item) => {
    const cfg = STAGES[item.zoneId];
    ctx.fillStyle = '#F3EFE6';
    ctx.fillRect(72, y, 564, 62);
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, y, 564, 62);

    ctx.fillStyle = '#121212';
    ctx.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`${cfg.code} ${cfg.title}`, 92, y + 39);

    ctx.fillStyle = '#B8F227';
    ctx.fillRect(360, y + 14, 120, 34);
    ctx.strokeRect(360, y + 14, 120, 34);
    ctx.fillStyle = '#121212';
    ctx.font = 'bold 16px Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('已松开 0%', 420, y + 37);

    ctx.textAlign = 'right';
    ctx.font = '900 24px Menlo, monospace';
    ctx.fillText(`+${item.score}`, 616, y + 40);
    ctx.textAlign = 'left';
    y += 76;
  });

  // Total score bar
  const totalY = Math.max(y + 18, 720);
  ctx.fillStyle = '#FF521B';
  ctx.fillRect(72, totalY, 564, 96);
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, totalY, 564, 96);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('本轮松弛指数总分', 96, totalY + 42);
  ctx.font = 'bold 15px Menlo, monospace';
  ctx.fillText('BILIBILI TOY // SEDENTARY RELAX', 96, totalY + 72);

  ctx.textAlign = 'right';
  ctx.font = '900 54px Menlo, monospace';
  ctx.fillText(String(totalScore), 614, totalY + 67);

  return canvas.toDataURL('image/png');
}

export function ResultReceipt({
  results,
  saveData,
  newlyUnlockedBadges,
  profile,
  syncStatus,
  reminderActive,
  onToggleReminder,
  onShareImage,
  onOpenLeaderboard,
  onBackHome,
  onReplay,
}: ResultReceiptProps) {
  const [sharing, setSharing] = useState(false);

  const totalScore = results.reduce((sum, r) => sum + r.score, 0);
  const maxScore = results.reduce((sum, r) => sum + r.maxScore, 0);
  const totalDurationSec = results.reduce((sum, r) => sum + r.durationSec, 0);
  const grade = calcGrade(totalScore, maxScore);

  const handleShare = async () => {
    setSharing(true);
    try {
      const dataUrl = buildReceiptDataUrl(
        results,
        totalScore,
        grade,
        totalDurationSec,
        profile.nickname,
        saveData.streakDays,
      );
      if (dataUrl) {
        await onShareImage(dataUrl);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="receipt-layout">
      <section className="receipt-ticket" aria-label="本次放松训练检定报告">
        <div className="receipt-header">
          <div>
            <div className="eyebrow-tag">REPORT // CLEARED</div>
            <h2 className="panel-title" style={{ fontSize: 26 }}>
              工位松绑检定单
            </h2>
            <div className="mono-label" style={{ marginTop: 6, color: 'var(--ink-soft)' }}>
              受训者：{profile.nickname} · 用时 {totalDurationSec}s
            </div>
          </div>
          <div className={`grade-stamp grade-${grade}`} aria-label={`综合评级 ${grade}`}>
            {grade}
          </div>
        </div>

        <div className="receipt-rows">
          {results.map((item) => {
            const cfg = STAGES[item.zoneId];
            return (
              <div key={item.zoneId} className="receipt-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="zone-code">{cfg.code}</span>
                  <span>{cfg.title}</span>
                  <span className={`zone-tag ${item.completed ? 'is-done' : 'is-stiff'}`}>
                    {item.completed ? '僵硬清零' : '已跳过'}
                  </span>
                </div>
                <span className="mono-label">
                  {item.score} / {item.maxScore}
                </span>
              </div>
            );
          })}
        </div>

        <div className="receipt-total">
          <div>
            <div style={{ fontSize: 16 }}>本轮松弛得分</div>
            <div className="mono-label" style={{ color: 'var(--ink-soft)' }}>
              累计总积分：{saveData.totalPoints} · 连续 {saveData.streakDays} 天
            </div>
          </div>
          <div className="receipt-total-num">{totalScore}</div>
        </div>
      </section>

      <aside className="cockpit-right">
        <div className="nb-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="eyebrow-tag">TOY SYNC & ACTIONS</div>

          <div
            className={`sync-banner ${
              syncStatus.kind === 'synced'
                ? 'is-synced'
                : syncStatus.kind === 'rate_limited' || syncStatus.kind === 'error'
                  ? 'is-warn'
                  : ''
            }`}
          >
            {syncStatus.message}
          </div>

          <button
            type="button"
            className="nb-btn nb-btn-accent nb-btn-lg"
            disabled={sharing}
            onClick={handleShare}
          >
            <ShareIcon />
            {sharing ? '生成检定卡中...' : '导出 / 分享松绑检定卡'}
          </button>

          <button type="button" className="nb-btn nb-btn-volt" onClick={onOpenLeaderboard}>
            <TrophyIcon />
            查看 B站 松弛榜单
          </button>

          <button
            type="button"
            className={`nb-btn ${reminderActive ? 'nb-btn-ink' : ''}`}
            onClick={onToggleReminder}
          >
            <ClockIcon />
            {reminderActive ? '已开启 45 分钟久坐提醒（点击关闭）' : '开启 45 分钟后久坐提醒'}
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button type="button" className="nb-btn" onClick={onReplay}>
              再来一轮
            </button>
            <button type="button" className="nb-btn nb-btn-ink" onClick={onBackHome}>
              返回蓝图
            </button>
          </div>
        </div>

        <div className="nb-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="mono-label">成就印章 ({saveData.unlockedBadges.length} / {BADGES.length})</div>
          <div className="badge-shelf">
            {BADGES.map((badge) => {
              const unlocked = saveData.unlockedBadges.includes(badge.id);
              const isNew = newlyUnlockedBadges.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`badge-chip ${unlocked ? 'is-unlocked' : ''}`}
                  title={badge.desc}
                >
                  {unlocked && <CheckIcon size={12} />} {badge.title}
                  {isNew ? ' [NEW]' : ''}
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
