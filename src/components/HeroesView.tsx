import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  Film,
  Flame,
  ImagePlus,
  Layers,
  Lock,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Swords,
  Unlock,
  Zap,
} from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS } from '../data/characters';
import { AnimState, EquipSlot, EquipmentItem, PlayerSaveState, Rarity, SpriteMode } from '../types/game';
import { computeHeroStats, expNeededForLevel, RARITY_COLORS } from '../utils/gameLogic';
import { generateSpriteSheetPreview } from '../utils/pixelSpriteRenderer';
import { soundFx } from '../utils/soundFx';
import { PixelSprite } from './PixelSprite';

interface HeroesViewProps {
  save: PlayerSaveState;
  onLevelUp: (charId: string, levels: number) => void;
  onEvolve: (charId: string) => void;
  onUpgradeSkill: (charId: string) => void;
  onAwaken: (charId: string) => void;
  onEquipItem: (itemUid: string, charId: string | null) => void;
  onUploadCustomSprite: (charId: string, mode: SpriteMode, dataUrl: string | undefined) => void;
  onUnlockAllTest: () => void;
}

type HsrHeroTab = 'DETAILS' | 'TRACES' | 'RELICS' | 'EIDOLONS' | 'SPRITE_LAB';

const HSR_TABS: Array<{ id: HsrHeroTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'DETAILS', label: 'Details', icon: Sparkles },
  { id: 'TRACES', label: 'Traces', icon: Zap },
  { id: 'RELICS', label: 'Relics', icon: Shield },
  { id: 'EIDOLONS', label: 'Eidolon', icon: Star },
  { id: 'SPRITE_LAB', label: 'Anim Lab', icon: Film },
];

const ANIM_STATES: AnimState[] = ['IDLE', 'ATTACK', 'SKILL', 'DAMAGE', 'VICTORY'];
const EQUIP_SLOTS: { key: EquipSlot; label: string }[] = [
  { key: 'weapon', label: 'Light Weapon' },
  { key: 'armor', label: 'Armor Plate' },
  { key: 'helm', label: 'Planar Helm' },
  { key: 'relic', label: 'Chaos Relic' },
];

