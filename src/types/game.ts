export type Rarity = 'R' | 'SR' | 'SSR' | 'UR';

export type ElementType = 'Fire' | 'Wind' | 'Steel' | 'Water' | 'Shadow' | 'Earth' | 'Light' | 'Lightning' | 'Physical';

export type AnimState = 'IDLE' | 'ATTACK' | 'SKILL' | 'DAMAGE' | 'VICTORY';

export type SpriteMode = 'FULL_BODY' | 'BATTLE';

export type EquipSlot = 'weapon' | 'armor' | 'helm' | 'relic';

export type MenuTab = 'HOME' | 'HEROES' | 'TEAM' | 'BATTLE' | 'SUMMON' | 'INVENTORY';

export interface CharacterPalette {
  armorPrimary: string;
  armorSecondary: string;
  armorDark: string;
  trim: string;
  visor: string;
  cape: string;
  aura: string;
  hornStyle: 'twin-gold' | 'crest' | 'crown' | 'halo' | 'blades' | 'hood';
  weaponStyle: 'flame-blade' | 'great-sword' | 'scythe' | 'lance' | 'bow' | 'staff' | 'gauntlets';
}

export interface SkillDefinition {
  name: string;
  description: string;
  multiplier: number; // e.g. 2.5 = 250% ATK
  target: 'SINGLE_ENEMY' | 'ALL_ENEMIES' | 'TEAM_DEF_BUFF' | 'TEAM_ATK_BUFF' | 'TEAM_HEAL' | 'SELF_SHIELD';
  buffPercent?: number;
  buffTurns?: number;
  healPercent?: number;
  energyCost?: number;
  apDelta?: number;
  energyGain?: number;
  stressDelta?: number;
  enemyDefDownPct?: number;
  enemyDefDownTurns?: number;
  epiphanyBonusDmgPct?: number;
}

export interface CharacterDefinition {
  id: string; // e.g. 'PR-001'
  codexIndex: number; // 1..21
  name: string;
  title: string;
  rarity: Rarity;
  element: ElementType;
  role: 'Vanguard' | 'Striker' | 'Guardian' | 'Arcanist';
  isLimited?: boolean;
  preferredPositions?: Array<'Vanguard' | 'Center' | 'Rear'>;
  baseStats: {
    hp: number;
    atk: number;
    def: number;
    spd: number;
  };
  basicSkill: SkillDefinition;
  activeSkill: SkillDefinition;
  ultimateSkill: SkillDefinition;
  calmSkill?: {
    name: string;
    description: string;
    energyBonusThresholdStress?: number;
    energyBonusAmount?: number;
  };
  passiveSkill?: {
    name: string;
    description: string;
  };
  eidolonNotes?: string[];
  lore: string;
  visualNotes: string;
  palette: CharacterPalette;
}

export interface EquipmentItem {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  atkBonus: number;
  hpBonus: number;
  defBonus: number;
  spdBonus: number;
  equippedToCharId: string | null;
}

export interface HeroProgress {
  charId: string;
  unlocked: boolean;
  level: number; // 1..100
  exp: number;
  evolution: number; // 0..5
  skillLevel: number; // 1..10
  awakening: number; // 0..5
  shards: number;
  customFullBodyImage?: string;
  customBattleImage?: string;
}

export interface EnemyDefinition {
  id: string;
  name: string;
  isBoss: boolean;
  level: number;
  element: ElementType;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  skillName: string;
  skillMultiplier: number;
  palette: {
    body: string;
    dark: string;
    accent: string;
    eye: string;
  };
}

export interface StageDefinition {
  id: string;
  chapter: string;
  name: string;
  backgroundImage: string;
  recommendedPower: number;
  isBossStage: boolean;
  chaosAnomaly?: {
    name: string;
    description: string;
    stressGainMult?: number;
    heroSpdBonusPct?: number;
    heroAtkBonusPct?: number;
  };
  enemies: EnemyDefinition[];
  rewards: {
    exp: number;
    gold: number;
    gems: number;
    dropChance: number;
  };
}

export type WishBannerId = 'EVENT_1' | 'EVENT_2' | 'STANDARD';

export interface GachaRates {
  R: number;
  SR: number;
  SSR: number;
  UR: number;
}

export interface GachaHistoryEntry {
  id: string;
  timestamp: number;
  bannerName: string;
  charId: string;
  charName: string;
  rarity: Rarity;
  isNew: boolean;
  shardsGained: number;
  starglitterGained?: number;
  pityOutcome?: 'WON_50_50' | 'GUARANTEED' | 'LOST_50_50' | 'STANDARD';
}

export type TutorialStep = 'NEED_SUMMON' | 'NEED_TEAM' | 'DONE';

export interface PlayerSaveState {
  playerName: string;
  gold: number;
  gems: number;
  starglitter: number;
  expPool: number;
  teamIds: (string | null)[]; // length 3
  heroes: Record<string, HeroProgress>;
  inventory: EquipmentItem[];
  clearedStages: string[];
  selectedStageId: string;
  pityCounter: number;
  urPityCounter: number;
  eventPity5: number;
  eventPity4: number;
  eventGuaranteed5: boolean;
  eventGuaranteed4: boolean;
  standardPity5: number;
  standardPity4: number;
  gachaRates: GachaRates;
  ratesConfirmed: boolean;
  summonHistory: GachaHistoryEntry[];
  lastIdleClaimAt: number;
  soundEnabled: boolean;
  totalBattlesWon: number;
  tutorialStep: TutorialStep;
}
