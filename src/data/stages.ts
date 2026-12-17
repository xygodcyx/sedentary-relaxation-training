import type { BadgeDef, StageConfig, UserSaveData, ZoneId } from '../types/game';

export const STAGE_ORDER: ZoneId[] = ['neck', 'shoulder', 'wrist', 'spine', 'breath'];

export const QUICK_ORDER: ZoneId[] = ['neck', 'shoulder', 'breath'];

export const STAGES: Record<ZoneId, StageConfig> = {
  neck: {
    id: 'neck',
    code: '01',
    title: '颈椎解锁',
    enTitle: 'NECK UNLOCK',
    partLabel: '颈部 C1-C7',
    shortDesc: '沉肩慢倾四个角度，拉松僵硬斜角肌',
    postureTip: '双肩向下沉稳不动，只用头部缓慢倾倒，感受对侧颈部温和牵拉。',
    safetyNote: '动作全程放慢，严禁快速甩头或向后大幅仰颈。',
    initialStiffness: 88,
    estSeconds: 36,
    maxScore: 300,
  },
  shoulder: {
    id: 'shoulder',
    code: '02',
    title: '斜方卸货',
    enTitle: 'SHOULDER DROP',
    partLabel: '双肩斜方肌',
    shortDesc: '用力耸肩蓄压，到点叹气瞬间坠肩',
    postureTip: '按住蓄力时用力把双肩提到耳边，撞进绿区立刻松手并长叹一口气让双肩自由下坠。',
    safetyNote: '下坠时不要刻意用力压肩，靠重力自然松垮即可。',
    initialStiffness: 92,
    estSeconds: 32,
    maxScore: 300,
  },
  wrist: {
    id: 'wrist',
    code: '03',
    title: '腕管减压',
    enTitle: 'WRIST RESET',
    partLabel: '手腕与前臂',
    shortDesc: '推掌拉伸前臂屈肌，五指波浪解放键鼠手',
    postureTip: '先伸直肘部缓慢回拉手掌拉伸前臂，再跟随五指节拍依次全力张开后放松。',
    safetyNote: '牵拉至有温和酸胀感即可，手腕出现刺痛立即减小幅度。',
    initialStiffness: 78,
    estSeconds: 34,
    maxScore: 300,
  },
  spine: {
    id: 'spine',
    code: '04',
    title: '胸椎开闸',
    enTitle: 'SPINE OPENER',
    partLabel: '胸椎与腰背',
    shortDesc: '背后交握扩胸，坐姿缓慢左右转体',
    postureTip: '坐骨踩稳椅面，先双手背后交握向后轻展胸口，再保持骨盆不动左右转体看后方。',
    safetyNote: '腰椎有旧伤时减小旋转幅度，保持均匀呼吸不要憋气。',
    initialStiffness: 84,
    estSeconds: 38,
    maxScore: 300,
  },
  breath: {
    id: 'breath',
    code: '05',
    title: '眼肌呼吸',
    enTitle: 'EYE & BREATH',
    partLabel: '眼周与自律神经',
    shortDesc: '慢速 8 字眼动远眺 + 4-4-4-4 方盒呼吸',
    postureTip: '头部保持不动只用眼球轻柔追踪光块，随后按 4 秒吸-屏-呼-停节拍降噪回神。',
    safetyNote: '方盒呼吸期间不要耸肩猛吸，腹部自然起伏即可。',
    initialStiffness: 72,
    estSeconds: 44,
    maxScore: 300,
  },
};

export const BADGES: BadgeDef[] = [
  { id: 'first_reset', title: '初次松绑', desc: '完成首次放松训练' },
  { id: 'full_clear', title: '全身解体', desc: '单轮打通全部 5 个部位' },
  { id: 's_rank', title: '卡点大师', desc: '单轮获得 S 级松弛评定' },
  { id: 'streak_3', title: '三日续命', desc: '连续 3 天完成工位松绑' },
  { id: 'veteran_10', title: '摸鱼养生家', desc: '累计完成 10 次放松训练' },
];

export const DEFAULT_SAVE: UserSaveData = {
  totalSessions: 0,
  totalPoints: 0,
  bestSessionScore: 0,
  totalMinutes: 0,
  streakDays: 0,
  lastTrainDate: '',
  zoneClearCounts: {
    neck: 0,
    shoulder: 0,
    wrist: 0,
    spine: 0,
    breath: 0,
  },
  unlockedBadges: [],
  soundEnabled: true,
  handsFree: false,
  lastSubmittedTotalPoints: 0,
  lastSubmittedBestScore: 0,
};

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calcGrade(score: number, maxScore: number): 'S' | 'A' | 'B' {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.85) return 'S';
  if (ratio >= 0.65) return 'A';
  return 'B';
}
