import React, { useEffect, useState } from 'react';
import { Backpack, Gift, LogOut, MoreHorizontal, Plus, RotateCcw, Shield, Smartphone, Sparkles, Swords, Unlock, Users, Volume2, VolumeX, X } from 'lucide-react';
import { BattleView } from './components/BattleView';
import { HeroesView } from './components/HeroesView';
import { InventoryView } from './components/InventoryView';
import { SummonView } from './components/SummonView';
import { TeamView } from './components/TeamView';
import { TitleScreen } from './components/TitleScreen';
import { CHARACTERS } from './data/characters';
import { EquipmentItem, GachaRates, PlayerSaveState, SpriteMode, WishBannerId } from './types/game';
import {
  calculateIdleRewards,
  computeHeroStats,
  createInitialSaveState,
  expNeededForLevel,
  loadSaveState,
  persistSaveState,
  rollGachaPull,
} from './utils/gameLogic';
import { soundFx } from './utils/soundFx';

type GamePanel = 'BATTLE' | 'HEROES' | 'TEAM' | 'INVENTORY' | 'SUMMON';

const DOCK_ITEMS: Array<{
  id: GamePanel;
  label: string;
  bg: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'BATTLE', label: 'PLAY', bg: 'bg-gradient-to-b from-orange-500 to-red-700', icon: Swords },
  { id: 'HEROES', label: 'HEROES', bg: 'bg-gradient-to-b from-indigo-500 to-indigo-800', icon: Shield },
  { id: 'TEAM', label: 'TEAM', bg: 'bg-gradient-to-b from-emerald-500 to-teal-800', icon: Users },
  { id: 'INVENTORY', label: 'BAG', bg: 'bg-gradient-to-b from-amber-600 to-stone-800', icon: Backpack },
  { id: 'SUMMON', label: 'SUMMON', bg: 'bg-gradient-to-b from-pink-500 to-rose-800', icon: Sparkles },
];

