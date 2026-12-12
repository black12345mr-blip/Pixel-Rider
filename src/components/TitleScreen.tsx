import React, { useState } from 'react';
import { BookOpen, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { CHARACTER_MAP, CHARACTERS } from '../data/characters';
import { PlayerSaveState } from '../types/game';
import { computeTeamPower } from '../utils/gameLogic';
import { soundFx } from '../utils/soundFx';
import { PixelSprite } from './PixelSprite';
import homeSanctumBg from '../assets/images/pixel_home_sanctum_1797089478712.jpg';

interface TitleScreenProps {
  save: PlayerSaveState;
  onStartGame: () => void;
  onToggleSound: () => void;
  onResetSave: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  onStartGame,
  onToggleSound,
  onResetSave,
}) => {
  const [showGuide, setShowGuide] = useState(false);

  const pr001 = CHARACTER_MAP['PR-001'];
  const voidHero = CHARACTER_MAP['PR-004'];
  const forestHero = CHARACTER_MAP['PR-016'];
  const teamPower = computeTeamPower(save);
  const unlockedCount = Object.values(save.heroes).filter((h) => h.unlocked).length;

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#090B10] flex flex-col justify-between select-none">
      {/* Full-bleed Pixel Art Sanctum Backdrop */}
      <img
        src={homeSanctumBg}
        alt="Pixel Rider Title Sanctum"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover pixelated opacity-70"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#08090E]/85 via-[#0B0C10]/35 to-[#08090E]/95" />

      {/* Top Corner Controls */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 pt-4 pt-safe">
        <div className="text-xs font-mono text-amber-300/90 bg-[#121521]/90 pixel-frame px-3 py-1.5">
          VER 0.1 · PIXEL IDLE RPG
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              soundFx.tap();
              setShowGuide(true);
            }}
            className="min-h-[44px] px-3.5 py-2 bg-[#171B2A]/95 hover:bg-[#22283E] text-slate-200 text-xs font-semibold pixel-btn inline-flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>iPad &amp; Deploy Guide</span>
          </button>

          <button
            onClick={onToggleSound}
            aria-label={save.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="min-h-[44px] min-w-[44px] bg-[#171B2A]/95 text-slate-200 pixel-btn flex items-center justify-center cursor-pointer"
          >
            {save.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
        </div>
      </header>

      {/* Center Pixel Title Emblem & Animated Rider Trio */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 text-center py-6">
        <div className="mb-3 text-xs sm:text-sm font-mono tracking-[0.22em] text-amber-300 drop-shadow-[0_2px_0_#000]">
          CHRONICLES OF THE TWENTY RIDERS
        </div>

        {/* Pixel Logo Box */}
        <div className="bg-[#121422]/90 pixel-frame-gold px-6 sm:px-12 py-4 sm:py-5 mb-6">
          <h1
            className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-wider text-transparent bg-clip-text bg-gradient-to-b from-[#FEF08A] via-[#F59E0B] to-[#DC2626] drop-shadow-[0_4px_0_#090A0F]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            PIXEL RIDER
          </h1>
          <div className="mt-2 text-xs sm:text-sm font-mono text-slate-300">
            IDLE TURN-BASED PIXEL ART RPG
          </div>
        </div>

        {/* Animated Pixel Rider Centerpiece */}
        <div className="flex items-end justify-center gap-4 sm:gap-8 mb-7">
          <div className="hidden xs:block opacity-90">
            <PixelSprite
              character={voidHero}
              mode="BATTLE"
              anim="IDLE"
              size={104}
              fps={6}
              customImageUrl={save.heroes[voidHero.id]?.customBattleImage}
            />
          </div>
          <div className="drop-shadow-[0_0_24px_rgba(245,158,11,0.45)]">
            <PixelSprite
              character={pr001}
              mode="BATTLE"
              anim="VICTORY"
              size={136}
              fps={7}
              customImageUrl={save.heroes[pr001.id]?.customBattleImage}
            />
          </div>
          <div className="hidden xs:block opacity-90">
            <PixelSprite
              character={forestHero}
              mode="BATTLE"
              anim="IDLE"
              size={104}
              fps={6}
              customImageUrl={save.heroes[forestHero.id]?.customBattleImage}
            />
          </div>
        </div>

        {/* Main Start Button */}
        <button
          onClick={() => {
            soundFx.ultimate();
            onStartGame();
          }}
          className="min-h-[58px] px-10 sm:px-14 py-3.5 bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#D97706] hover:brightness-110 text-[#090A0F] font-bold text-lg sm:text-xl pixel-btn inline-flex items-center gap-3 cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          <Play className="w-5 h-5 fill-current" />
          <span>{save.totalBattlesWon > 0 ? 'CONTINUE GAME' : 'PRESS START'}</span>
        </button>

        {/* Save Summary Line */}
        <div className="mt-4 text-xs font-mono tabular-nums text-slate-300 drop-shadow-[0_1px_0_#000]">
          Riders {unlockedCount}/{CHARACTERS.length} · Team Power {teamPower.toLocaleString()} · Stage {save.selectedStageId}
        </div>
      </main>

      {/* Quiet Bottom Footer */}
      <footer className="relative z-10 px-4 sm:px-8 pb-4 pb-safe flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span>LOCAL SAVE READY · IPAD &amp; DESKTOP</span>
        <span>{CHARACTERS.length} RIDERS · 5 ANIMATIONS</span>
      </footer>

      {/* Guide & Reset Modal */}
      {showGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[85vh] overflow-y-auto bg-[#121521] pixel-frame-gold p-5 sm:p-6 space-y-4 text-left">
            <div className="flex items-center justify-between border-b border-[#2A3042] pb-3">
              <h2 className="text-base sm:text-lg font-bold text-amber-300" style={{ fontFamily: 'var(--font-display)' }}>
                IPAD SAFARI &amp; DEPLOY GUIDE
              </h2>
              <button
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <div>
                <div className="font-semibold text-[#F1EDE4]">1. วิธี Run บน iPad / iPhone (Safari)</div>
                <p className="mt-1 text-xs text-slate-400">
                  เปิดลิงก์ใน Safari → แตะปุ่ม Share → เลือก Add to Home Screen → เปิดไอคอน Pixel Rider เพื่อเล่นเต็มจอพร้อมระบบเซฟลงเครื่อง
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#F1EDE4]">2. วิธี Deploy ขึ้น GitHub Pages</div>
                <p className="mt-1 text-xs text-slate-400">
                  Push โค้ด (รวมโฟลเดอร์ <code className="text-amber-300">.github/workflows</code>) ขึ้น GitHub → ไปที่ Settings → Pages → เปลี่ยน Source เป็น <code className="text-amber-300">GitHub Actions</code> เพื่อ build ไฟล์ <code className="text-amber-300">dist</code> อัตโนมัติ (ห้ามใช้ Deploy from branch โดยไม่ build เพราะไฟล์ .tsx จะเปิดไม่ได้)
                </p>
              </div>
              <div>
                <div className="font-semibold text-[#F1EDE4]">3. วิธี Deploy ขึ้น Vercel</div>
                <p className="mt-1 text-xs text-slate-400">
                  Push โค้ดขึ้น GitHub → Import ใน Vercel (Preset: Vite, Build: <code className="text-amber-300">npm run build</code>, Output: <code className="text-amber-300">dist</code>) แล้วกด Deploy
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#2A3042] flex items-center justify-between">
              <span className="text-xs text-slate-400">รีเซ็ตข้อมูลเซฟเริ่มต้นใหม่</span>
              <button
                onClick={() => {
                  onResetSave();
                  setShowGuide(false);
                }}
                className="min-h-[40px] px-3.5 py-1.5 bg-rose-900 hover:bg-rose-800 text-rose-100 text-xs font-semibold pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Save</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
