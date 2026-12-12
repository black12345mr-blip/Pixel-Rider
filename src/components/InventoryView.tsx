import React, { useMemo, useState } from 'react';
import { Coins, Crown, Gem, HardHat, Package, Shield, Sparkles, Sword } from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS } from '../data/characters';
import { EquipSlot, PlayerSaveState } from '../types/game';
import { RARITY_COLORS } from '../utils/gameLogic';
import { soundFx } from '../utils/soundFx';

interface InventoryViewProps {
  save: PlayerSaveState;
  onEquipItem: (itemUid: string, charId: string | null) => void;
  onDismantleItem: (itemUid: string) => void;
}

type BagTab = 'ALL' | EquipSlot | 'SHARDS';

function SlotIcon({ slot, className = 'w-5 h-5' }: { slot: EquipSlot; className?: string }) {
  if (slot === 'weapon') return <Sword className={className} />;
  if (slot === 'armor') return <Shield className={className} />;
  if (slot === 'helm') return <HardHat className={className} />;
  return <Crown className={className} />;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  save,
  onEquipItem,
  onDismantleItem,
}) => {
  const [activeTab, setActiveTab] = useState<BagTab>('ALL');
  const [selectedUid, setSelectedUid] = useState<string | null>(save.inventory[0]?.uid || null);

  const unlockedHeroes = useMemo(
    () => CHARACTERS.filter((c) => save.heroes[c.id]?.unlocked),
    [save.heroes]
  );

  const filteredItems = useMemo(() => {
    if (activeTab === 'ALL') return save.inventory;
    if (activeTab === 'SHARDS') return [];
    return save.inventory.filter((i) => i.slot === activeTab);
  }, [save.inventory, activeTab]);

  const selectedItem =
    filteredItems.find((i) => i.uid === selectedUid) || filteredItems[0] || null;

  const totalShards = useMemo(
    () => Object.values(save.heroes).reduce((sum, h) => sum + h.shards, 0),
    [save.heroes]
  );

  const shardEntries = useMemo(
    () => Object.values(save.heroes).filter((h) => h.shards > 0),
    [save.heroes]
  );

  return (
    <div className="space-y-4">
      {/* HSR INVENTORY TOP HEADER */}
      <section className="bg-[#0B0E1A]/95 border border-[#D9B675]/45 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-mono tracking-widest text-[#D9B675] uppercase">
            STELLAR RELICS &amp; CHAOS CURIOS
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-[#F1EDE4]" style={{ fontFamily: 'var(--font-display)' }}>
            INVENTORY
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <div className="bg-[#12172B] border border-[#2C3654] px-3 py-1.5">
            <span className="text-slate-400 mr-1.5">CREDITS</span>
            <strong className="text-[#FDE68A]">{save.gold.toLocaleString()}</strong>
          </div>
          <div className="bg-[#12172B] border border-[#2C3654] px-3 py-1.5">
            <span className="text-slate-400 mr-1.5">EXP</span>
            <strong className="text-sky-300">{save.expPool.toLocaleString()}</strong>
          </div>
          <div className="bg-[#12172B] border border-[#2C3654] px-3 py-1.5">
            <span className="text-slate-400 mr-1.5">✦ GLITTER</span>
            <strong className="text-amber-300">{save.starglitter || 0}</strong>
          </div>
          <div className="bg-[#12172B] border border-[#2C3654] px-3 py-1.5">
            <span className="text-slate-400 mr-1.5">SHARDS</span>
            <strong className="text-violet-300">{totalShards}</strong>
          </div>
        </div>
      </section>

      {/* HSR HORIZONTAL CATEGORY TABS */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#0B0E1A] p-1.5 border border-[#28314D]">
        {(['ALL', 'weapon', 'armor', 'helm', 'relic', 'SHARDS'] as BagTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              soundFx.tap();
              setActiveTab(tab);
            }}
            className={`min-h-[38px] px-3.5 py-1 text-xs font-mono font-bold uppercase cursor-pointer whitespace-nowrap transition-colors ${
              activeTab === tab
                ? 'bg-[#D9B675] text-[#090B14]'
                : 'text-slate-300 hover:bg-[#171E35]'
            }`}
          >
            {tab === 'ALL'
              ? `All (${save.inventory.length})`
              : tab === 'SHARDS'
                ? `Eidolon Shards (${shardEntries.length})`
                : tab}
          </button>
        ))}
      </div>

      {/* SHARDS VIEW OR HSR 2-PANE GRID + INSPECTOR */}
      {activeTab === 'SHARDS' ? (
        <section className="bg-[#0B0E1A] border border-[#28314D] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#222B45] pb-2">
            <h2 className="text-sm font-bold text-[#FDE68A] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-300" />
              <span>Awakening / Eidolon Shards</span>
            </h2>
            <span className="text-xs font-mono text-slate-400">ได้รับเมื่อสุ่มได้ตัวซ้ำ</span>
          </div>

          {shardEntries.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              ยังไม่มี Shards สะสม — สุ่มกาชาเพิ่มเติมเพื่อปลดล็อก Eidolon
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {shardEntries.map((h) => {
                const c = CHARACTER_MAP[h.charId];
                const rc = c ? RARITY_COLORS[c.rarity] : RARITY_COLORS.R;
                return (
                  <div
                    key={h.charId}
                    className={`bg-[#111629] border ${rc.border} p-3 flex flex-col items-center text-center gap-1`}
                  >
                    <Gem className={`w-6 h-6 ${rc.text}`} />
                    <div className="text-xs font-bold text-[#F1EDE4] truncate w-full">{c?.name}</div>
                    <div className="text-xs font-mono font-bold text-violet-300">×{h.shards}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Cols: HSR Relic/Item Tile Grid */}
          <div className="lg:col-span-7 bg-[#0B0E1A] border border-[#28314D] p-3.5 sm:p-4">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <Package className="w-7 h-7 mx-auto mb-2 text-slate-500" />
                ยังไม่มีไอเทมในหมวดนี้ — เล่นด่าน BATTLE เพื่อดรอป Relics เพิ่ม!
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                {filteredItems.map((item) => {
                  const rc = RARITY_COLORS[item.rarity];
                  const isSel = selectedItem?.uid === item.uid;
                  const equippedChar = item.equippedToCharId ? CHARACTER_MAP[item.equippedToCharId] : null;
                  const rarityBar =
                    item.rarity === 'UR'
                      ? 'bg-rose-500'
                      : item.rarity === 'SSR'
                        ? 'bg-amber-400'
                        : item.rarity === 'SR'
                          ? 'bg-violet-400'
                          : 'bg-sky-400';

                  return (
                    <button
                      key={item.uid}
                      onClick={() => {
                        soundFx.tap();
                        setSelectedUid(item.uid);
                      }}
                      className={`relative p-2.5 border text-center transition-all cursor-pointer flex flex-col items-center justify-between min-h-[96px] ${
                        isSel
                          ? 'border-[#FDE68A] bg-[#1D2440] ring-1 ring-[#D9B675]'
                          : `${rc.border} bg-[#111526] hover:bg-[#171D35]`
                      }`}
                    >
                      <div className="w-full flex items-center justify-between text-[9px] font-mono">
                        <span className={`font-bold ${rc.text}`}>{item.rarity}</span>
                        {equippedChar && (
                          <span className="bg-emerald-500/20 text-emerald-300 px-1 border border-emerald-500/40 font-bold">
                            E
                          </span>
                        )}
                      </div>

                      <SlotIcon slot={item.slot} className={`w-6 h-6 my-1 ${rc.text}`} />

                      <div className="text-[10px] font-semibold text-[#F1EDE4] truncate w-full">
                        {item.name}
                      </div>

                      <div className={`absolute bottom-0 left-0 right-0 h-1 ${rarityBar}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 5 Cols: HSR Item Inspector */}
          <div className="lg:col-span-5 bg-[#0F1322] border border-[#D9B675]/45 p-4 sm:p-5 space-y-4">
            {selectedItem ? (
              (() => {
                const rc = RARITY_COLORS[selectedItem.rarity];
                const equippedChar = selectedItem.equippedToCharId
                  ? CHARACTER_MAP[selectedItem.equippedToCharId]
                  : null;
                const sellGold =
                  selectedItem.rarity === 'UR'
                    ? 500
                    : selectedItem.rarity === 'SSR'
                      ? 300
                      : selectedItem.rarity === 'SR'
                        ? 160
                        : 80;

                return (
                  <>
                    <div className="flex items-start justify-between gap-3 border-b border-[#252D46] pb-3">
                      <div>
                        <div className={`text-[11px] font-mono font-bold uppercase ${rc.text}`}>
                          {selectedItem.rarity} · {selectedItem.slot}
                        </div>
                        <h2 className="text-base sm:text-lg font-bold text-[#F1EDE4] mt-0.5">
                          {selectedItem.name}
                        </h2>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {equippedChar ? (
                            <span className="text-emerald-300">Equipped: {equippedChar.name}</span>
                          ) : (
                            'Status: In Inventory'
                          )}
                        </div>
                      </div>
                      <div className={`p-2.5 bg-[#0B0E1A] border ${rc.border}`}>
                        <SlotIcon slot={selectedItem.slot} className={`w-7 h-7 ${rc.text}`} />
                      </div>
                    </div>

                    {/* Stat Breakdown */}
                    <div className="bg-[#0A0D18] border border-[#242D47] p-3 space-y-1.5 text-xs font-mono tabular-nums">
                      <div className="text-[10px] text-[#D9B675] uppercase mb-1">Relic Attributes</div>
                      {selectedItem.atkBonus > 0 && (
                        <div className="flex justify-between text-rose-300">
                          <span>ATK Boost</span>
                          <strong>+{selectedItem.atkBonus}</strong>
                        </div>
                      )}
                      {selectedItem.hpBonus > 0 && (
                        <div className="flex justify-between text-emerald-300">
                          <span>HP Boost</span>
                          <strong>+{selectedItem.hpBonus}</strong>
                        </div>
                      )}
                      {selectedItem.defBonus > 0 && (
                        <div className="flex justify-between text-sky-300">
                          <span>DEF Boost</span>
                          <strong>+{selectedItem.defBonus}</strong>
                        </div>
                      )}
                      {selectedItem.spdBonus > 0 && (
                        <div className="flex justify-between text-amber-300">
                          <span>SPD Boost</span>
                          <strong>+{selectedItem.spdBonus}</strong>
                        </div>
                      )}
                    </div>

                    {/* Quick Equip Picker */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-300">สวมใส่ให้ Rider:</div>
                      {unlockedHeroes.length === 0 ? (
                        <div className="text-xs text-slate-500">ยังไม่มี Rider ที่ปลดล็อก</div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                          {unlockedHeroes.map((h) => {
                            const isHere = selectedItem.equippedToCharId === h.id;
                            return (
                              <button
                                key={h.id}
                                onClick={() => {
                                  soundFx.buff();
                                  onEquipItem(selectedItem.uid, isHere ? null : h.id);
                                }}
                                className={`min-h-[34px] px-2.5 py-1 text-xs border cursor-pointer ${
                                  isHere
                                    ? 'bg-emerald-600 text-white border-emerald-400 font-bold'
                                    : 'bg-[#151B30] hover:bg-[#D9B675] hover:text-[#090B14] text-slate-200 border-[#2D3856]'
                                }`}
                              >
                                {h.name} {isHere ? '✓' : ''}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Footer Action: Unequip or Salvage */}
                    <div className="pt-2 border-t border-[#252D46] flex gap-2">
                      {equippedChar ? (
                        <button
                          onClick={() => {
                            soundFx.tap();
                            onEquipItem(selectedItem.uid, null);
                          }}
                          className="min-h-[42px] w-full px-4 py-2 bg-[#1B2238] hover:bg-[#252E4D] text-slate-200 border border-[#344061] text-xs font-bold cursor-pointer"
                        >
                          ถอดอุปกรณ์ออกจาก {equippedChar.name}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            soundFx.tap();
                            onDismantleItem(selectedItem.uid);
                          }}
                          className="min-h-[42px] w-full px-4 py-2 bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-500/50 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Coins className="w-4 h-4" />
                          <span>ย่อยอุปกรณ์รับ +{sellGold} Credits</span>
                        </button>
                      )}
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                เลือกไอเทมทางซ้ายเพื่อตรวจสอบรายละเอียดและสวมใส่
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
