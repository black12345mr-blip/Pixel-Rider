import { CHARACTER_MAP, CHARACTERS, EQUIPMENT_CATALOG } from '../data/characters';
import {
  CharacterDefinition,
  EquipmentItem,
  GachaHistoryEntry,
  GachaRates,
  HeroProgress,
  PlayerSaveState,
  Rarity,
  WishBannerId,
} from '../types/game';

export const SAVE_STORAGE_KEY = 'pixel_rider_save_v0_2';

// Authentic Genshin Impact Wish Base Rates mapped to Pixel Rider rarities
export const DEFAULT_GACHA_RATES: GachaRates = {
  UR: 0.6,   // 5-Star Tier (Soft pity at 74, Hard pity at 90)
  SSR: 1.5,  // 4-Star High Tier (Part of 5.1% 4-Star pool, Hard pity 10)
  SR: 3.6,   // 4-Star Tier (Part of 5.1% 4-Star pool, Hard pity 10)
  R: 94.3,   // 3-Star Tier
};

export interface WishBannerConfig {
  id: WishBannerId;
  title: string;
  subtitle: string;
  type: 'EVENT' | 'STANDARD';
  featuredUrId?: string;
  featured4Ids?: string[];
}

export const WISH_BANNERS: Record<WishBannerId, WishBannerConfig> = {
  EVENT_1: {
    id: 'EVENT_1',
    title: 'Golden Mighty & Lucid Wish',
    subtitle: 'Character Event Wish I · Kuuga (UR) & Zeztz (SSR) Rate-Up',
    type: 'EVENT',
    featuredUrId: 'PR-001',
    featured4Ids: ['PR-L01', 'PR-008', 'PR-009'],
  },
  EVENT_2: {
    id: 'EVENT_2',
    title: 'Shining Horn Wish',
    subtitle: 'Character Event Wish II · Kamen Rider Agito Rate-Up',
    type: 'EVENT',
    featuredUrId: 'PR-002',
    featured4Ids: ['PR-005', 'PR-010', 'PR-013'],
  },
  STANDARD: {
    id: 'STANDARD',
    title: 'Rider Chronicle Wish',
    subtitle: 'Standard Wish · All 21 Kamen Riders',
    type: 'STANDARD',
  },
};

export const RARITY_COLORS: Record<Rarity, { text: string; border: string; bg: string; label: string }> = {
  R: {
    text: 'text-sky-300',
    border: 'border-sky-700/80',
    bg: 'bg-sky-950/40',
    label: 'R',
  },
  SR: {
    text: 'text-violet-300',
    border: 'border-violet-600/80',
    bg: 'bg-violet-950/40',
    label: 'SR',
  },
  SSR: {
    text: 'text-amber-300',
    border: 'border-amber-500/80',
    bg: 'bg-amber-950/40',
    label: 'SSR',
  },
  UR: {
    text: 'text-rose-300',
    border: 'border-rose-500',
    bg: 'bg-gradient-to-br from-red-950/70 via-amber-950/40 to-stone-950',
    label: 'UR',
  },
};

export function createInitialSaveState(): PlayerSaveState {
  const heroes: Record<string, HeroProgress> = {};

  CHARACTERS.forEach((char) => {
    heroes[char.id] = {
      charId: char.id,
      unlocked: false,
      level: 1,
      exp: 0,
      evolution: 0,
      skillLevel: 1,
      awakening: 0,
      shards: 0,
    };
  });

  const starterInventory: EquipmentItem[] = [
    {
      ...EQUIPMENT_CATALOG[0], // Iron Rider Saber R
      uid: 'item-init-1',
      equippedToCharId: null,
    },
    {
      ...EQUIPMENT_CATALOG[4], // Steel Plate R
      uid: 'item-init-2',
      equippedToCharId: null,
    },
  ];

  return {
    playerName: 'Commander',
    gold: 1500,
    gems: 1800, // Starter Gems for first 10x tutorial wish + 1x wish
    starglitter: 0,
    expPool: 800,
    teamIds: [null, null, null],
    heroes,
    inventory: starterInventory,
    clearedStages: [],
    selectedStageId: '1-1',
    pityCounter: 0,
    urPityCounter: 0,
    eventPity5: 0,
    eventPity4: 0,
    eventGuaranteed5: false,
    eventGuaranteed4: false,
    standardPity5: 0,
    standardPity4: 0,
    gachaRates: { ...DEFAULT_GACHA_RATES },
    ratesConfirmed: true,
    summonHistory: [],
    lastIdleClaimAt: Date.now() - 1000 * 60 * 5,
    soundEnabled: true,
    totalBattlesWon: 0,
    tutorialStep: 'NEED_SUMMON',
  };
}

