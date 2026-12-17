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
    shortDesc: '全程放开键鼠，跟画面四向慢倾拉松颈侧',
    prepTip: '双手自然垂放或搭在腿上，双肩沉稳不动，只随画面缓慢倾头。',
    safetyNote: '动作全程放慢，严禁快速甩头或向后大幅仰颈。',
    initialStiffness: 88,
    estSeconds: 26,
    maxScore: 300,
  },
  shoulder: {
    id: 'shoulder',
    code: '02',
    title: '斜方卸货',
    enTitle: 'SHOULDER DROP',
    partLabel: '双肩斜方肌',
    shortDesc: '跟节拍用力耸肩 3 秒，闻声叹气彻底坠肩',
    prepTip: '双手离开桌面自然下垂，跟节拍吸气用力耸肩，听见泄压声瞬间彻底松垮。',
    safetyNote: '下坠时不要刻意用力压肩，靠重力自然垂落即可。',
    initialStiffness: 92,
    estSeconds: 31,
    maxScore: 300,
  },
  wrist: {
    id: 'wrist',
    code: '03',
    title: '腕管减压',
    enTitle: 'WRIST RESET',
    partLabel: '手腕与前臂',
    shortDesc: '双手离桌推掌牵拉 + 空中五指开合甩腕',
    prepTip: '彻底离开键盘鼠标，先伸直手臂推掌拉伸前臂，再跟节拍做空中五指张开与甩腕。',
    safetyNote: '牵拉至有温和酸胀感即可，手腕出现刺痛请立刻减小幅度。',
    initialStiffness: 78,
    estSeconds: 29,
    maxScore: 300,
  },
  spine: {
    id: 'spine',
    code: '04',
    title: '胸椎开闸',
    enTitle: 'SPINE OPENER',
    partLabel: '胸椎与腰背',
    shortDesc: '双手背后交握扩胸 + 坐姿左右缓慢转体',
    prepTip: '臀部坐稳椅面，上半身完全脱离桌面，跟呼吸节拍逐节展开胸椎与腰背。',
    safetyNote: '腰椎有旧伤时减小旋转幅度，保持均匀呼吸不要憋气。',
    initialStiffness: 84,
    estSeconds: 27,
    maxScore: 300,
  },
  breath: {
    id: 'breath',
    code: '05',
    title: '眼肌呼吸',
    enTitle: 'EYE & BREATH',
    partLabel: '眼周与自律神经',
    shortDesc: '8 字慢速眼动 + 远眺放空 + 4-4-4-4 方盒呼吸',
    prepTip: '向后靠在椅背上彻底放松双手，先跟随视线轨道，再用呼吸节拍清空大脑紧绷。',
    safetyNote: '呼吸期间不要耸肩猛吸，腹部自然起伏，可闭眼听提示音完成。',
    initialStiffness: 72,
    estSeconds: 47,
    maxScore: 300,
  },
};

export const BADGES: BadgeDef[] = [
  { id: 'first_reset', title: '初次松绑', desc: '完成首次放松带练' },
  { id: 'full_clear', title: '全身解体', desc: '单轮跟完 5 个部位全部动作' },
  { id: 's_rank', title: '满格松弛', desc: '单轮获得 S 级完整松弛评定' },
  { id: 'streak_3', title: '三日续命', desc: '连续 3 天完成工位带练' },
  { id: 'veteran_10', title: '摸鱼养生家', desc: '累计完成 10 次放松带练' },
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
  voiceEnabled: true,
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
  if (ratio >= 0.6) return 'A';
  return 'B';
}
