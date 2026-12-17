import { DEFAULT_SAVE } from '../data/stages';
import type {
  ContainerSafeArea,
  MyRankInfo,
  RankEntry,
  ToyUserProfile,
  UserSaveData,
} from '../types/game';

const LOCAL_STORAGE_KEY = 'posture_reset_save_v1';
const CLOUD_SAVE_KEY = 'relax_profile_v1';
const SDK_CALL_TIMEOUT_MS = 4500;

export type RankPeriod = 'all' | 'week' | 'day';
export type RankBoard = 1 | 2;

interface ToyErrorShape {
  type?: string;
  code?: number;
  message?: string;
}

interface BilibiliToySDK {
  isSupport?: (ability: string) => Promise<boolean>;
  getUserProfile?: () => Promise<{
    nickname?: string;
    uname?: string;
    avatar?: string;
    face?: string;
    level?: number;
  }>;
  getCloudStorage?: (keys: string[]) => Promise<Record<string, string>>;
  setCloudStorage?: (items: Record<string, string>) => Promise<void>;
  submitScore?: (params: { board?: number; score: number }) => Promise<unknown>;
  getRankList?: (params?: {
    board?: number;
    period?: RankPeriod;
    limit?: number;
  }) => Promise<unknown>;
  getMyRank?: (params?: { board?: number; period?: RankPeriod }) => Promise<unknown>;
  sharePicture?: (params: { base64Data?: string; url?: string }) => Promise<unknown>;
  saveImageToAlbum?: (params: { base64Data?: string; url?: string }) => Promise<unknown>;
  getContainerState?: () => Promise<{ safeArea?: Partial<ContainerSafeArea> }>;
  onContainerChange?: (
    cb: (state: { safeArea?: Partial<ContainerSafeArea> }) => void,
  ) => () => void;
  onPageClose?: (cb: () => void) => () => void;
}

declare global {
  interface Window {
    toy?: BilibiliToySDK;
  }
}

export class ToyRateLimitError extends Error {
  public readonly code = 307044;
  constructor(message = '请求过于频繁，本地进度已安全保存，请稍后再试') {
    super(message);
    this.name = 'ToyRateLimitError';
  }
}

function getToyInstance(): BilibiliToySDK | null {
  if (typeof window === 'undefined') return null;
  return window.toy ?? null;
}

export function isToyRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  if (!window.toy) return false;
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();
  const isBiliApp = /BiliApp/i.test(navigator.userAgent);
  const isBiliHost = /(^|\.)bilibili\.com$/i.test(window.location.hostname);
  return inIframe || isBiliApp || isBiliHost;
}

function isRateLimitError(err: unknown): boolean {
  const e = err as ToyErrorShape | null;
  return Boolean(e && e.type === 'http_error' && e.code === 307044);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs = SDK_CALL_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Toy SDK request timeout'));
    }, timeoutMs);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function withRateLimitBackoff<T>(task: () => Promise<T>, attempt = 0): Promise<T> {
  try {
    return await withTimeout(task());
  } catch (error) {
    if (isRateLimitError(error)) {
      if (attempt < 2) {
        const delayMs = 900 * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
        await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        return withRateLimitBackoff(task, attempt + 1);
      }
      throw new ToyRateLimitError();
    }
    throw error;
  }
}

function sanitizeSave(raw: unknown): UserSaveData {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAVE };
  const obj = raw as Partial<UserSaveData>;
  return {
    totalSessions: Number.isFinite(obj.totalSessions) ? Math.max(0, Number(obj.totalSessions)) : 0,
    totalPoints: Number.isFinite(obj.totalPoints) ? Math.max(0, Number(obj.totalPoints)) : 0,
    bestSessionScore: Number.isFinite(obj.bestSessionScore)
      ? Math.max(0, Number(obj.bestSessionScore))
      : 0,
    totalMinutes: Number.isFinite(obj.totalMinutes) ? Math.max(0, Number(obj.totalMinutes)) : 0,
    streakDays: Number.isFinite(obj.streakDays) ? Math.max(0, Number(obj.streakDays)) : 0,
    lastTrainDate: typeof obj.lastTrainDate === 'string' ? obj.lastTrainDate : '',
    zoneClearCounts: {
      neck: Number(obj.zoneClearCounts?.neck) || 0,
      shoulder: Number(obj.zoneClearCounts?.shoulder) || 0,
      wrist: Number(obj.zoneClearCounts?.wrist) || 0,
      spine: Number(obj.zoneClearCounts?.spine) || 0,
      breath: Number(obj.zoneClearCounts?.breath) || 0,
    },
    unlockedBadges: Array.isArray(obj.unlockedBadges)
      ? obj.unlockedBadges.filter((x): x is string => typeof x === 'string')
      : [],
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    voiceEnabled: typeof obj.voiceEnabled === 'boolean' ? obj.voiceEnabled : true,
    lastSubmittedTotalPoints: Number.isFinite(obj.lastSubmittedTotalPoints)
      ? Math.max(0, Number(obj.lastSubmittedTotalPoints))
      : 0,
    lastSubmittedBestScore: Number.isFinite(obj.lastSubmittedBestScore)
      ? Math.max(0, Number(obj.lastSubmittedBestScore))
      : 0,
  };
}