export function loadSaveState(): PlayerSaveState {
  if (typeof window === 'undefined') return createInitialSaveState();
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<PlayerSaveState>;
    const initial = createInitialSaveState();
    return {
      ...initial,
      ...parsed,
      heroes: { ...initial.heroes, ...(parsed.heroes || {}) },
      teamIds: Array.isArray(parsed.teamIds) && parsed.teamIds.length === 3 ? parsed.teamIds : initial.teamIds,
      gachaRates: parsed.gachaRates || initial.gachaRates,
      starglitter: parsed.starglitter ?? 0,
      eventPity5: parsed.eventPity5 ?? parsed.urPityCounter ?? 0,
      eventPity4: parsed.eventPity4 ?? 0,
      eventGuaranteed5: parsed.eventGuaranteed5 ?? false,
      eventGuaranteed4: parsed.eventGuaranteed4 ?? false,
      standardPity5: parsed.standardPity5 ?? 0,
      standardPity4: parsed.standardPity4 ?? 0,
    };
  } catch {
    return createInitialSaveState();
  }
}

export function persistSaveState(state: PlayerSaveState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function expNeededForLevel(level: number): number {
  return Math.round(100 * Math.pow(1.12, Math.max(0, level - 1)));
}

export function computeHeroStats(
  char: CharacterDefinition,
  progress: HeroProgress,
  inventory: EquipmentItem[]
) {
  const lvlFactor = 1 + (progress.level - 1) * 0.045;
  const evoFactor = 1 + progress.evolution * 0.1;
  const awakFactor = 1 + progress.awakening * 0.08;
  const totalMult = lvlFactor * evoFactor * awakFactor;

  const equipped = inventory.filter((item) => item.equippedToCharId === char.id);
  const eqHp = equipped.reduce((acc, i) => acc + i.hpBonus, 0);
  const eqAtk = equipped.reduce((acc, i) => acc + i.atkBonus, 0);
  const eqDef = equipped.reduce((acc, i) => acc + i.defBonus, 0);
  const eqSpd = equipped.reduce((acc, i) => acc + i.spdBonus, 0);

  const hp = Math.round(char.baseStats.hp * totalMult) + eqHp;
  const atk = Math.round(char.baseStats.atk * totalMult) + eqAtk;
  const def = Math.round(char.baseStats.def * totalMult) + eqDef;
  const spd = Math.round(char.baseStats.spd * (1 + progress.awakening * 0.02)) + eqSpd;

  const power = Math.round(hp * 0.6 + atk * 4.5 + def * 3.0 + spd * 2.0 + (progress.skillLevel - 1) * 80);

  return { hp, atk, def, spd, power, equipped };
}

export function computeTeamPower(save: PlayerSaveState): number {
  return save.teamIds.reduce((sum, id) => {
    if (!id) return sum;
    const char = CHARACTER_MAP[id];
    const prog = save.heroes[id];
    if (!char || !prog || !prog.unlocked) return sum;
    return sum + computeHeroStats(char, prog, save.inventory).power;
  }, 0);
}

export function calculateIdleRewards(lastClaimAt: number, clearedCount: number) {
  const elapsedSec = Math.max(0, Math.min(60 * 60 * 12, Math.floor((Date.now() - lastClaimAt) / 1000)));
  const minutes = elapsedSec / 60;
  const tierBonus = 1 + clearedCount * 0.25;
  const gold = Math.max(15, Math.floor(minutes * 28 * tierBonus));
  const exp = Math.max(10, Math.floor(minutes * 18 * tierBonus));
  return { elapsedSec, gold, exp };
}

export function shardsForDuplicate(rarity: Rarity): number {
  if (rarity === 'UR') return 60;
  if (rarity === 'SSR') return 35;
  if (rarity === 'SR') return 20;
  return 10;
}

export function starglitterForPull(rarity: Rarity, isNew: boolean): number {
  if (rarity === 'UR') return isNew ? 10 : 25;
  if (rarity === 'SSR') return isNew ? 3 : 6;
  if (rarity === 'SR') return isNew ? 2 : 4;
  return 0;
}

export interface WishResultItem {
  char: CharacterDefinition;
  isNew: boolean;
  shardsGained: number;
  starglitterGained: number;
  pityOutcome?: 'WON_50_50' | 'GUARANTEED' | 'LOST_50_50' | 'STANDARD';
}

export function rollGachaPull(
  count: 1 | 10,
  bannerId: WishBannerId,
  save: PlayerSaveState
): {
  results: WishResultItem[];
  nextEventPity5: number;
  nextEventPity4: number;
  nextEventGuaranteed5: boolean;
  nextEventGuaranteed4: boolean;
  nextStandardPity5: number;
  nextStandardPity4: number;
  totalStarglitterGained: number;
  historyEntries: GachaHistoryEntry[];
} {
  const banner = WISH_BANNERS[bannerId];
  const isEvent = banner.type === 'EVENT';

  let pity5 = isEvent ? save.eventPity5 : save.standardPity5;
  let pity4 = isEvent ? save.eventPity4 : save.standardPity4;
  let guaranteed5 = save.eventGuaranteed5;
  let guaranteed4 = save.eventGuaranteed4;

  const tempUnlocked = new Set(
    Object.values(save.heroes)
      .filter((h) => h.unlocked)
      .map((h) => h.charId)
  );

  const rates = save.gachaRates;
  const results: WishResultItem[] = [];
  const historyEntries: GachaHistoryEntry[] = [];
  let totalStarglitterGained = 0;

  const base4Total = Math.max(0.1, rates.SSR + rates.SR);
  const ssrShareWithin4 = rates.SSR / base4Total;

  for (let i = 0; i < count; i++) {
    pity5 += 1;
    pity4 += 1;

    // Genshin 5★ Soft Pity starts at pull 74 (+6% per pull), Hard Pity at 90 (100%)
    const effectiveUrRate =
      pity5 >= 90 ? 100 : pity5 >= 74 ? Math.min(100, rates.UR + (pity5 - 73) * 6.0) : rates.UR;

    // Genshin 4★ Soft Pity at pull 9 (+51%), Hard Pity at 10 (100%)
    const effective4Rate =
      pity4 >= 10 ? 100 : pity4 === 9 ? Math.min(100, base4Total + 51.0) : base4Total;

    const roll5 = Math.random() * 100;
    let rolledRarity: Rarity;

    if (roll5 < effectiveUrRate) {
      rolledRarity = 'UR';
      pity5 = 0;
      // In Genshin, a 5★ roll resets 5★ pity; 4★ guarantee shifts if 4★ pity was 10
    } else {
      const roll4 = Math.random() * 100;
      if (roll4 < effective4Rate || (count === 10 && i === 9 && !results.some((r) => r.char.rarity !== 'R'))) {
        rolledRarity = Math.random() < ssrShareWithin4 ? 'SSR' : 'SR';
        pity4 = 0;
      } else {
        rolledRarity = 'R';
      }
    }

    let chosen: CharacterDefinition;
    let pityOutcome: WishResultItem['pityOutcome'] = isEvent ? undefined : 'STANDARD';

    if (isEvent && rolledRarity === 'UR' && banner.featuredUrId) {
      const featuredUr = CHARACTER_MAP[banner.featuredUrId];
      const offBannerUrs = CHARACTERS.filter((c) => c.rarity === 'UR' && c.id !== banner.featuredUrId);

      if (guaranteed5) {
        chosen = featuredUr;
        guaranteed5 = false;
        pityOutcome = 'GUARANTEED';
      } else if (Math.random() < 0.5) {
        chosen = featuredUr;
        guaranteed5 = false;
        pityOutcome = 'WON_50_50';
      } else {
        chosen = offBannerUrs[Math.floor(Math.random() * offBannerUrs.length)] || featuredUr;
        guaranteed5 = true;
        pityOutcome = 'LOST_50_50';
      }
    } else if (isEvent && (rolledRarity === 'SSR' || rolledRarity === 'SR') && banner.featured4Ids?.length) {
      const featured4Pool = banner.featured4Ids
        .map((id) => CHARACTER_MAP[id])
        .filter((c): c is CharacterDefinition => Boolean(c));
      const all4Pool = CHARACTERS.filter((c) => (c.rarity === 'SSR' || c.rarity === 'SR') && !c.isLimited);
      const offBanner4Pool = all4Pool.filter((c) => !banner.featured4Ids?.includes(c.id));

      if (guaranteed4) {
        chosen = featured4Pool[Math.floor(Math.random() * featured4Pool.length)] || all4Pool[0];
        guaranteed4 = false;
        pityOutcome = 'GUARANTEED';
      } else if (Math.random() < 0.5) {
        chosen = featured4Pool[Math.floor(Math.random() * featured4Pool.length)] || all4Pool[0];
        guaranteed4 = false;
        pityOutcome = 'WON_50_50';
      } else {
        const sameTierOff = offBanner4Pool.filter((c) => c.rarity === rolledRarity);
        const pickFrom = sameTierOff.length > 0 ? sameTierOff : offBanner4Pool;
        chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)] || all4Pool[0];
        guaranteed4 = true;
        pityOutcome = 'LOST_50_50';
      }
    } else {
      const pool = CHARACTERS.filter((c) => c.rarity === rolledRarity && !c.isLimited);
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }

    const isNew = !tempUnlocked.has(chosen.id);
    if (isNew) tempUnlocked.add(chosen.id);
    const shardsGained = isNew ? 0 : shardsForDuplicate(chosen.rarity);
    const starglitterGained = starglitterForPull(chosen.rarity, isNew);
    totalStarglitterGained += starglitterGained;

    results.push({ char: chosen, isNew, shardsGained, starglitterGained, pityOutcome });
    historyEntries.push({
      id: `pull-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      bannerName: banner.title,
      charId: chosen.id,
      charName: chosen.name,
      rarity: chosen.rarity,
      isNew,
      shardsGained,
      starglitterGained,
      pityOutcome,
    });
  }

  return {
    results,
    nextEventPity5: isEvent ? pity5 : save.eventPity5,
    nextEventPity4: isEvent ? pity4 : save.eventPity4,
    nextEventGuaranteed5: guaranteed5,
    nextEventGuaranteed4: guaranteed4,
    nextStandardPity5: isEvent ? save.standardPity5 : pity5,
    nextStandardPity4: isEvent ? save.standardPity4 : pity4,
    totalStarglitterGained,
    historyEntries,
  };
}

export function createRandomEquipmentDrop(stageIdx: number): EquipmentItem {
  const maxTierIdx = Math.min(EQUIPMENT_CATALOG.length, 4 + stageIdx * 2);
  const pool = EQUIPMENT_CATALOG.slice(0, maxTierIdx);
  const template = pool[Math.floor(Math.random() * pool.length)];
  return {
    ...template,
    uid: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    equippedToCharId: null,
  };
}