export default function App() {
  const [save, setSave] = useState<PlayerSaveState>(() => loadSaveState());
  const [screen, setScreen] = useState<'TITLE' | 'GAME'>('TITLE');
  const [activePanel, setActivePanel] = useState<GamePanel>('BATTLE');
  const [showMoreModal, setShowMoreModal] = useState(false);
  const [showMoreGuide, setShowMoreGuide] = useState(false);
  const [confirmResetMore, setConfirmResetMore] = useState(false);
  const [idleNotice, setIdleNotice] = useState<string | null>(null);

  useEffect(() => {
    persistSaveState(save);
    soundFx.enabled = save.soundEnabled;
  }, [save]);

  const handleOpenPanel = (panel: GamePanel) => {
    soundFx.tap();
    setShowMoreModal(false);
    setActivePanel(panel);
  };

  const handleClaimIdle = () => {
    const reward = calculateIdleRewards(save.lastIdleClaimAt, save.clearedStages.length);
    soundFx.buff();
    setSave((prev) => ({
      ...prev,
      gold: prev.gold + reward.gold,
      expPool: prev.expPool + reward.exp,
      lastIdleClaimAt: Date.now(),
    }));
    setIdleNotice(`+${reward.gold.toLocaleString()} Gold · +${reward.exp.toLocaleString()} EXP`);
    window.setTimeout(() => setIdleNotice(null), 2800);
  };

  const handleLevelUp = (charId: string, levels: number) => {
    setSave((prev) => {
      const hero = prev.heroes[charId];
      if (!hero || !hero.unlocked) return prev;
      let curLvl = hero.level;
      let pool = prev.expPool;
      for (let i = 0; i < levels; i++) {
        if (curLvl >= 100) break;
        const need = expNeededForLevel(curLvl);
        if (pool < need) break;
        pool -= need;
        curLvl += 1;
      }
      if (curLvl === hero.level) return prev;
      return {
        ...prev,
        expPool: pool,
        heroes: {
          ...prev.heroes,
          [charId]: { ...hero, level: curLvl },
        },
      };
    });
  };

  const handleEvolve = (charId: string) => {
    setSave((prev) => {
      const hero = prev.heroes[charId];
      if (!hero || hero.evolution >= 5) return prev;
      const cost = (hero.evolution + 1) * 600;
      if (prev.gold < cost) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        heroes: {
          ...prev.heroes,
          [charId]: { ...hero, evolution: hero.evolution + 1 },
        },
      };
    });
  };

  const handleUpgradeSkill = (charId: string) => {
    setSave((prev) => {
      const hero = prev.heroes[charId];
      if (!hero || hero.skillLevel >= 10) return prev;
      const cost = hero.skillLevel * 350;
      if (prev.gold < cost) return prev;
      return {
        ...prev,
        gold: prev.gold - cost,
        heroes: {
          ...prev.heroes,
          [charId]: { ...hero, skillLevel: hero.skillLevel + 1 },
        },
      };
    });
  };

  const handleAwaken = (charId: string) => {
    setSave((prev) => {
      const hero = prev.heroes[charId];
      if (!hero || hero.awakening >= 5) return prev;
      const shardCost = (hero.awakening + 1) * 20;
      if (hero.shards < shardCost) return prev;
      return {
        ...prev,
        heroes: {
          ...prev.heroes,
          [charId]: {
            ...hero,
            shards: hero.shards - shardCost,
            awakening: hero.awakening + 1,
          },
        },
      };
    });
  };

  const handleEquipItem = (itemUid: string, charId: string | null) => {
    setSave((prev) => {
      const targetItem = prev.inventory.find((i) => i.uid === itemUid);
      if (!targetItem) return prev;
      const nextInventory = prev.inventory.map((item) => {
        if (item.uid === itemUid) {
          return { ...item, equippedToCharId: charId };
        }
        if (charId && item.equippedToCharId === charId && item.slot === targetItem.slot) {
          return { ...item, equippedToCharId: null };
        }
        return item;
      });
      return { ...prev, inventory: nextInventory };
    });
  };

  const handleDismantleItem = (itemUid: string) => {
    setSave((prev) => {
      const target = prev.inventory.find((i) => i.uid === itemUid);
      if (!target || target.equippedToCharId) return prev;
      const goldGain =
        target.rarity === 'UR' ? 500 : target.rarity === 'SSR' ? 300 : target.rarity === 'SR' ? 160 : 80;
      return {
        ...prev,
        gold: prev.gold + goldGain,
        inventory: prev.inventory.filter((i) => i.uid !== itemUid),
      };
    });
  };

  const handleUploadCustomSprite = (charId: string, mode: SpriteMode, dataUrl: string | undefined) => {
    setSave((prev) => {
      const hero = prev.heroes[charId];
      if (!hero) return prev;
      return {
        ...prev,
        heroes: {
          ...prev.heroes,
          [charId]: {
            ...hero,
            ...(mode === 'FULL_BODY'
              ? { customFullBodyImage: dataUrl }
              : { customBattleImage: dataUrl }),
          },
        },
      };
    });
  };

  const handleUnlockAllTest = () => {
    setSave((prev) => {
      const nextHeroes = { ...prev.heroes };
      CHARACTERS.forEach((c) => {
        nextHeroes[c.id] = {
          ...(nextHeroes[c.id] || {
            charId: c.id,
            level: 1,
            exp: 0,
            evolution: 0,
            skillLevel: 1,
            awakening: 0,
            shards: 0,
          }),
          unlocked: true,
        };
      });
      return {
        ...prev,
        heroes: nextHeroes,
        tutorialStep: prev.tutorialStep === 'NEED_SUMMON' ? 'NEED_TEAM' : prev.tutorialStep,
      };
    });
  };

  const handleAutoAssignBestTeam = () => {
    setSave((prev) => {
      const unlocked = CHARACTERS.filter((c) => prev.heroes[c.id]?.unlocked);
      if (unlocked.length === 0) return prev;
      const sorted = [...unlocked].sort((a, b) => {
        const pa = computeHeroStats(a, prev.heroes[a.id], prev.inventory).power;
        const pb = computeHeroStats(b, prev.heroes[b.id], prev.inventory).power;
        return pb - pa;
      });
      const bestTeam: (string | null)[] = [
        sorted[0]?.id || null,
        sorted[1]?.id || null,
        sorted[2]?.id || null,
      ];
      return {
        ...prev,
        teamIds: bestTeam,
        tutorialStep: 'DONE',
      };
    });
    setActivePanel('BATTLE');
  };

  const handleBattleVictory = (payload: {
    stageId: string;
    exp: number;
    gold: number;
    gems: number;
    droppedItem: EquipmentItem | null;
  }) => {
    setSave((prev) => ({
      ...prev,
      expPool: prev.expPool + payload.exp,
      gold: prev.gold + payload.gold,
      gems: prev.gems + payload.gems,
      totalBattlesWon: prev.totalBattlesWon + 1,
      clearedStages: prev.clearedStages.includes(payload.stageId)
        ? prev.clearedStages
        : [...prev.clearedStages, payload.stageId],
      inventory: payload.droppedItem ? [payload.droppedItem, ...prev.inventory] : prev.inventory,
    }));
  };

  const handleSummon = (count: 1 | 10, bannerId: WishBannerId) => {
    const cost = count === 1 ? 160 : 1600;
    if (save.gems < cost) return null;

    const {
      results,
      nextEventPity5,
      nextEventPity4,
      nextEventGuaranteed5,
      nextEventGuaranteed4,
      nextStandardPity5,
      nextStandardPity4,
      totalStarglitterGained,
      historyEntries,
    } = rollGachaPull(count, bannerId, save);

    setSave((prev) => {
      const nextHeroes = { ...prev.heroes };
      results.forEach((r) => {
        const cur = nextHeroes[r.char.id] || {
          charId: r.char.id,
          unlocked: false,
          level: 1,
          exp: 0,
          evolution: 0,
          skillLevel: 1,
          awakening: 0,
          shards: 0,
        };
        nextHeroes[r.char.id] = {
          ...cur,
          unlocked: true,
          shards: cur.shards + r.shardsGained,
        };
      });

      const nextHasTeam = prev.teamIds.some((id) => id && nextHeroes[id]?.unlocked);
      return {
        ...prev,
        gems: prev.gems - cost,
        starglitter: (prev.starglitter || 0) + totalStarglitterGained,
        pityCounter: bannerId === 'STANDARD' ? nextStandardPity4 : nextEventPity4,
        urPityCounter: bannerId === 'STANDARD' ? nextStandardPity5 : nextEventPity5,
        eventPity5: nextEventPity5,
        eventPity4: nextEventPity4,
        eventGuaranteed5: nextEventGuaranteed5,
        eventGuaranteed4: nextEventGuaranteed4,
        standardPity5: nextStandardPity5,
        standardPity4: nextStandardPity4,
        heroes: nextHeroes,
        summonHistory: [...historyEntries, ...prev.summonHistory].slice(0, 80),
        tutorialStep: prev.tutorialStep === 'NEED_SUMMON' ? (nextHasTeam ? 'DONE' : 'NEED_TEAM') : prev.tutorialStep,
      };
    });

    return results;
  };

  const handleExchangeStarglitter = () => {
    setSave((prev) => {
      if ((prev.starglitter || 0) < 5) return prev;
      return {
        ...prev,
        starglitter: prev.starglitter - 5,
        gems: prev.gems + 160,
      };
    });
  };

  const handleConfirmRates = (rates: GachaRates) => {
    setSave((prev) => ({
      ...prev,
      gachaRates: rates,
      ratesConfirmed: true,
    }));
  };

  const handleResetSave = () => {
    const fresh = createInitialSaveState();
    setSave(fresh);
    persistSaveState(fresh);
  };

  if (screen === 'TITLE') {
    return (
      <TitleScreen
        save={save}
        onStartGame={() => {
          setActivePanel('BATTLE');
          setScreen('GAME');
        }}
        onToggleSound={() => setSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
        onResetSave={handleResetSave}
      />
    );
  }

  const commanderLevel = 1 + Math.floor(save.totalBattlesWon / 2);
  const expPct = Math.min(100, Math.round((save.expPool % 1000) / 10));
  const isOverlayOpen = activePanel !== 'BATTLE' || showMoreModal;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090B10] text-[#F1EDE4]">
      {/* LIVE FULL-SCREEN BATTLE ARENA */}
      <BattleView
        save={save}
        isOverlayOpen={isOverlayOpen}
        onSelectStage={(stageId) => setSave((prev) => ({ ...prev, selectedStageId: stageId }))}
        onBattleVictory={handleBattleVictory}
        onGoToTeam={() => handleOpenPanel('TEAM')}
        onGoToSummon={() => handleOpenPanel('SUMMON')}
        onAutoAssignTeam={handleAutoAssignBestTeam}
        onOpenMore={() => {
          setShowMoreGuide(false);
          setConfirmResetMore(false);
          setShowMoreModal(true);
        }}
      />

      {/* FULL-WIDTH PROPORTIONAL TOP HUD BAR (Never overlaps Stage Plaque or Controls) */}
      <header className="fixed top-0 left-0 right-0 z-30 h-14 bg-[#0C0E18]/92 border-b-2 border-[#06070C] px-2.5 sm:px-4 flex items-center justify-between gap-2 pt-safe">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            onClick={() => {
              soundFx.tap();
              setScreen('TITLE');
            }}
            title="Back to Title Screen"
            className="min-h-[36px] px-2.5 bg-[#1B1836] hover:bg-[#26224C] text-slate-200 pixel-btn flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden md:inline">TITLE</span>
          </button>

          <div className="bg-[#1B1836] pixel-frame px-2.5 py-1 flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono font-bold text-amber-300">LV {commanderLevel}</span>
            <div className="w-14 sm:w-24 h-2.5 bg-[#090B10] border border-black overflow-hidden">
              <div className="h-full bg-violet-500" style={{ width: `${expPct}%` }} />
            </div>
            <span className="hidden lg:inline text-[10px] font-mono tabular-nums text-slate-300">
              {save.expPool.toLocaleString()} EXP
            </span>
          </div>

          <button
            onClick={() => setSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
            aria-label={save.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-h-[36px] min-w-[36px] bg-[#1B1836] text-slate-200 pixel-btn flex items-center justify-center cursor-pointer shrink-0"
          >
            {save.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={handleClaimIdle}
            title="Claim Idle Chest Rewards"
            className="min-h-[36px] px-2.5 bg-[#1B1836] hover:bg-[#26214D] text-amber-300 pixel-btn flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CHEST</span>
          </button>

          <div className="bg-[#1B1836] pixel-frame px-2.5 py-1 flex items-center gap-1 text-xs font-mono tabular-nums">
            <span className="text-amber-300 font-bold">{save.gold.toLocaleString()}</span>
            <span className="text-slate-400 text-[10px]">G</span>
          </div>

          <div className="bg-[#1B1836] pixel-frame pl-2.5 pr-1 py-0.5 flex items-center gap-1.5 text-xs font-mono tabular-nums">
            <span className="text-sky-300 font-bold">{save.gems.toLocaleString()}</span>
            <span className="text-slate-400 text-[10px]">GEM</span>
            <button
              onClick={() => handleOpenPanel('SUMMON')}
              aria-label="Open Summon"
              className="w-6 h-6 bg-emerald-600 hover:bg-emerald-500 text-white pixel-btn flex items-center justify-center cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Idle Claim Toast */}
      {idleNotice && (
        <div className="fixed top-16 right-4 z-50 bg-emerald-950/95 border-2 border-emerald-400 px-3.5 py-2 text-xs font-mono font-bold text-emerald-200 shadow-xl">
          Idle Chest: {idleNotice}
        </div>
      )}

      {/* FLOATING LEFT VERTICAL PIXEL DOCK (sm+, cleanly below Top Header Bar) */}
      <aside className="hidden sm:flex fixed left-2.5 top-[66px] z-30 flex-col gap-1.5">
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePanel === item.id;
          const tutorialStepBadge =
            (save.tutorialStep === 'NEED_SUMMON' && item.id === 'SUMMON')
              ? '1'
              : (save.tutorialStep === 'NEED_TEAM' && item.id === 'TEAM')
                ? '2'
                : null;
          return (
            <button
              key={item.id}
              onClick={() => handleOpenPanel(item.id)}
              className={`relative w-[58px] min-h-[54px] p-1 flex flex-col items-center justify-center gap-1 pixel-btn cursor-pointer ${
                item.bg
              } ${
                isActive
                  ? 'ring-2 ring-amber-300 scale-[1.03]'
                  : tutorialStepBadge
                    ? 'ring-2 ring-yellow-300 animate-pulse'
                    : 'opacity-90 hover:opacity-100'
              }`}
            >
              {tutorialStepBadge && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-amber-400 text-[#090A0F] border border-black font-mono font-bold text-[10px] flex items-center justify-center">
                  {tutorialStepBadge}
                </span>
              )}
              <Icon className="w-4 h-4 text-white drop-shadow-[0_2px_0_#000]" />
              <span
                className="text-[9px] font-bold text-white tracking-tight drop-shadow-[0_1px_0_#000] whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </aside>

      {/* OVERLAY GAME WINDOWS (HEROES / TEAM / BAG / SUMMON) */}
      {activePanel !== 'BATTLE' && (
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 pt-16 sm:p-5 sm:pt-16 sm:pl-20">
          <div className="w-full max-w-6xl max-h-[calc(100dvh-5rem)] bg-[#10131E] pixel-frame-gold flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 bg-[#191636] border-b-2 border-[#090A0F] flex items-center justify-between">
              <span
                className="text-sm sm:text-base font-bold text-amber-300 tracking-wider"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {activePanel === 'INVENTORY' ? 'BAG & ARMORY' : activePanel}
              </span>
              <button
                onClick={() => handleOpenPanel('BATTLE')}
                className="min-h-[40px] px-3 py-1 bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>กลับหน้าสู้</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5">
              {activePanel === 'HEROES' && (
                <HeroesView
                  save={save}
                  onLevelUp={handleLevelUp}
                  onEvolve={handleEvolve}
                  onUpgradeSkill={handleUpgradeSkill}
                  onAwaken={handleAwaken}
                  onEquipItem={handleEquipItem}
                  onUploadCustomSprite={handleUploadCustomSprite}
                  onUnlockAllTest={handleUnlockAllTest}
                />
              )}

              {activePanel === 'TEAM' && (
                <TeamView
                  save={save}
                  onUpdateTeam={(nextTeam) =>
                    setSave((prev) => ({
                      ...prev,
                      teamIds: nextTeam,
                      tutorialStep: nextTeam.some(Boolean) ? 'DONE' : prev.tutorialStep,
                    }))
                  }
                  onStartBattle={() => handleOpenPanel('BATTLE')}
                />
              )}

              {activePanel === 'SUMMON' && (
                <SummonView
                  save={save}
                  tutorialStep={save.tutorialStep}
                  onSummon={handleSummon}
                  onExchangeStarglitter={handleExchangeStarglitter}
                  onConfirmRates={handleConfirmRates}
                  onGrantTestGems={() => setSave((prev) => ({ ...prev, gems: prev.gems + 1600 }))}
                  onGoToTeam={() => handleOpenPanel('TEAM')}
                />
              )}

              {activePanel === 'INVENTORY' && (
                <InventoryView
                  save={save}
                  onEquipItem={handleEquipItem}
                  onDismantleItem={handleDismantleItem}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* MORE MENU MODAL (Opened from bottom-right MORE button) */}
      {showMoreModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#121424] pixel-frame-gold overflow-hidden">
            <div className="px-4 py-3 bg-[#191636] border-b-2 border-[#090A0F] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MoreHorizontal className="w-4 h-4 text-sky-300" />
                <span
                  className="text-sm font-bold text-amber-300 tracking-wider"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  MORE MENU
                </span>
              </div>
              <button
                onClick={() => {
                  soundFx.tap();
                  setShowMoreModal(false);
                }}
                className="min-h-[36px] px-3 bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold pixel-btn inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>ปิด</span>
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              <button
                onClick={() => handleOpenPanel('SUMMON')}
                className="w-full min-h-[46px] px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-[#090A0F] font-bold text-sm pixel-btn flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Gacha Summon (สุ่มตัวละคร)</span>
                </span>
                <span className="font-mono text-xs">{save.gems.toLocaleString()} GEM</span>
              </button>

              <button
                onClick={() => {
                  handleClaimIdle();
                  setShowMoreModal(false);
                }}
                className="w-full min-h-[44px] px-4 py-2 bg-[#1D243B] hover:bg-[#27314F] text-amber-300 text-xs font-bold pixel-btn flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Gift className="w-4 h-4" />
                  <span>Idle Chest (รับทอง & EXP สะสม)</span>
                </span>
                <span className="font-mono text-slate-300">CLAIM</span>
              </button>

              <button
                onClick={() => {
                  soundFx.buff();
                  handleUnlockAllTest();
                  setIdleNotice(`ปลดล็อก Rider ครบทั้ง ${CHARACTERS.length} ตัวแล้ว!`);
                  window.setTimeout(() => setIdleNotice(null), 2600);
                  setShowMoreModal(false);
                }}
                className="w-full min-h-[44px] px-4 py-2 bg-[#1D243B] hover:bg-[#27314F] text-sky-300 text-xs font-bold pixel-btn flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Unlock className="w-4 h-4" />
                  <span>ปลดล็อกครบ {CHARACTERS.length} Rider (โหมดทดสอบ)</span>
                </span>
                <span className="font-mono text-slate-300">DEV</span>
              </button>

              <button
                onClick={() => {
                  soundFx.tap();
                  setShowMoreGuide((v) => !v);
                }}
                className="w-full min-h-[44px] px-4 py-2 bg-[#1D243B] hover:bg-[#27314F] text-slate-200 text-xs font-bold pixel-btn flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-300" />
                  <span>วิธีเล่นเต็มจอบน iPad / iPhone Safari</span>
                </span>
                <span className="font-mono text-slate-400">{showMoreGuide ? 'HIDE' : 'VIEW'}</span>
              </button>

              {showMoreGuide && (
                <div className="bg-[#0B0D16] border border-[#2A334D] p-3 text-xs text-slate-300 space-y-1 leading-relaxed">
                  <p>• เปิดผ่าน Safari แล้วกดปุ่ม Share → เลือก <strong className="text-amber-300">Add to Home Screen</strong></p>
                  <p>• ข้อมูลเซฟเกมจะถูกเก็บในเครื่องอัตโนมัติ (Local Save) เล่นต่อได้ทันทีทุกเมื่อ</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#252C42]">
                <button
                  onClick={() => {
                    soundFx.tap();
                    setShowMoreModal(false);
                    setScreen('TITLE');
                  }}
                  className="min-h-[42px] px-3 py-2 bg-[#23273A] hover:bg-[#2E344D] text-slate-200 text-xs font-bold pixel-btn inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-amber-300" />
                  <span>หน้าไตเติ้ล</span>
                </button>

                {!confirmResetMore ? (
                  <button
                    onClick={() => {
                      soundFx.tap();
                      setConfirmResetMore(true);
                    }}
                    className="min-h-[42px] px-3 py-2 bg-rose-950/80 hover:bg-rose-900 text-rose-200 text-xs font-bold pixel-btn inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>รีเซ็ตเซฟใหม่</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      soundFx.tap();
                      handleResetSave();
                      setConfirmResetMore(false);
                      setShowMoreModal(false);
                      setActivePanel('BATTLE');
                    }}
                    className="min-h-[42px] px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold pixel-btn cursor-pointer"
                  >
                    ยืนยันเริ่มเกมใหม่!
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM PIXEL DOCK (< 640px) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0E1017]/95 border-t-2 border-[#07080D] pb-safe">
        <div className="grid grid-cols-5 gap-1 p-1">
          {DOCK_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePanel === item.id;
            const tutorialStepBadge =
              (save.tutorialStep === 'NEED_SUMMON' && item.id === 'SUMMON')
                ? '1'
                : (save.tutorialStep === 'NEED_TEAM' && item.id === 'TEAM')
                  ? '2'
                  : null;
            return (
              <button
                key={item.id}
                onClick={() => handleOpenPanel(item.id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 pixel-btn ${
                  item.bg
                } ${
                  isActive
                    ? 'ring-2 ring-amber-300'
                    : tutorialStepBadge
                      ? 'ring-2 ring-yellow-300 animate-pulse'
                      : 'opacity-85'
                }`}
              >
                {tutorialStepBadge && (
                  <span className="absolute -top-1 right-0.5 w-4 h-4 bg-amber-400 text-[#090A0F] border border-black font-mono font-bold text-[9px] flex items-center justify-center">
                    {tutorialStepBadge}
                  </span>
                )}
                <Icon className="w-4 h-4 text-white" />
                <span className="text-[8px] font-bold text-white whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