function mergeSaves(localSave: UserSaveData, cloudSave: UserSaveData): UserSaveData {
  const badgeSet = new Set([...localSave.unlockedBadges, ...cloudSave.unlockedBadges]);
  const latestDate =
    localSave.lastTrainDate >= cloudSave.lastTrainDate
      ? localSave.lastTrainDate
      : cloudSave.lastTrainDate;
  return {
    totalSessions: Math.max(localSave.totalSessions, cloudSave.totalSessions),
    totalPoints: Math.max(localSave.totalPoints, cloudSave.totalPoints),
    bestSessionScore: Math.max(localSave.bestSessionScore, cloudSave.bestSessionScore),
    totalMinutes: Math.max(localSave.totalMinutes, cloudSave.totalMinutes),
    streakDays: Math.max(localSave.streakDays, cloudSave.streakDays),
    lastTrainDate: latestDate,
    zoneClearCounts: {
      neck: Math.max(localSave.zoneClearCounts.neck, cloudSave.zoneClearCounts.neck),
      shoulder: Math.max(localSave.zoneClearCounts.shoulder, cloudSave.zoneClearCounts.shoulder),
      wrist: Math.max(localSave.zoneClearCounts.wrist, cloudSave.zoneClearCounts.wrist),
      spine: Math.max(localSave.zoneClearCounts.spine, cloudSave.zoneClearCounts.spine),
      breath: Math.max(localSave.zoneClearCounts.breath, cloudSave.zoneClearCounts.breath),
    },
    unlockedBadges: Array.from(badgeSet),
    soundEnabled: localSave.soundEnabled,
    voiceEnabled: localSave.voiceEnabled,
    lastSubmittedTotalPoints: Math.max(
      localSave.lastSubmittedTotalPoints,
      cloudSave.lastSubmittedTotalPoints,
    ),
    lastSubmittedBestScore: Math.max(
      localSave.lastSubmittedBestScore,
      cloudSave.lastSubmittedBestScore,
    ),
  };
}

