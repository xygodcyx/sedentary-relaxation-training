export type ZoneId = 'neck' | 'shoulder' | 'wrist' | 'spine' | 'breath';

export type GameMode = 'full' | 'quick' | 'single';

export type JudgeGrade = 'PERFECT' | 'GOOD' | 'OK';

export interface StageConfig {
  id: ZoneId;
  code: string;
  title: string;
  enTitle: string;
  partLabel: string;
  shortDesc: string;
  postureTip: string;
  safetyNote: string;
  initialStiffness: number;
  estSeconds: number;
  maxScore: number;
}

export interface StageResult {
  zoneId: ZoneId;
  score: number;
  maxScore: number;
  perfectCount: number;
  goodCount: number;
  totalSteps: number;
  durationSec: number;
  completed: boolean;
}

export interface BadgeDef {
  id: string;
  title: string;
  desc: string;
}

export interface UserSaveData {
  totalSessions: number;
  totalPoints: number;
  bestSessionScore: number;
  totalMinutes: number;
  streakDays: number;
  lastTrainDate: string;
  zoneClearCounts: Record<ZoneId, number>;
  unlockedBadges: string[];
  soundEnabled: boolean;
  handsFree: boolean;
  lastSubmittedTotalPoints: number;
  lastSubmittedBestScore: number;
}

export interface ToyUserProfile {
  nickname: string;
  avatar?: string;
  isBilibili: boolean;
  level?: number;
}

export interface RankEntry {
  rank: number;
  nickname: string;
  avatar?: string;
  score: number;
  isMe?: boolean;
}

export interface MyRankInfo {
  rank: number | null;
  score: number;
  inRank: boolean;
}

export interface ContainerSafeArea {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface SyncStatus {
  kind: 'idle' | 'syncing' | 'synced' | 'local' | 'rate_limited' | 'error';
  message: string;
}