export const HeroesView: React.FC<HeroesViewProps> = ({
  save,
  onLevelUp,
  onEvolve,
  onUpgradeSkill,
  onAwaken,
  onEquipItem,
  onUploadCustomSprite,
  onUnlockAllTest,
}) => {
  const [selectedId, setSelectedId] = useState<string>('PR-001');
  const [activeTab, setActiveTab] = useState<HsrHeroTab>('DETAILS');
  const [rarityFilter, setRarityFilter] = useState<'ALL' | Rarity>('ALL');
  const [spriteMode, setSpriteMode] = useState<SpriteMode>('BATTLE');
  const [animState, setAnimState] = useState<AnimState>('IDLE');
  const [showSpriteSheet, setShowSpriteSheet] = useState(false);
  const [equipPickerSlot, setEquipPickerSlot] = useState<EquipSlot | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredChars = useMemo(() => {
    if (rarityFilter === 'ALL') return CHARACTERS;
    return CHARACTERS.filter((c) => c.rarity === rarityFilter);
  }, [rarityFilter]);

  const selectedChar = CHARACTER_MAP[selectedId] || CHARACTERS[0];
  const progress = save.heroes[selectedChar.id];
  const stats = computeHeroStats(selectedChar, progress, save.inventory);
  const nextLevelExp = expNeededForLevel(progress.level);
  const evoCostGold = (progress.evolution + 1) * 600;
  const skillCostGold = progress.skillLevel * 350;
  const awakenShardCost = (progress.awakening + 1) * 20;
  const unlockedCount = Object.values(save.heroes).filter((h) => h.unlocked).length;

  const spriteSheetUrl = useMemo(() => {
    if (!showSpriteSheet) return '';
    return generateSpriteSheetPreview(selectedChar);
  }, [selectedChar, showSpriteSheet]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadCustomSprite(selectedChar.id, spriteMode, reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const slotCandidates: EquipmentItem[] = useMemo(() => {
    if (!equipPickerSlot) return [];
    return save.inventory.filter((item) => item.slot === equipPickerSlot);
  }, [equipPickerSlot, save.inventory]);

  const rc = RARITY_COLORS[selectedChar.rarity];

  return (
    <div className="space-y-4">
      {/* HSR-STYLE TOP HORIZONTAL CHARACTER ROSTER STRIP */}
      <section className="bg-[#0B0E1A]/95 border border-[#D9B675]/35 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'UR', 'SSR', 'SR', 'R'] as const).map((r) => (
              <button
                key={r}
                onClick={() => {
                  soundFx.tap();
                  setRarityFilter(r);
                }}
                className={`min-h-[34px] px-3 text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap border ${
                  rarityFilter === r
                    ? 'bg-[#D9B675] text-[#090B14] border-[#FDE68A]'
                    : 'bg-[#13182B] text-slate-300 border-[#28314D] hover:border-[#D9B675]/50'
                }`}
              >
                {r === 'ALL' ? `ALL (${CHARACTERS.length})` : r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-300">
              DATA BANK: <strong className="text-[#D9B675]">{unlockedCount}/{CHARACTERS.length}</strong>
            </span>
            {unlockedCount < CHARACTERS.length && (
              <button
                onClick={() => {
                  soundFx.tap();
                  onUnlockAllTest();
                }}
                className="min-h-[34px] px-3 py-1 text-xs font-semibold bg-[#182038] hover:bg-[#232E4F] text-[#D9B675] border border-[#D9B675]/50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>ปลดล็อกครบ {CHARACTERS.length} ตัว (Test)</span>
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Scrollable Portrait Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredChars.map((char) => {
            const p = save.heroes[char.id];
            const isSelected = char.id === selectedChar.id;
            const charRc = RARITY_COLORS[char.rarity];
            return (
              <button
                key={char.id}
                onClick={() => {
                  soundFx.tap();
                  setSelectedId(char.id);
                  setEquipPickerSlot(null);
                }}
                className={`relative shrink-0 w-20 p-1.5 border transition-all cursor-pointer flex flex-col items-center ${
                  isSelected
                    ? 'border-[#FDE68A] bg-gradient-to-b from-[#2A2542] to-[#121629] ring-1 ring-[#D9B675]'
                    : `${charRc.border} bg-[#101424] hover:bg-[#181E35]`
                } ${!p.unlocked ? 'opacity-60' : ''}`}
              >
                <div className="w-full flex items-center justify-between text-[9px] font-mono">
                  <span className={`font-bold ${char.isLimited ? 'text-teal-300' : charRc.text}`}>
                    {char.isLimited ? 'LTD' : char.rarity}
                  </span>
                  <span className="text-slate-400">
                    {p.unlocked ? `L${p.level}` : <Lock className="w-2.5 h-2.5 inline" />}
                  </span>
                </div>
                <PixelSprite
                  character={char}
                  mode="FULL_BODY"
                  anim="IDLE"
                  size={48}
                  customImageUrl={p.customFullBodyImage}
                  className={!p.unlocked ? 'grayscale contrast-75' : ''}
                />
                <div className="text-[10px] font-semibold text-[#F1EDE4] truncate w-full text-center mt-0.5">
                  {char.name}
                </div>
                {isSelected && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#D9B675]" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* HSR 3-PANE CHARACTER VIEW */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Navigation Spine + Pedestal Showcase (lg:col-span-6) */}
        <div className="lg:col-span-6 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.12),rgba(10,13,24,0.98))] border border-[#2C3654] p-4 flex flex-col sm:flex-row gap-4 relative overflow-hidden">
          {/* HSR Vertical Sub-Tabs */}
          <div className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-visible shrink-0 sm:w-28 z-10">
            {HSR_TABS.map((t) => {
              const Icon = t.icon;
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    soundFx.tap();
                    setActiveTab(t.id);
                    setEquipPickerSlot(null);
                  }}
                  className={`min-h-[42px] px-3 py-2 text-left text-xs font-bold flex items-center gap-2 border-l-4 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#1D243F] border-[#D9B675] text-[#FDE68A]'
                      : 'bg-[#111526]/80 border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#171D33]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Center Character Pedestal */}
          <div className="flex-1 flex flex-col justify-between items-center text-center py-2 relative">
            <div className="w-full flex items-start justify-between gap-2 text-left">
              <div>
                <div className="text-[10px] font-mono tracking-widest text-[#D9B675] uppercase flex flex-wrap items-center gap-1.5">
                  <span>
                    {selectedChar.codexIndex > 20 ? `RIDER #${selectedChar.codexIndex}` : `HEISEI #${String(selectedChar.codexIndex).padStart(2, '0')}`} ·{' '}
                    {selectedChar.id} · PATH OF {selectedChar.role.toUpperCase()}
                  </span>
                  {selectedChar.isLimited && (
                    <span className="px-1.5 py-0.5 bg-teal-500/20 border border-teal-400/60 text-teal-200 font-bold text-[9px]">
                      LIMITED SSR
                    </span>
                  )}
                </div>
                <h2
                  className="text-xl sm:text-2xl font-bold text-[#F1EDE4] mt-0.5"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {selectedChar.name}
                </h2>
                <div className="text-xs text-sky-300 font-medium">
                  {selectedChar.title} · {selectedChar.element}
                  {selectedChar.preferredPositions?.length
                    ? ` · Pos: ${selectedChar.preferredPositions.join(' / ')}`
                    : ''}
                </div>
              </div>
              <div className="bg-[#0B0E1A] border border-[#D9B675]/50 px-2.5 py-1 text-right">
                <div className="text-[9px] font-mono text-slate-400">POWER</div>
                <div className="text-sm font-mono tabular-nums font-bold text-[#FDE68A]">
                  {stats.power.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Orbital Ring & Pixel Hero */}
            <div className="my-4 relative flex items-center justify-center w-full min-h-[190px]">
              <div className="absolute w-48 h-48 border border-[#D9B675]/25 rounded-full pointer-events-none" />
              <div className="absolute w-36 h-36 border border-sky-400/20 rounded-full pointer-events-none" />

              {showSpriteSheet && activeTab === 'SPRITE_LAB' ? (
                <div className="space-y-2 z-10">
                  <img
                    src={spriteSheetUrl}
                    alt={`${selectedChar.name} Sprite Sheet`}
                    referrerPolicy="no-referrer"
                    className="pixelated mx-auto border border-[#323E60]"
                  />
                  <div className="text-[10px] font-mono text-slate-400">
                    5 States × 4 Frames (IDLE / ATTACK / SKILL / DAMAGE / VICTORY)
                  </div>
                </div>
              ) : (
                <div className="z-10">
                  <PixelSprite
                    character={selectedChar}
                    mode={activeTab === 'SPRITE_LAB' ? spriteMode : 'FULL_BODY'}
                    anim={activeTab === 'SPRITE_LAB' ? animState : 'IDLE'}
                    size={148}
                    customImageUrl={
                      activeTab === 'SPRITE_LAB' && spriteMode === 'BATTLE'
                        ? progress.customBattleImage
                        : progress.customFullBodyImage
                    }
                    className={!progress.unlocked ? 'grayscale contrast-75 opacity-75' : ''}
                  />
                </div>
              )}
            </div>

            {/* Bottom Pedestal Bar */}
            <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-[#0B0E1A]/90 border border-[#28314D] px-3 py-2 text-xs font-mono">
              <span className={`font-bold ${rc.text}`}>
                {selectedChar.rarity} · ★{progress.evolution}/5
              </span>
              <span className="text-slate-300">
                {progress.unlocked ? `Lv.${progress.level}/100` : 'LOCKED'}
              </span>
              <span className="text-violet-300">Eidolon E{progress.awakening}</span>
            </div>
          </div>
        </div>

        {/* Right: Tab Content Inspector (lg:col-span-6) */}
        <div className="lg:col-span-6 bg-[#0F1322] border border-[#2C3654] p-4 sm:p-5 flex flex-col justify-between space-y-4">
          {/* TAB 1: DETAILS (Attributes & Leveling) */}
          {activeTab === 'DETAILS' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#252D46] pb-2">
                <h3 className="text-sm font-bold text-[#FDE68A] tracking-wider uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  Character Attributes
                </h3>
                <span className="text-xs font-mono text-sky-300">EXP Pool: {save.expPool.toLocaleString()}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="bg-[#0A0D18] border border-[#242D47] p-2.5">
                  <div className="text-[10px] font-mono text-slate-400">HP</div>
                  <div className="text-base font-mono tabular-nums font-bold text-emerald-300">{stats.hp}</div>
                </div>
                <div className="bg-[#0A0D18] border border-[#242D47] p-2.5">
                  <div className="text-[10px] font-mono text-slate-400">ATK</div>
                  <div className="text-base font-mono tabular-nums font-bold text-rose-300">{stats.atk}</div>
                </div>
                <div className="bg-[#0A0D18] border border-[#242D47] p-2.5">
                  <div className="text-[10px] font-mono text-slate-400">DEF</div>
                  <div className="text-base font-mono tabular-nums font-bold text-sky-300">{stats.def}</div>
                </div>
                <div className="bg-[#0A0D18] border border-[#242D47] p-2.5">
                  <div className="text-[10px] font-mono text-slate-400">SPD</div>
                  <div className="text-base font-mono tabular-nums font-bold text-amber-300">{stats.spd}</div>
                </div>
              </div>

              <div className="bg-[#0B0E1A] border border-[#232B42] p-3 text-xs space-y-1">
                <div className="text-[#D9B675] font-semibold">{selectedChar.visualNotes}</div>
                <p className="text-slate-400 leading-relaxed">{selectedChar.lore}</p>
              </div>

              {progress.unlocked ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <button
                    disabled={progress.level >= 100 || save.expPool < nextLevelExp}
                    onClick={() => {
                      soundFx.tap();
                      onLevelUp(selectedChar.id, 1);
                    }}
                    className="min-h-[44px] px-3 py-2 bg-[#D9B675] hover:bg-[#FDE68A] disabled:bg-[#1B2033] disabled:text-slate-500 text-[#090B14] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    <span>Upgrade ({nextLevelExp} EXP)</span>
                  </button>

                  <button
                    disabled={progress.level >= 100 || save.expPool < nextLevelExp}
                    onClick={() => {
                      soundFx.tap();
                      onLevelUp(selectedChar.id, 5);
                    }}
                    className="min-h-[44px] px-3 py-2 bg-[#1A2138] hover:bg-[#232D4B] disabled:opacity-45 text-[#FDE68A] border border-[#D9B675]/40 font-bold text-xs cursor-pointer"
                  >
                    Level +5
                  </button>

                  <button
                    disabled={progress.evolution >= 5 || save.gold < evoCostGold}
                    onClick={() => {
                      soundFx.buff();
                      onEvolve(selectedChar.id);
                    }}
                    className="min-h-[44px] px-3 py-2 bg-[#1A2138] hover:bg-[#232D4B] disabled:opacity-45 text-sky-300 border border-sky-500/40 font-bold text-xs cursor-pointer"
                  >
                    Ascend ★{progress.evolution}/5 ({evoCostGold}G)
                  </button>
                </div>
              ) : (
                <div className="bg-[#0B0E1A] border border-[#262F48] p-4 text-xs text-slate-400 text-center">
                  ยังไม่ได้ปลดล็อก Rider นี้ — สุ่มได้จากหน้า SUMMON หรือกดปลดล็อกทดสอบด้านบน
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TRACES & CZN TACTICAL CARDS */}
          {activeTab === 'TRACES' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#252D46] pb-2">
                <h3 className="text-sm font-bold text-[#FDE68A] tracking-wider uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  Traces &amp; Chaos Cards
                </h3>
                {progress.unlocked && (
                  <button
                    disabled={progress.skillLevel >= 10 || save.gold < skillCostGold}
                    onClick={() => {
                      soundFx.buff();
                      onUpgradeSkill(selectedChar.id);
                    }}
                    className="min-h-[36px] px-3 py-1 bg-[#D9B675] hover:bg-[#FDE68A] disabled:opacity-45 text-[#090B14] font-bold text-xs cursor-pointer"
                  >
                    Upgrade Trace Lv.{progress.skillLevel}/10 ({skillCostGold}G)
                  </button>
                )}
              </div>

              {/* 4 CZN Tactical Cards + Unique / Chaos Epiphany Passive */}
              <div className="space-y-2 text-xs">
                <div className="bg-[#0B0E1A] border-l-4 border-slate-400 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-100 inline-flex items-center gap-1.5">
                      <Swords className="w-3.5 h-3.5 text-slate-300" />
                      <span>Basic · {selectedChar.basicSkill.name}</span>
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1B2238] text-sky-300 shrink-0">
                      +1 AP · +{selectedChar.basicSkill.energyGain ?? 25} Energy
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">{selectedChar.basicSkill.description}</p>
                </div>

                <div className="bg-[#0B0E1A] border-l-4 border-sky-400 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sky-300 inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      <span>Skill Lv.{progress.skillLevel} · {selectedChar.activeSkill.name}</span>
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#1B2238] text-emerald-300 shrink-0">
                      1 AP ·{' '}
                      {selectedChar.activeSkill.target.includes('TEAM')
                        ? '-25% Stress'
                        : `+${selectedChar.activeSkill.energyGain ?? 35} EN${
                            selectedChar.activeSkill.stressDelta ? ` · +${selectedChar.activeSkill.stressDelta}% Stress` : ''
                          }`}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-400">{selectedChar.activeSkill.description}</p>
                </div>

                {selectedChar.calmSkill && (
                  <div className="bg-[#0E0C1D] border-l-4 border-violet-400 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-violet-300 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Chaos Calm · {selectedChar.calmSkill.name}</span>
                      </span>
                      <span className="font-mono text-[10px] px-1.5 py-0.5 bg-violet-500/20 text-violet-200 shrink-0">
                        1 AP · -35% Stress
                      </span>
                    </div>
                    <p className="mt-1 text-slate-300">{selectedChar.calmSkill.description}</p>
                  </div>
                )}

                <div className="bg-gradient-to-r from-[#23192D] to-[#0B0E1A] border-l-4 border-amber-400 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" />
                      <span>Ego Burst · {selectedChar.ultimateSkill.name}</span>
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 bg-amber-500/20 text-amber-300 shrink-0">
                      0 AP · 100 Energy
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{selectedChar.ultimateSkill.description}</p>
                </div>

                {selectedChar.passiveSkill && (
                  <div className="bg-[#0E1E24] border border-teal-400/50 p-2.5 text-[11px] text-teal-100 flex items-start gap-2">
                    <Zap className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                    <span>
                      <strong>Passive · {selectedChar.passiveSkill.name}:</strong> {selectedChar.passiveSkill.description}
                    </span>
                  </div>
                )}

                <div className="bg-[#120F24] border border-violet-500/40 p-2.5 text-[11px] text-violet-200 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-violet-300 shrink-0" />
                  <span>
                    <strong>Chaos Epiphany System:</strong> เมื่อ Stress แตะ 100% มีโอกาส 70% เข้าสู่ Epiphany (+30% ATK &amp; +40 Energy)
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RELICS & GEAR (4 Slots) */}
          {activeTab === 'RELICS' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#252D46] pb-2">
                <h3 className="text-sm font-bold text-[#FDE68A] tracking-wider uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  Planar Gear &amp; Relics (4 Slots)
                </h3>
                <span className="text-xs font-mono text-slate-400">สวมใส่เพื่อเพิ่มสเตตัส</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {EQUIP_SLOTS.map(({ key, label }) => {
                  const equipped = stats.equipped.find((eq) => eq.slot === key);
                  return (
                    <button
                      key={key}
                      disabled={!progress.unlocked}
                      onClick={() => {
                        soundFx.tap();
                        setEquipPickerSlot(equipPickerSlot === key ? null : key);
                      }}
                      className={`min-h-[68px] p-3 text-left border transition-colors cursor-pointer disabled:opacity-50 ${
                        equipPickerSlot === key
                          ? 'border-[#FDE68A] bg-[#1C233D]'
                          : 'border-[#2A334F] bg-[#0B0E1A] hover:border-[#D9B675]/60'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-sky-300 uppercase">{label}</div>
                      <div className="text-xs font-bold text-[#F1EDE4] truncate mt-1">
                        {equipped ? equipped.name : '— Empty Slot —'}
                      </div>
                      {equipped && (
                        <div className="text-[10px] font-mono text-[#D9B675] mt-0.5">
                          {equipped.rarity} · +{equipped.atkBonus || equipped.hpBonus || equipped.defBonus} STAT
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {equipPickerSlot && (
                <div className="bg-[#0B0E1A] border border-[#D9B675]/50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#FDE68A] font-bold uppercase">Select {equipPickerSlot}</span>
                    {stats.equipped.some((e) => e.slot === equipPickerSlot) && (
                      <button
                        onClick={() => {
                          const cur = stats.equipped.find((e) => e.slot === equipPickerSlot);
                          if (cur) onEquipItem(cur.uid, null);
                        }}
                        className="text-rose-300 underline cursor-pointer"
                      >
                        ถอดอุปกรณ์
                      </button>
                    )}
                  </div>
                  {slotCandidates.length === 0 ? (
                    <div className="text-xs text-slate-400">ยังไม่มีไอเทมในช่องนี้ (รับเพิ่มจากการผ่านด่าน)</div>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {slotCandidates.map((item) => {
                        const isHere = item.equippedToCharId === selectedChar.id;
                        return (
                          <button
                            key={item.uid}
                            onClick={() => onEquipItem(item.uid, isHere ? null : selectedChar.id)}
                            className="w-full min-h-[44px] px-3 py-2 text-left text-xs bg-[#14192B] hover:bg-[#1E2640] border border-[#2D3856] flex items-center justify-between cursor-pointer"
                          >
                            <div>
                              <div className="font-semibold text-[#F1EDE4]">
                                {item.name} ({item.rarity})
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                +{item.atkBonus} ATK · +{item.hpBonus} HP · +{item.defBonus} DEF · +{item.spdBonus} SPD
                              </div>
                            </div>
                            <span className="text-[11px] text-[#D9B675] font-bold shrink-0 ml-2">
                              {isHere ? 'สวมใส่อยู่' : item.equippedToCharId ? 'ย้ายมาใส่' : 'สวมใส่'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: EIDOLONS / AWAKENING */}
          {activeTab === 'EIDOLONS' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#252D46] pb-2">
                <h3 className="text-sm font-bold text-[#FDE68A] tracking-wider uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  Eidolon Resonance (Awakening)
                </h3>
                <span className="text-xs font-mono text-violet-300">
                  Shards: {progress.shards}/{awakenShardCost}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5].map((tier) => {
                  const active = progress.awakening >= tier;
                  return (
                    <div
                      key={tier}
                      className={`p-3 border text-center ${
                        active
                          ? 'bg-violet-950/60 border-violet-400 text-violet-200'
                          : 'bg-[#0B0E1A] border-[#252D46] text-slate-500'
                      }`}
                    >
                      <Star className={`w-5 h-5 mx-auto ${active ? 'fill-violet-300 text-violet-200' : ''}`} />
                      <div className="text-xs font-mono font-bold mt-1">E{tier}</div>
                      <div className="text-[9px] mt-0.5">+8% ALL</div>
                    </div>
                  );
                })}
              </div>

              {selectedChar.eidolonNotes && selectedChar.eidolonNotes.length > 0 && (
                <div className="bg-[#0B0E1A] border border-[#232B42] p-3 space-y-1 text-[11px]">
                  {selectedChar.eidolonNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className={progress.awakening >= idx + 1 ? 'text-violet-200' : 'text-slate-400'}
                    >
                      {note}
                    </div>
                  ))}
                </div>
              )}

              <button
                disabled={!progress.unlocked || progress.awakening >= 5 || progress.shards < awakenShardCost}
                onClick={() => {
                  soundFx.ultimate();
                  onAwaken(selectedChar.id);
                }}
                className="min-h-[46px] w-full px-4 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-45 text-white font-bold text-xs cursor-pointer"
              >
                {progress.awakening >= 5
                  ? 'MAX EIDOLON REACHED'
                  : `Activate Eidolon E${progress.awakening + 1} (${progress.shards}/${awakenShardCost} Shards)`}
              </button>
            </div>
          )}

          {/* TAB 5: 5-STATE ANIMATION LAB & CUSTOM SPRITE UPLOAD */}
          {activeTab === 'SPRITE_LAB' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252D46] pb-2">
                <h3 className="text-sm font-bold text-[#FDE68A] tracking-wider uppercase" style={{ fontFamily: 'var(--font-display)' }}>
                  5-State Animation Lab
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      soundFx.tap();
                      setSpriteMode('BATTLE');
                      setShowSpriteSheet(false);
                    }}
                    className={`min-h-[34px] px-2.5 text-xs font-bold cursor-pointer ${
                      spriteMode === 'BATTLE' && !showSpriteSheet
                        ? 'bg-[#D9B675] text-[#090B14]'
                        : 'bg-[#14192B] text-slate-300'
                    }`}
                  >
                    Battle
                  </button>
                  <button
                    onClick={() => {
                      soundFx.tap();
                      setSpriteMode('FULL_BODY');
                      setShowSpriteSheet(false);
                    }}
                    className={`min-h-[34px] px-2.5 text-xs font-bold cursor-pointer ${
                      spriteMode === 'FULL_BODY' && !showSpriteSheet
                        ? 'bg-[#D9B675] text-[#090B14]'
                        : 'bg-[#14192B] text-slate-300'
                    }`}
                  >
                    Full Body
                  </button>
                  <button
                    onClick={() => {
                      soundFx.tap();
                      setShowSpriteSheet((v) => !v);
                    }}
                    className={`min-h-[34px] px-2.5 text-xs font-bold border cursor-pointer ${
                      showSpriteSheet
                        ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                        : 'bg-[#14192B] border-[#2C3552] text-slate-300'
                    }`}
                  >
                    Sprite Sheet
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {ANIM_STATES.map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      soundFx.tap();
                      setSpriteMode('BATTLE');
                      setShowSpriteSheet(false);
                      setAnimState(st);
                    }}
                    className={`min-h-[40px] px-1 text-[11px] font-mono font-semibold border transition-colors cursor-pointer truncate ${
                      animState === st && spriteMode === 'BATTLE' && !showSpriteSheet
                        ? 'bg-[#D9B675] text-[#090B14] border-[#FDE68A]'
                        : 'bg-[#0B0E1A] text-slate-300 border-[#28314D] hover:border-[#D9B675]/50'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 py-1.5 text-xs bg-[#171C2E] hover:bg-[#222A44] text-slate-200 border border-[#344061] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-[#D9B675]" />
                  <span>แนบภาพอ้างอิง ({spriteMode === 'FULL_BODY' ? 'Full Body' : 'Battle'})</span>
                </button>

                {(progress.customFullBodyImage || progress.customBattleImage) && (
                  <button
                    onClick={() => onUploadCustomSprite(selectedChar.id, spriteMode, undefined)}
                    className="min-h-[40px] px-3 py-1.5 text-xs text-rose-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>คืนค่า Pixel Sprite</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