export function readLocalSave(): UserSaveData {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function writeLocalSave(save: UserSaveData): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

interface RankCacheItem {
  entries: RankEntry[];
  myRank: MyRankInfo;
  fetchedAt: number;
}

const rankCache = new Map<string, RankCacheItem>();

function normalizeRankItem(raw: unknown, fallbackRank: number): RankEntry {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rank =
    typeof item.rank === 'number' && Number.isFinite(item.rank) ? item.rank : fallbackRank;
  const nickname =
    typeof item.nickname === 'string' && item.nickname
      ? item.nickname
      : typeof item.uname === 'string' && item.uname
        ? item.uname
        : 'B站松绑玩家';
  const avatar =
    typeof item.avatar === 'string'
      ? item.avatar
      : typeof item.face === 'string'
        ? item.face
        : undefined;
  const score = typeof item.score === 'number' && Number.isFinite(item.score) ? item.score : 0;
  const isMe = Boolean(item.isMe ?? item.is_me);
  return { rank, nickname, avatar, score, isMe };
}

export const toyBridge = {
  isConnected(): boolean {
    return isToyRuntime();
  },

  async fetchUserProfile(): Promise<ToyUserProfile> {
    const toy = getToyInstance();
    if (!isToyRuntime() || !toy?.getUserProfile) {
      return { nickname: '工位练习生', isBilibili: false };
    }
    try {
      const profile = await withTimeout(toy.getUserProfile(), 3500);
      return {
        nickname: profile.nickname || profile.uname || 'B站小伙伴',
        avatar: profile.avatar || profile.face,
        level: profile.level,
        isBilibili: true,
      };
    } catch {
      return { nickname: 'B站游客', isBilibili: true };
    }
  },

  async loadSave(): Promise<{ data: UserSaveData; source: 'cloud' | 'local'; warning?: string }> {
    const localData = readLocalSave();
    const toy = getToyInstance();
    if (!isToyRuntime() || !toy?.getCloudStorage) {
      return { data: localData, source: 'local' };
    }
    try {
      const result = await withRateLimitBackoff(() => toy.getCloudStorage!([CLOUD_SAVE_KEY]));
      const rawJson = result?.[CLOUD_SAVE_KEY];
      if (!rawJson) {
        return { data: localData, source: 'cloud' };
      }
      const cloudData = sanitizeSave(JSON.parse(rawJson));
      const merged = mergeSaves(localData, cloudData);
      writeLocalSave(merged);
      return { data: merged, source: 'cloud' };
    } catch (error) {
      if (error instanceof ToyRateLimitError) {
        return { data: localData, source: 'local', warning: error.message };
      }
      return { data: localData, source: 'local' };
    }
  },

  async persistSave(
    data: UserSaveData,
  ): Promise<{ synced: boolean; rateLimited?: boolean; message: string }> {
    writeLocalSave(data);
    const toy = getToyInstance();
    if (!isToyRuntime() || !toy?.setCloudStorage) {
      return {
        synced: false,
        message: '本地存档已保存（进入 B站 Toy 容器后自动同步云端）',
      };
    }
    try {
      const payload = JSON.stringify(data);
      await withRateLimitBackoff(() => toy.setCloudStorage!({ [CLOUD_SAVE_KEY]: payload }));
      return { synced: true, message: 'B站 Toy 云存档已同步' };
    } catch (error) {
      if (error instanceof ToyRateLimitError) {
        return { synced: false, rateLimited: true, message: error.message };
      }
      return { synced: false, message: '本地存档已保存（云端暂未登录或离线）' };
    }
  },

  async submitScoresOnSettlement(
    totalPoints: number,
    bestSessionScore: number,
    lastSubmittedTotal: number,
    lastSubmittedBest: number,
  ): Promise<{
    submittedTotal: number;
    submittedBest: number;
    rateLimited: boolean;
    submittedAny: boolean;
  }> {
    const toy = getToyInstance();
    let submittedTotal = lastSubmittedTotal;
    let submittedBest = lastSubmittedBest;
    let rateLimited = false;
    let submittedAny = false;

    if (!isToyRuntime() || !toy?.submitScore) {
      return { submittedTotal, submittedBest, rateLimited, submittedAny };
    }

    const safeTotal = Math.max(0, Math.min(16777215, Math.round(totalPoints)));
    const safeBest = Math.max(0, Math.min(16777215, Math.round(bestSessionScore)));

    if (safeTotal > lastSubmittedTotal) {
      try {
        await withRateLimitBackoff(() => toy.submitScore!({ board: 1, score: safeTotal }));
        submittedTotal = safeTotal;
        submittedAny = true;
        rankCache.clear();
      } catch (error) {
        if (error instanceof ToyRateLimitError) {
          rateLimited = true;
        }
      }
    }

    if (!rateLimited && safeBest > lastSubmittedBest) {
      try {
        await withRateLimitBackoff(() => toy.submitScore!({ board: 2, score: safeBest }));
        submittedBest = safeBest;
        submittedAny = true;
        rankCache.clear();
      } catch (error) {
        if (error instanceof ToyRateLimitError) {
          rateLimited = true;
        }
      }
    }

    return { submittedTotal, submittedBest, rateLimited, submittedAny };
  },

  async fetchLeaderboard(
    board: RankBoard,
    period: RankPeriod,
    forceRefresh = false,
  ): Promise<{
    entries: RankEntry[];
    myRank: MyRankInfo;
    fromCloud: boolean;
    errorMessage?: string;
  }> {
    const cacheKey = `${board}:${period}`;
    const cached = rankCache.get(cacheKey);
    if (!forceRefresh && cached) {
      return {
        entries: cached.entries,
        myRank: cached.myRank,
        fromCloud: true,
      };
    }

    const toy = getToyInstance();
    if (!isToyRuntime() || !toy?.getRankList) {
      return {
        entries: [],
        myRank: { rank: null, score: 0, inRank: false },
        fromCloud: false,
      };
    }

    try {
      const rawList = await withRateLimitBackoff(() =>
        toy.getRankList!({ board, period, limit: 20 }),
      );
      const listArr = Array.isArray(rawList)
        ? rawList
        : rawList && typeof rawList === 'object' && Array.isArray((rawList as { list?: unknown[] }).list)
          ? (rawList as { list: unknown[] }).list
          : [];
      const entries = listArr.map((item, index) => normalizeRankItem(item, index + 1));

      let myRank: MyRankInfo = { rank: null, score: 0, inRank: false };
      if (toy.getMyRank) {
        try {
          const rawMy = (await withRateLimitBackoff(() =>
            toy.getMyRank!({ board, period }),
          )) as Record<string, unknown> | null;
          if (rawMy && typeof rawMy === 'object') {
            const r = typeof rawMy.rank === 'number' && rawMy.rank > 0 ? rawMy.rank : null;
            const s = typeof rawMy.score === 'number' ? rawMy.score : 0;
            myRank = { rank: r, score: s, inRank: r !== null };
          }
        } catch (err) {
          if (err instanceof ToyRateLimitError) {
            return {
              entries,
              myRank,
              fromCloud: true,
              errorMessage: err.message,
            };
          }
        }
      }

      rankCache.set(cacheKey, { entries, myRank, fetchedAt: Date.now() });
      return { entries, myRank, fromCloud: true };
    } catch (error) {
      if (error instanceof ToyRateLimitError) {
        return {
          entries: cached?.entries ?? [],
          myRank: cached?.myRank ?? { rank: null, score: 0, inRank: false },
          fromCloud: true,
          errorMessage: error.message,
        };
      }
      return {
        entries: [],
        myRank: { rank: null, score: 0, inRank: false },
        fromCloud: true,
        errorMessage: '排行榜暂不可用，请稍后手动刷新重试',
      };
    }
  },

  async shareResultImage(dataUrl: string): Promise<{ method: 'toy-share' | 'toy-album' | 'download'; message: string }> {
    const toy = getToyInstance();
    if (isToyRuntime() && toy) {
      try {
        if (toy.isSupport && toy.sharePicture && (await toy.isSupport('sharePicture'))) {
          await toy.sharePicture({ base64Data: dataUrl });
          return { method: 'toy-share', message: '已调起 B站 分享检定卡' };
        }
        if (toy.isSupport && toy.saveImageToAlbum && (await toy.isSupport('saveImageToAlbum'))) {
          await toy.saveImageToAlbum({ base64Data: dataUrl });
          return { method: 'toy-album', message: '检定卡已保存到手机相册' };
        }
      } catch {
        // Fallback to browser file download
      }
    }

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `posture-reset-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { method: 'download', message: '松绑检定卡 PNG 已下载到本地' };
  },

  subscribeContainerSafeArea(onChange: (safeArea: ContainerSafeArea) => void): () => void {
    const toy = getToyInstance();
    if (!isToyRuntime() || !toy) return () => {};

    let unsub: (() => void) | null = null;
    const applyState = (state: { safeArea?: Partial<ContainerSafeArea> } | null | undefined) => {
      if (!state?.safeArea) return;
      onChange({
        top: Number(state.safeArea.top) || 0,
        bottom: Number(state.safeArea.bottom) || 0,
        left: Number(state.safeArea.left) || 0,
        right: Number(state.safeArea.right) || 0,
      });
    };

    if (toy.getContainerState) {
      toy.getContainerState().then(applyState).catch(() => {});
    }
    if (toy.onContainerChange) {
      try {
        unsub = toy.onContainerChange(applyState);
      } catch {
        unsub = null;
      }
    }
    return () => {
      if (unsub) unsub();
    };
  },

  subscribePageClose(onClose: () => void): () => void {
    const toy = getToyInstance();
    if (!isToyRuntime() || !toy?.onPageClose) return () => {};
    try {
      return toy.onPageClose(onClose);
    } catch {
      return () => {};
    }
  },
};
