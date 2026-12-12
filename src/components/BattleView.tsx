import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  Compass,
  FastForward,
  Map,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CHARACTER_MAP, STAGES } from '../data/characters';
import {
  AnimState,
  CharacterDefinition,
  EnemyDefinition,
  EquipmentItem,
  PlayerSaveState,
  StageDefinition,
} from '../types/game';
import { computeHeroStats, computeTeamPower, createRandomEquipmentDrop } from '../utils/gameLogic';
import { soundFx } from '../utils/soundFx';
import { PixelImpactVfx, PixelSprite } from './PixelSprite';

type HeroActionType = 'BASIC' | 'ACTIVE' | 'ULTIMATE' | 'GUARD';

const MAX_TEAM_AP = 3;

interface BattleUnit {
  uid: string;
  side: 'HERO' | 'ENEMY';
  name: string;
  charDef?: CharacterDefinition;
  enemyDef?: EnemyDefinition;
  customImageUrl?: string;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  energy: number;
  stress: number;
  epiphanyTurns: number;
  breakdownTurns: number;
  skillCooldown: number;
  defBuffPercent: number;
  defBuffTurns: number;
  defDebuffPercent: number;
  defDebuffTurns: number;
  atkBuffPercent: number;
  atkBuffTurns: number;
  anim: AnimState;
}

interface FloatingPopup {
  id: string;
  unitUid: string;
  text: string;
  tone: 'damage' | 'crit' | 'heal' | 'buff';
}

interface ActiveVfx {
  id: string;
  unitUid: string;
  kind: 'SLASH' | 'FLAME' | 'VOID' | 'SHIELD';
}

interface SkillCutIn {
  id: string;
  char: CharacterDefinition;
  customImageUrl?: string;
  skillName: string;
  subtitle: string;
  isUltimate: boolean;
}

interface BattleResultSummary {
  outcome: 'VICTORY' | 'DEFEAT';
  stage: StageDefinition;
  expGained: number;
  goldGained: number;
  gemsGained: number;
  droppedItem: EquipmentItem | null;
}

interface BattleViewProps {
  save: PlayerSaveState;
  isOverlayOpen: boolean;
  onSelectStage: (stageId: string) => void;
  onBattleVictory: (payload: {
    stageId: string;
    exp: number;
    gold: number;
    gems: number;
    droppedItem: EquipmentItem | null;
  }) => void;
  onGoToTeam: () => void;
  onGoToSummon: () => void;
  onAutoAssignTeam: () => void;
  onOpenMore: () => void;
}

export const BattleView: React.FC<BattleViewProps> = ({
  save,
  isOverlayOpen,
  onSelectStage,
  onBattleVictory,
  onGoToTeam,
  onGoToSummon,
  onAutoAssignTeam,
  onOpenMore,
}) => {
  const stage = STAGES.find((s) => s.id === save.selectedStageId) || STAGES[0];
  const stageIndex = STAGES.findIndex((s) => s.id === stage.id);
  const [autoBattle, setAutoBattle] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [battleState, setBattleState] = useState<'FIGHTING' | 'VICTORY' | 'DEFEAT'>('FIGHTING');
  const [units, setUnits] = useState<BattleUnit[]>([]);
  const [turnOrder, setTurnOrder] = useState<string[]>([]);
  const [activeTurnIdx, setActiveTurnIdx] = useState(0);
  const [roundNum, setRoundNum] = useState(1);
  const [waitingManualHeroUid, setWaitingManualHeroUid] = useState<string | null>(null);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [vfxList, setVfxList] = useState<ActiveVfx[]>([]);
  const [cutIn, setCutIn] = useState<SkillCutIn | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [showStatsDrawer, setShowStatsDrawer] = useState(false);
  const [showStagePicker, setShowStagePicker] = useState(false);
  const [stageChapterFilter, setStageChapterFilter] = useState<'ALL' | 'Chapter 1' | 'Chapter 2'>('ALL');
  const [previewStageId, setPreviewStageId] = useState(stage.id);
  const [teamAp, setTeamAp] = useState(MAX_TEAM_AP);
  const [resultSummary, setResultSummary] = useState<BattleResultSummary | null>(null);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number | null>(null);

  const unitsRef = useRef<BattleUnit[]>([]);
  const turnOrderRef = useRef<string[]>([]);
  const battleStateRef = useRef(battleState);
  const autoBattleRef = useRef(autoBattle);
  const isPausedRef = useRef(isPaused);
  const isOverlayRef = useRef(isOverlayOpen || showStagePicker);
  const speedRef = useRef(speedMult);
  const teamApRef = useRef(MAX_TEAM_AP);
  const timerRef = useRef<number | null>(null);
  const turnCursorRef = useRef<{ idx: number; round: number }>({ idx: 0, round: 1 });

  battleStateRef.current = battleState;
  autoBattleRef.current = autoBattle;
  isPausedRef.current = isPaused;
  isOverlayRef.current = isOverlayOpen || showStagePicker;
  speedRef.current = speedMult;

  const updateTeamAp = useCallback((nextVal: number) => {
    const clamped = Math.max(0, Math.min(MAX_TEAM_AP, nextVal));
    teamApRef.current = clamped;
    setTeamAp(clamped);
  }, []);

  const teamPower = computeTeamPower(save);

  const pushLog = useCallback((msg: string) => {
    setLogs((prev) => [msg, ...prev].slice(0, 40));
  }, []);

  const spawnPopup = useCallback((unitUid: string, text: string, tone: FloatingPopup['tone']) => {
    const id = `pop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setPopups((prev) => [...prev, { id, unitUid, text, tone }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 900);
  }, []);

  const spawnVfx = useCallback((unitUid: string, kind: ActiveVfx['kind']) => {
    const id = `vfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setVfxList((prev) => [...prev, { id, unitUid, kind }]);
    window.setTimeout(() => {
      setVfxList((prev) => prev.filter((v) => v.id !== id));
    }, 520);
  }, []);

  const triggerCutIn = useCallback(
    (char: CharacterDefinition, customImageUrl: string | undefined, skillName: string, subtitle: string, isUltimate: boolean) => {
      const id = `cut-${Date.now()}`;
      setCutIn({ id, char, customImageUrl, skillName, subtitle, isUltimate });
      window.setTimeout(() => {
        setCutIn((prev) => (prev?.id === id ? null : prev));
      }, 1050);
    },
    []
  );

  const resolveStressThreshold = useCallback(
    (unit: BattleUnit): BattleUnit => {
      if (unit.side !== 'HERO' || unit.hp <= 0 || unit.stress < 100) return unit;
      const isEpiphany = Math.random() < 0.7;
      spawnVfx(unit.uid, 'VOID');
      if (isEpiphany) {
        soundFx.buff();
        spawnPopup(unit.uid, 'EPIPHANY! ATK+30%', 'buff');
        pushLog(`✦ ${unit.name} บรรลุ NIGHTMARE EPIPHANY! (ATK +30% 2T, +40 Energy)`);
        return {
          ...unit,
          stress: 20,
          epiphanyTurns: 2,
          breakdownTurns: 0,
          energy: Math.min(100, unit.energy + 40),
        };
      }
      spawnPopup(unit.uid, 'BREAKDOWN!', 'damage');
      pushLog(`⚠ ${unit.name} เกิด MENTAL BREAKDOWN! (DEF -15% 1T)`);
      return {
        ...unit,
        stress: 30,
        epiphanyTurns: 0,
        breakdownTurns: 1,
      };
    },
    [pushLog, spawnPopup, spawnVfx]
  );

  const buildInitialUnits = useCallback(
    (targetStage: StageDefinition): BattleUnit[] => {
      const atkBonusPct = targetStage.chaosAnomaly?.heroAtkBonusPct ?? 0;
      const spdBonusPct = targetStage.chaosAnomaly?.heroSpdBonusPct ?? 0;
      const heroes: BattleUnit[] = [];
      save.teamIds.forEach((charId, idx) => {
        if (!charId) return;
        const char = CHARACTER_MAP[charId];
        const prog = save.heroes[charId];
        if (!char || !prog || !prog.unlocked) return;
        const stats = computeHeroStats(char, prog, save.inventory);
        heroes.push({
          uid: `hero-${char.id}-${idx}`,
          side: 'HERO',
          name: char.name,
          charDef: char,
          customImageUrl: prog.customBattleImage,
          maxHp: stats.hp,
          hp: stats.hp,
          atk: Math.round(stats.atk * (1 + atkBonusPct / 100)),
          def: stats.def,
          spd: Math.round(stats.spd * (1 + spdBonusPct / 100)),
          energy: char.id === 'PR-L01' ? 50 : 40,
          stress: 0,
          epiphanyTurns: 0,
          breakdownTurns: 0,
          skillCooldown: 0,
          defBuffPercent: 0,
          defBuffTurns: 0,
          defDebuffPercent: 0,
          defDebuffTurns: 0,
          atkBuffPercent: 0,
          atkBuffTurns: 0,
          anim: 'IDLE',
        });
      });

      const enemies: BattleUnit[] = targetStage.enemies.map((e, idx) => ({
        uid: `enemy-${e.id}-${idx}`,
        side: 'ENEMY',
        name: e.name,
        enemyDef: e,
        maxHp: e.hp,
        hp: e.hp,
        atk: e.atk,
        def: e.def,
        spd: e.spd,
        energy: 0,
        stress: 0,
        epiphanyTurns: 0,
        breakdownTurns: 0,
        skillCooldown: 1,
        defBuffPercent: 0,
        defBuffTurns: 0,
        defDebuffPercent: 0,
        defDebuffTurns: 0,
        atkBuffPercent: 0,
        atkBuffTurns: 0,
        anim: 'IDLE',
      }));

      return [...heroes, ...enemies];
    },
    [save.heroes, save.inventory, save.teamIds]
  );

  const setUnitAnim = useCallback((uid: string, anim: AnimState, durationMs = 540) => {
    unitsRef.current = unitsRef.current.map((u) => (u.uid === uid ? { ...u, anim } : u));
    setUnits([...unitsRef.current]);
    if (anim !== 'VICTORY' && anim !== 'IDLE') {
      window.setTimeout(() => {
        if (battleStateRef.current !== 'FIGHTING') return;
        unitsRef.current = unitsRef.current.map((u) => (u.uid === uid && u.hp > 0 ? { ...u, anim: 'IDLE' } : u));
        setUnits([...unitsRef.current]);
      }, durationMs);
    }
  }, []);

  const finishBattle = useCallback(
    (outcome: 'VICTORY' | 'DEFEAT') => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setWaitingManualHeroUid(null);

      if (outcome === 'VICTORY') {
        soundFx.victory();
        unitsRef.current = unitsRef.current.map((u) =>
          u.side === 'HERO' && u.hp > 0 ? { ...u, anim: 'VICTORY' } : u
        );
        setUnits([...unitsRef.current]);

        const droppedItem =
          Math.random() <= stage.rewards.dropChance ? createRandomEquipmentDrop(Math.max(0, stageIndex)) : null;

        setResultSummary({
          outcome: 'VICTORY',
          stage,
          expGained: stage.rewards.exp,
          goldGained: stage.rewards.gold,
          gemsGained: stage.rewards.gems,
          droppedItem,
        });
        setBattleState('VICTORY');
        setAutoAdvanceSec(stageIndex < STAGES.length - 1 ? 2 : null);
        onBattleVictory({
          stageId: stage.id,
          exp: stage.rewards.exp,
          gold: stage.rewards.gold,
          gems: stage.rewards.gems,
          droppedItem,
        });
        pushLog(`ชัยชนะ! +${stage.rewards.exp} EXP · +${stage.rewards.gold} Gold`);
      } else {
        soundFx.defeat();
        setResultSummary({
          outcome: 'DEFEAT',
          stage,
          expGained: 0,
          goldGained: 0,
          gemsGained: 0,
          droppedItem: null,
        });
        setBattleState('DEFEAT');
        pushLog('พ่ายแพ้! กดลองใหม่หรือปรับทีม');
      }
    },
    [onBattleVictory, pushLog, stage, stageIndex]
  );

  const executeHeroAction = useCallback(
    (actorUid: string, requestedAction: HeroActionType, nextTurnCallback: () => void) => {
      const currentUnits = [...unitsRef.current];
      const actorIdx = currentUnits.findIndex((u) => u.uid === actorUid);
      if (actorIdx === -1 || currentUnits[actorIdx].hp <= 0 || !currentUnits[actorIdx].charDef) {
        nextTurnCallback();
        return;
      }

      let actionType: HeroActionType = requestedAction;
      if ((actionType === 'ACTIVE' || actionType === 'GUARD') && teamApRef.current < 1) {
        actionType = 'BASIC';
      }

      let actor = { ...currentUnits[actorIdx] };
      const charDef = actor.charDef!;
      const enemiesAlive = currentUnits.filter((u) => u.side === 'ENEMY' && u.hp > 0);
      if (enemiesAlive.length === 0) {
        finishBattle('VICTORY');
        return;
      }

      if (actionType === 'GUARD') {
        updateTeamAp(teamApRef.current - 1);
        setUnitAnim(actor.uid, 'SKILL', 560);
        soundFx.buff();
        const prevStress = actor.stress;
        const threshold = charDef.calmSkill?.energyBonusThresholdStress;
        const bonusEnergy =
          threshold !== undefined && prevStress >= threshold ? (charDef.calmSkill?.energyBonusAmount ?? 8) : 0;
        const gainedEnergy = 20 + bonusEnergy;
        const calmLabel = charDef.calmSkill?.name || 'Chaos Calm';

        actor.stress = Math.max(0, actor.stress - 35);
        actor.energy = Math.min(100, actor.energy + gainedEnergy);
        actor.defBuffPercent = Math.max(actor.defBuffPercent, 25);
        actor.defBuffTurns = Math.max(actor.defBuffTurns, 2);
        if (actor.skillCooldown > 0) actor.skillCooldown -= 1;
        if (actor.epiphanyTurns > 0) actor.epiphanyTurns -= 1;
        if (actor.breakdownTurns > 0) actor.breakdownTurns -= 1;

        currentUnits[actorIdx] = actor;
        unitsRef.current = currentUnits;
        setUnits([...currentUnits]);
        spawnVfx(actor.uid, 'SHIELD');
        spawnPopup(
          actor.uid,
          bonusEnergy > 0 ? `CALM -35% · +${bonusEnergy} EN` : 'CALM -35% · DEF+25%',
          'buff'
        );
        pushLog(`${actor.name} ใช้ ${calmLabel} (-35% Stress, DEF +25%, +${gainedEnergy} Energy)`);

        timerRef.current = window.setTimeout(() => {
          if (unitsRef.current.some((u) => u.side === 'ENEMY' && u.hp > 0)) {
            nextTurnCallback();
          }
        }, Math.round(760 / speedRef.current));
        return;
      }

      const skill =
        actionType === 'ULTIMATE'
          ? charDef.ultimateSkill
          : actionType === 'ACTIVE'
            ? charDef.activeSkill
            : charDef.basicSkill;

      const epiphanyAtkPct = actor.epiphanyTurns > 0 ? 30 : 0;
      const effectiveAtk = Math.round(actor.atk * (1 + (actor.atkBuffPercent + epiphanyAtkPct) / 100));
      const skillScale = 1 + ((save.heroes[charDef.id]?.skillLevel || 1) - 1) * 0.05;
      const epiphanyUltBonusMult =
        actionType === 'ULTIMATE' && actor.epiphanyTurns > 0 && skill.epiphanyBonusDmgPct
          ? 1 + skill.epiphanyBonusDmgPct / 100
          : 1;
      const passiveCritBonus = charDef.id === 'PR-L01' && actor.stress >= 50 ? 0.1 : 0;

      if (actionType === 'BASIC') {
        updateTeamAp(teamApRef.current + 1);
        setUnitAnim(actor.uid, 'ATTACK', 540);
        soundFx.attack();
      } else if (actionType === 'ACTIVE') {
        updateTeamAp(teamApRef.current - 1);
        setUnitAnim(actor.uid, 'SKILL', 680);
        soundFx.skill();
        const tag =
          skill.target === 'ALL_ENEMIES'
            ? 'AOE · 1 AP'
            : skill.target === 'SINGLE_ENEMY'
              ? 'SINGLE · 1 AP'
              : 'SUPPORT · 1 AP';
        triggerCutIn(charDef, actor.customImageUrl, skill.name.toUpperCase(), `${charDef.name} - ${tag}`, false);
      } else {
        setUnitAnim(actor.uid, 'SKILL', 780);
        soundFx.ultimate();
        triggerCutIn(
          charDef,
          actor.customImageUrl,
          skill.name.toUpperCase(),
          `${charDef.name} (${charDef.id}) - EGO BURST`,
          true
        );
      }

      if (actionType === 'ULTIMATE') {
        actor.energy = 0;
      } else {
        const energyGain = skill.energyGain ?? (actionType === 'ACTIVE' ? 35 : 25);
        actor.energy = Math.min(100, actor.energy + energyGain);
      }
      if (actionType === 'ACTIVE') {
        actor.skillCooldown = 2;
      } else if (actor.skillCooldown > 0) {
        actor.skillCooldown -= 1;
      }

      const stressMult = stage.chaosAnomaly?.stressGainMult ?? 1;
      const baseStress = skill.stressDelta ?? (actionType === 'ULTIMATE' ? 8 : actionType === 'ACTIVE' ? 6 : 3);
      const addedStress = Math.round(baseStress * stressMult);
      actor.stress = Math.min(100, actor.stress + addedStress);

      if (actor.defBuffTurns > 0) {
        actor.defBuffTurns -= 1;
        if (actor.defBuffTurns === 0) actor.defBuffPercent = 0;
      }
      if (actor.atkBuffTurns > 0) {
        actor.atkBuffTurns -= 1;
        if (actor.atkBuffTurns === 0) actor.atkBuffPercent = 0;
      }
      if (actor.epiphanyTurns > 0) actor.epiphanyTurns -= 1;
      if (actor.breakdownTurns > 0) actor.breakdownTurns -= 1;

      actor = resolveStressThreshold(actor);
      currentUnits[actorIdx] = actor;

      const vfxKind: ActiveVfx['kind'] =
        charDef.element === 'Fire'
          ? 'FLAME'
          : charDef.element === 'Shadow'
            ? 'VOID'
            : skill.target === 'TEAM_DEF_BUFF' || skill.target === 'TEAM_HEAL'
              ? 'SHIELD'
              : 'SLASH';

      // Delay impact slightly to sync with physical dash contact
      window.setTimeout(() => {
        if (battleStateRef.current !== 'FIGHTING') return;
        const latest = [...unitsRef.current];

        if (skill.target === 'TEAM_DEF_BUFF') {
          soundFx.buff();
          const pct = skill.buffPercent || 30;
          const turns = skill.buffTurns || 2;
          for (let i = 0; i < latest.length; i++) {
            if (latest[i].side === 'HERO' && latest[i].hp > 0) {
              latest[i] = {
                ...latest[i],
                defBuffPercent: pct,
                defBuffTurns: turns,
                stress: Math.max(0, latest[i].stress - 20),
              };
              spawnVfx(latest[i].uid, 'SHIELD');
              spawnPopup(latest[i].uid, `DEF +${pct}% · -20% Stress`, 'buff');
            }
          }
          pushLog(`${actor.name} ใช้ ${skill.name} (DEF +${pct}% & ผ่อนคลาย Stress -20%)`);
        } else if (skill.target === 'TEAM_ATK_BUFF') {
          soundFx.buff();
          const pct = skill.buffPercent || 25;
          const turns = skill.buffTurns || 2;
          for (let i = 0; i < latest.length; i++) {
            if (latest[i].side === 'HERO' && latest[i].hp > 0) {
              latest[i] = { ...latest[i], atkBuffPercent: pct, atkBuffTurns: turns };
              spawnVfx(latest[i].uid, 'SHIELD');
              spawnPopup(latest[i].uid, `ATK +${pct}%`, 'buff');
            }
          }
          pushLog(`${actor.name} ใช้ ${skill.name} (ATK +${pct}%)`);
        } else if (skill.target === 'TEAM_HEAL') {
          soundFx.buff();
          const healAmt = Math.round(((effectiveAtk * (skill.healPercent || 25)) / 100) * 3.5);
          for (let i = 0; i < latest.length; i++) {
            if (latest[i].side === 'HERO' && latest[i].hp > 0) {
              const nextHp = Math.min(latest[i].maxHp, latest[i].hp + healAmt);
              latest[i] = {
                ...latest[i],
                hp: nextHp,
                stress: Math.max(0, latest[i].stress - 25),
                ...(skill.buffPercent
                  ? { defBuffPercent: skill.buffPercent, defBuffTurns: skill.buffTurns || 2 }
                  : {}),
              };
              spawnVfx(latest[i].uid, 'SHIELD');
              spawnPopup(latest[i].uid, `+${healAmt} · -25% Stress`, 'heal');
            }
          }
          pushLog(`${actor.name} ใช้ ${skill.name} (+${healAmt} HP & Stress -25%)`);
        } else if (skill.target === 'ALL_ENEMIES') {
          let totalDmg = 0;
          for (let i = 0; i < latest.length; i++) {
            if (latest[i].side === 'ENEMY' && latest[i].hp > 0) {
              const target = latest[i];
              const isCrit = Math.random() < 0.22 + passiveCritBonus;
              const effEnemyDef = target.def * Math.max(0.3, 1 - (target.defDebuffPercent || 0) / 100);
              const raw = effectiveAtk * skill.multiplier * skillScale * epiphanyUltBonusMult * (isCrit ? 1.45 : 1);
              const mitigated = Math.max(25, Math.round(raw * (100 / (100 + effEnemyDef * 0.85))));
              latest[i] = {
                ...target,
                hp: Math.max(0, target.hp - mitigated),
                ...(skill.enemyDefDownPct
                  ? {
                      defDebuffPercent: Math.max(target.defDebuffPercent, skill.enemyDefDownPct),
                      defDebuffTurns: Math.max(target.defDebuffTurns, skill.enemyDefDownTurns || 2),
                    }
                  : {}),
                anim: 'DAMAGE',
              };
              totalDmg += mitigated;
              spawnVfx(target.uid, actionType === 'BASIC' ? 'SLASH' : vfxKind);
              spawnPopup(target.uid, `${isCrit ? 'CRIT ' : ''}-${mitigated}`, isCrit ? 'crit' : 'damage');
            }
          }
          soundFx.hit();
          pushLog(`${actor.name} ใช้ ${skill.name} (${totalDmg.toLocaleString()} AOE DMG)`);
        } else {
          const alive = latest.filter((u) => u.side === 'ENEMY' && u.hp > 0);
          const target = alive.sort((a, b) => a.hp - b.hp)[0];
          if (target) {
            const tIdx = latest.findIndex((u) => u.uid === target.uid);
            const curTarget = latest[tIdx];
            const isCrit = Math.random() < 0.25 + passiveCritBonus;
            const effEnemyDef = curTarget.def * Math.max(0.3, 1 - (curTarget.defDebuffPercent || 0) / 100);
            const raw = effectiveAtk * skill.multiplier * skillScale * epiphanyUltBonusMult * (isCrit ? 1.45 : 1);
            const mitigated = Math.max(25, Math.round(raw * (100 / (100 + effEnemyDef * 0.85))));
            latest[tIdx] = {
              ...curTarget,
              hp: Math.max(0, curTarget.hp - mitigated),
              ...(skill.enemyDefDownPct
                ? {
                    defDebuffPercent: Math.max(curTarget.defDebuffPercent, skill.enemyDefDownPct),
                    defDebuffTurns: Math.max(curTarget.defDebuffTurns, skill.enemyDefDownTurns || 2),
                  }
                : {}),
              anim: 'DAMAGE',
            };
            soundFx.hit();
            spawnVfx(target.uid, actionType === 'BASIC' ? 'SLASH' : vfxKind);
            spawnPopup(
              target.uid,
              `${isCrit ? 'CRIT ' : ''}-${mitigated}${skill.enemyDefDownPct ? ` DEF-${skill.enemyDefDownPct}%` : ''}`,
              isCrit ? 'crit' : 'damage'
            );
            pushLog(
              `${actor.name} ใช้ ${skill.name} ใส่ ${target.name} (-${mitigated.toLocaleString()}${
                skill.enemyDefDownPct ? `, DEF-${skill.enemyDefDownPct}% ${skill.enemyDefDownTurns || 2}T` : ''
              }${epiphanyUltBonusMult > 1 ? ' · EPIPHANY BURST!' : ''})`
            );
          }
        }

        unitsRef.current = latest;
        setUnits([...latest]);

        window.setTimeout(() => {
          if (battleStateRef.current !== 'FIGHTING') return;
          unitsRef.current = unitsRef.current.map((u) =>
            u.side === 'ENEMY' && u.anim === 'DAMAGE' && u.hp > 0 ? { ...u, anim: 'IDLE' } : u
          );
          setUnits([...unitsRef.current]);
        }, 420);

        const remainingEnemies = latest.filter((u) => u.side === 'ENEMY' && u.hp > 0);
        if (remainingEnemies.length === 0) {
          window.setTimeout(() => finishBattle('VICTORY'), 520);
        }
      }, 200);

      unitsRef.current = currentUnits;
      setUnits([...currentUnits]);

      timerRef.current = window.setTimeout(() => {
        if (unitsRef.current.some((u) => u.side === 'ENEMY' && u.hp > 0)) {
          nextTurnCallback();
        }
      }, Math.round((actionType === 'BASIC' ? 800 : 1080) / speedRef.current));
    },
    [finishBattle, pushLog, resolveStressThreshold, save.heroes, setUnitAnim, spawnPopup, spawnVfx, stage.chaosAnomaly?.stressGainMult, triggerCutIn, updateTeamAp]
  );

  const executeEnemyTurn = useCallback(
    (actorUid: string, nextTurnCallback: () => void) => {
      const currentUnits = [...unitsRef.current];
      const actorIdx = currentUnits.findIndex((u) => u.uid === actorUid);
      if (actorIdx === -1 || currentUnits[actorIdx].hp <= 0 || !currentUnits[actorIdx].enemyDef) {
        nextTurnCallback();
        return;
      }

      const actor = { ...currentUnits[actorIdx] };
      const enemyDef = actor.enemyDef!;
      const heroesAlive = currentUnits.filter((u) => u.side === 'HERO' && u.hp > 0);
      if (heroesAlive.length === 0) {
        finishBattle('DEFEAT');
        return;
      }

      const useSkill = actor.skillCooldown <= 0;
      actor.skillCooldown = useSkill ? 2 : actor.skillCooldown - 1;
      if (actor.defDebuffTurns > 0) {
        actor.defDebuffTurns -= 1;
        if (actor.defDebuffTurns === 0) actor.defDebuffPercent = 0;
      }
      currentUnits[actorIdx] = actor;

      setUnitAnim(actor.uid, useSkill ? 'SKILL' : 'ATTACK', 540);
      soundFx.attack();

      window.setTimeout(() => {
        if (battleStateRef.current !== 'FIGHTING') return;
        const latest = [...unitsRef.current];
        const aliveHeroes = latest.filter((u) => u.side === 'HERO' && u.hp > 0);
        if (aliveHeroes.length === 0) return;

        const target = aliveHeroes[Math.floor(Math.random() * aliveHeroes.length)];
        const tIdx = latest.findIndex((u) => u.uid === target.uid);
        if (tIdx !== -1) {
          const heroTarget = latest[tIdx];
          const breakdownPenalty = heroTarget.breakdownTurns > 0 ? 15 : 0;
          const effDef = heroTarget.def * Math.max(0.4, 1 + (heroTarget.defBuffPercent - breakdownPenalty) / 100);
          const mult = useSkill ? enemyDef.skillMultiplier : 1.0;
          const raw = actor.atk * mult;
          const dmg = Math.max(18, Math.round(raw * (100 / (100 + effDef * 0.9))));
          const nextHp = Math.max(0, heroTarget.hp - dmg);
          const stressGain = Math.round((useSkill ? 18 : 12) * (stage.chaosAnomaly?.stressGainMult ?? 1));

          let updatedHero: BattleUnit = {
            ...heroTarget,
            hp: nextHp,
            energy: Math.min(100, heroTarget.energy + 15),
            stress: Math.min(100, heroTarget.stress + stressGain),
            anim: 'DAMAGE',
          };

          soundFx.hit();
          spawnVfx(heroTarget.uid, 'SLASH');
          spawnPopup(heroTarget.uid, `-${dmg}`, 'damage');
          pushLog(`${actor.name} โจมตี ${heroTarget.name} (-${dmg}, Stress +${stressGain}%)`);

          if (nextHp > 0 && updatedHero.stress >= 100) {
            updatedHero = resolveStressThreshold(updatedHero);
          }

          latest[tIdx] = updatedHero;
        }

        unitsRef.current = latest;
        setUnits([...latest]);

        window.setTimeout(() => {
          if (battleStateRef.current !== 'FIGHTING') return;
          unitsRef.current = unitsRef.current.map((u) =>
            u.side === 'HERO' && u.anim === 'DAMAGE' && u.hp > 0 ? { ...u, anim: 'IDLE' } : u
          );
          setUnits([...unitsRef.current]);
        }, 420);

        const remainingHeroes = latest.filter((u) => u.side === 'HERO' && u.hp > 0);
        if (remainingHeroes.length === 0) {
          window.setTimeout(() => finishBattle('DEFEAT'), 520);
        }
      }, 200);

      unitsRef.current = currentUnits;
      setUnits([...currentUnits]);

      timerRef.current = window.setTimeout(() => {
        if (unitsRef.current.some((u) => u.side === 'HERO' && u.hp > 0)) {
          nextTurnCallback();
        }
      }, Math.round(780 / speedRef.current));
    },
    [finishBattle, pushLog, resolveStressThreshold, setUnitAnim, spawnPopup, spawnVfx, stage.chaosAnomaly?.stressGainMult]
  );

  const chooseAutoAction = useCallback((hero: BattleUnit): HeroActionType => {
    if (hero.energy >= 100) return 'ULTIMATE';
    if (hero.stress >= 82 && teamApRef.current >= 1) return 'GUARD';
    if (hero.skillCooldown <= 0 && teamApRef.current >= 1) return 'ACTIVE';
    return 'BASIC';
  }, []);

  const stepTurn = useCallback(
    (idx: number, currentRound: number) => {
      if (battleStateRef.current !== 'FIGHTING') return;
      if (isPausedRef.current || isOverlayRef.current) {
        turnCursorRef.current = { idx, round: currentRound };
        return;
      }
      const order = turnOrderRef.current;
      if (order.length === 0) return;

      let nextIdx = idx;
      let nextRound = currentRound;
      let foundUnit: BattleUnit | undefined;

      for (let attempts = 0; attempts < order.length; attempts++) {
        if (nextIdx >= order.length) {
          nextIdx = 0;
          nextRound += 1;
        }
        const uid = order[nextIdx];
        const candidate = unitsRef.current.find((u) => u.uid === uid && u.hp > 0);
        if (candidate) {
          foundUnit = candidate;
          break;
        }
        nextIdx += 1;
      }

      if (!foundUnit) return;

      if (nextRound > currentRound) {
        updateTeamAp(MAX_TEAM_AP);
        let scoutTriggered = false;
        unitsRef.current = unitsRef.current.map((u) => {
          if (u.side === 'HERO' && u.hp > 0 && u.charDef?.id === 'PR-L01') {
            scoutTriggered = true;
            spawnPopup(u.uid, '+10 EN (Scout)', 'buff');
            return { ...u, energy: Math.min(100, u.energy + 10) };
          }
          return u;
        });
        if (scoutTriggered) setUnits([...unitsRef.current]);
        pushLog(`◆ Wave ${nextRound}: รีฟิล Team AP เต็ม (3/3)${scoutTriggered ? ' · Dream Scout +10 Energy' : ''}`);
      }

      setActiveTurnIdx(nextIdx);
      setRoundNum(nextRound);
      turnCursorRef.current = { idx: nextIdx, round: nextRound };

      const advance = () => stepTurn(nextIdx + 1, nextRound);

      if (foundUnit.side === 'HERO') {
        if (autoBattleRef.current) {
          const action = chooseAutoAction(foundUnit);
          timerRef.current = window.setTimeout(() => {
            executeHeroAction(foundUnit!.uid, action, advance);
          }, Math.round(320 / speedRef.current));
        } else {
          setWaitingManualHeroUid(foundUnit.uid);
        }
      } else {
        timerRef.current = window.setTimeout(() => {
          executeEnemyTurn(foundUnit!.uid, advance);
        }, Math.round(320 / speedRef.current));
      }
    },
    [chooseAutoAction, executeEnemyTurn, executeHeroAction, pushLog, updateTeamAp]
  );

  const startStageBattle = useCallback(
    (targetStage: StageDefinition) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const fresh = buildInitialUnits(targetStage);
      const order = [...fresh].sort((a, b) => b.spd - a.spd).map((u) => u.uid);
      unitsRef.current = fresh;
      turnOrderRef.current = order;
      setUnits(fresh);
      setTurnOrder(order);
      setActiveTurnIdx(0);
      setRoundNum(1);
      updateTeamAp(MAX_TEAM_AP);
      turnCursorRef.current = { idx: 0, round: 1 };
      setIsPaused(false);
      isPausedRef.current = false;
      setWaitingManualHeroUid(null);
      setCutIn(null);
      setResultSummary(null);
      setAutoAdvanceSec(null);
      setPreviewStageId(targetStage.id);
      setLogs([
        `เริ่มการต่อสู้ ${targetStage.name}${
          targetStage.chaosAnomaly ? ` · [${targetStage.chaosAnomaly.name}]` : ''
        }`,
      ]);
      setBattleState('FIGHTING');
      battleStateRef.current = 'FIGHTING';

      if (fresh.some((u) => u.side === 'HERO')) {
        timerRef.current = window.setTimeout(() => {
          stepTurn(0, 1);
        }, 350);
      }
    },
    [buildInitialUnits, stepTurn, updateTeamAp]
  );

  useEffect(() => {
    startStageBattle(stage);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [stage, startStageBattle]);

  // Auto-advance to the next stage after a victory countdown
  useEffect(() => {
    if (resultSummary?.outcome !== 'VICTORY' || autoAdvanceSec === null) return;
    if (stageIndex >= STAGES.length - 1) return;
    if (autoAdvanceSec <= 0) {
      const nextStage = STAGES[stageIndex + 1];
      setAutoAdvanceSec(null);
      onSelectStage(nextStage.id);
      return;
    }
    const timer = window.setTimeout(() => {
      setAutoAdvanceSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [autoAdvanceSec, onSelectStage, resultSummary, stageIndex]);

  // Pause cleanly when overlay panel or Stage Map modal opens, resume when closed
  const effectiveOverlayOpen = isOverlayOpen || showStagePicker;
  useEffect(() => {
    const hasHero = unitsRef.current.some((u) => u.side === 'HERO' && u.hp > 0);
    if (
      !effectiveOverlayOpen &&
      hasHero &&
      battleStateRef.current === 'FIGHTING' &&
      !isPausedRef.current &&
      !timerRef.current &&
      !waitingManualHeroUid
    ) {
      timerRef.current = window.setTimeout(() => {
        stepTurn(turnCursorRef.current.idx, turnCursorRef.current.round);
      }, 300);
    } else if (effectiveOverlayOpen && timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, [effectiveOverlayOpen, stepTurn, waitingManualHeroUid]);

  const handleTogglePause = () => {
    soundFx.tap();
    if (battleState !== 'FIGHTING') return;
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    isPausedRef.current = nextPaused;
    if (!nextPaused) {
      stepTurn(turnCursorRef.current.idx, turnCursorRef.current.round);
    } else if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleManualAction = (action: HeroActionType) => {
    if (!waitingManualHeroUid) return;
    const heroUid = waitingManualHeroUid;
    setWaitingManualHeroUid(null);
    const advance = () => stepTurn(activeTurnIdx + 1, roundNum);
    executeHeroAction(heroUid, action, advance);
  };

  useEffect(() => {
    if (autoBattle && waitingManualHeroUid && battleState === 'FIGHTING' && !isPaused && !effectiveOverlayOpen) {
      const hero = unitsRef.current.find((u) => u.uid === waitingManualHeroUid);
      if (hero) {
        const action = chooseAutoAction(hero);
        setWaitingManualHeroUid(null);
        executeHeroAction(hero.uid, action, () => stepTurn(activeTurnIdx + 1, roundNum));
      }
    }
  }, [autoBattle, waitingManualHeroUid, battleState, isPaused, effectiveOverlayOpen, chooseAutoAction, executeHeroAction, stepTurn, activeTurnIdx, roundNum]);

  const heroesList = units.filter((u) => u.side === 'HERO');
  const enemiesList = units.filter((u) => u.side === 'ENEMY');
  const unlockedCount = Object.values(save.heroes).filter((h) => h.unlocked).length;
  const nextStage = stageIndex < STAGES.length - 1 ? STAGES[stageIndex + 1] : null;
  const waitingHero = waitingManualHeroUid ? units.find((u) => u.uid === waitingManualHeroUid) : null;
  const activeUid = turnOrder[activeTurnIdx];
  const bossStagesLeft = Math.max(0, 2 - (stageIndex % 3));
  const previewStage = STAGES.find((s) => s.id === previewStageId) || stage;
  const filteredStages =
    stageChapterFilter === 'ALL' ? STAGES : STAGES.filter((s) => s.chapter === stageChapterFilter);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090B10] flex flex-col justify-between select-none">
      {/* DYNAMIC PER-STAGE PIXEL ARENA BACKDROP */}
      <img
        key={stage.backgroundImage}
        src={stage.backgroundImage}
        alt={stage.name}
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-bottom pixelated opacity-90 transition-opacity duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#08090E]/85 via-transparent to-[#08090E]/70" />

      {/* SUB-HEADER ROW (Cleanly below 56px Top Header Bar on ALL devices) */}
      <div className="relative z-20 pt-[64px] px-2.5 sm:pl-20 sm:pr-4 flex items-start justify-between gap-2 pointer-events-none">
        {/* Balancing spacer on md+ so plaque stays centered */}
        <div className="hidden md:block w-24 shrink-0" />

        {/* Center: Wave Plaque + Controls */}
        <div className="pointer-events-auto flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <div className="bg-[#111526]/95 border border-[#D9B675]/60 shadow-[0_6px_20px_rgba(0,0,0,0.65)] px-4 sm:px-6 py-1.5 text-center w-full max-w-[360px]">
            <div className="flex items-center justify-center gap-2">
              <div
                className="text-sm sm:text-base font-bold text-[#FDE68A] tracking-wider truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                STAGE {stage.id} · WAVE {roundNum}
              </div>
              <div className="flex items-center gap-1 px-1.5 py-0.5 bg-[#090C18] border border-cyan-500/40">
                <span className="text-[9px] font-mono font-bold text-cyan-300">AP</span>
                {[1, 2, 3].map((pip) => (
                  <span
                    key={pip}
                    className={`w-2 h-2 rotate-45 border ${
                      pip <= teamAp
                        ? 'bg-cyan-300 border-cyan-100 shadow-[0_0_6px_#22D3EE]'
                        : 'bg-slate-800 border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[10px] font-mono tabular-nums text-slate-300">
              <span>CLR {save.clearedStages.length}/{STAGES.length}</span>
              <span className="text-rose-300">
                {stage.isBossStage ? 'BOSS' : `BOSS IN ${bossStagesLeft || 1}`}
              </span>
              <span className="text-amber-300">PWR {teamPower.toLocaleString()}</span>
              {stage.chaosAnomaly && (
                <span className="text-violet-300 truncate max-w-[150px]" title={stage.chaosAnomaly.description}>
                  ✦ {stage.chaosAnomaly.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              onClick={handleTogglePause}
              className={`min-h-[34px] min-w-[78px] px-2.5 py-1 text-[11px] font-bold pixel-btn inline-flex items-center justify-center gap-1 cursor-pointer ${
                isPaused ? 'bg-emerald-600 text-white' : 'bg-[#6D28D9] text-white'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              <span>{isPaused ? 'RESUME' : 'PAUSE'}</span>
            </button>

            <button
              onClick={() => {
                soundFx.tap();
                setSpeedMult((s) => (s === 1 ? 2 : 1));
              }}
              className="min-h-[34px] min-w-[64px] px-2.5 py-1 text-[11px] font-bold bg-[#0284C7] hover:bg-[#0EA5E9] text-white pixel-btn inline-flex items-center justify-center gap-1 cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <FastForward className="w-3 h-3" />
              <span>{speedMult}x</span>
            </button>

            <button
              onClick={() => {
                soundFx.tap();
                setAutoBattle((v) => !v);
              }}
              className={`min-h-[34px] min-w-[72px] px-2.5 py-1 text-[11px] font-bold pixel-btn cursor-pointer ${
                autoBattle ? 'bg-[#16A34A] text-white' : 'bg-amber-500 text-[#0B0C10]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {autoBattle ? 'AUTO' : 'MANUAL'}
            </button>

            <button
              onClick={() => {
                soundFx.tap();
                startStageBattle(stage);
              }}
              aria-label="Restart Wave"
              className="min-h-[34px] min-w-[34px] px-2 bg-[#1E2336] text-slate-200 pixel-btn inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: HSR Stage Map Trigger & Combat Log */}
        <div className="pointer-events-auto shrink-0 flex flex-col items-end gap-1.5">
          <button
            onClick={() => {
              soundFx.tap();
              setPreviewStageId(stage.id);
              setShowStagePicker(true);
              setShowStatsDrawer(false);
            }}
            className="min-h-[34px] px-3 py-1 bg-[#14192E]/95 border border-[#D9B675]/60 hover:border-[#FDE68A] text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <Compass className="w-3.5 h-3.5 text-[#D9B675]" />
            <span>SECTORS</span>
          </button>

          <div className="relative">
            <button
              onClick={() => {
                soundFx.tap();
                setShowStatsDrawer((v) => !v);
                setShowStagePicker(false);
              }}
              className="min-h-[32px] px-2.5 py-1 bg-[#181C2E]/95 text-slate-200 text-[11px] font-bold pixel-btn inline-flex items-center gap-1 cursor-pointer"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              <BarChart3 className="w-3.5 h-3.5 text-sky-300" />
              <span>LOG</span>
            </button>
            {showStatsDrawer && (
              <div className="absolute right-0 mt-1.5 w-68 sm:w-80 bg-[#121424]/95 pixel-frame p-3 z-50">
                <div className="text-xs font-bold text-amber-300 mb-1.5">Combat Log</div>
                <div className="max-h-44 overflow-y-auto space-y-1 text-[11px] font-mono">
                  {logs.map((line, i) => (
                    <div key={i} className={i === 0 ? 'text-amber-200' : 'text-slate-400'}>
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* DRAMATIC SKILL CUT-IN BANNER (Scoped right of Left Dock & compact height) */}
      {cutIn && (
        <div className="pointer-events-none absolute top-[158px] sm:top-[164px] left-2 right-2 sm:left-[78px] sm:right-4 z-30 animate-cutin">
          <div
            className={`relative border-2 ${
              cutIn.isUltimate
                ? 'border-amber-300 bg-gradient-to-r from-[#7F1D1D]/92 via-[#B91C1C]/88 to-[#451A03]/92'
                : 'border-amber-200 bg-gradient-to-r from-[#2563EB]/90 via-[#3B82F6]/86 to-[#1E3A8A]/90'
            } px-4 sm:px-6 py-1.5 flex items-center gap-3.5 shadow-2xl`}
          >
            <div className="-my-3 shrink-0 drop-shadow-[0_3px_0_#090A0F]">
              <PixelSprite
                character={cutIn.char}
                mode="BATTLE"
                anim="SKILL"
                size={74}
                customImageUrl={cutIn.customImageUrl}
              />
            </div>
            <div className="min-w-0">
              <h2
                className="text-sm sm:text-xl font-bold text-white tracking-wider truncate drop-shadow-[0_2px_0_#090A0F]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {cutIn.skillName}
              </h2>
              <p className="text-[11px] sm:text-xs font-mono text-amber-100 truncate drop-shadow-[0_1px_0_#090A0F]">
                {cutIn.subtitle}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CENTER COMBAT FLOOR */}
      <div className="relative z-10 min-h-0 flex-1 flex items-center justify-between px-3 sm:pl-20 sm:pr-6 pt-3 pb-2">
        {/* Left: Player 3 Riders */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 w-1/2">
          {heroesList.length === 0 ? (
            <div className="w-full max-w-sm bg-[#121526]/95 pixel-frame-gold p-4 sm:p-5 text-center space-y-3 shadow-2xl">
              {unlockedCount === 0 ? (
                <>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-500/20 border border-amber-400 text-[10px] font-mono font-bold text-amber-300">
                    TUTORIAL · STEP 1/2
                  </div>
                  <h2
                    className="text-sm sm:text-base font-bold text-[#F1EDE4]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    ยังไม่มี RIDER ในทีม!
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    ใช้ <strong className="text-amber-300 font-mono">1,800 Gems</strong> เริ่มต้นไปสุ่มกาชาเพื่อปลดล็อก Rider กลุ่มแรกของคุณก่อนออกรบ
                  </p>
                  <button
                    onClick={() => {
                      soundFx.tap();
                      onGoToSummon();
                    }}
                    className="w-full min-h-[46px] px-4 py-2 bg-amber-500 hover:bg-amber-400 text-[#0B0C10] text-xs sm:text-sm font-bold pixel-btn inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>ไปสุ่มกาชา (SUMMON 10x)</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-400 text-[10px] font-mono font-bold text-emerald-300">
                    TUTORIAL · STEP 2/2
                  </div>
                  <h2
                    className="text-sm sm:text-base font-bold text-[#F1EDE4]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    จัดทีม RIDER ({unlockedCount} ตัวพร้อมใช้)
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    นำ Rider ที่สุ่มได้เข้าทีมสูงสุด 3 ตัว เพื่อเริ่มการต่อสู้ Stage {stage.id}
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => {
                        soundFx.buff();
                        onAutoAssignTeam();
                      }}
                      className="w-full min-h-[44px] px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#090A0F] text-xs font-bold pixel-btn inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Swords className="w-4 h-4" />
                      <span>จัดทีมอัตโนมัติ & เริ่มสู้ทันที</span>
                    </button>
                    <button
                      onClick={() => {
                        soundFx.tap();
                        onGoToTeam();
                      }}
                      className="w-full min-h-[42px] px-4 py-2 bg-[#232942] hover:bg-[#2F3758] text-amber-300 text-xs font-bold pixel-btn inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Users className="w-4 h-4" />
                      <span>จัดทีมเอง (TEAM)</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            heroesList.map((hero) => {
              const isDead = hero.hp <= 0;
              const isActive = hero.uid === activeUid && battleState === 'FIGHTING';
              const hpPct = Math.max(0, Math.round((hero.hp / hero.maxHp) * 100));
              const unitPopups = popups.filter((p) => p.unitUid === hero.uid);
              const unitVfx = vfxList.filter((v) => v.unitUid === hero.uid);

              const motionClass =
                hero.anim === 'ATTACK'
                  ? 'animate-hero-attack z-20'
                  : hero.anim === 'SKILL'
                    ? 'animate-skill-leap z-20'
                    : hero.anim === 'DAMAGE'
                      ? 'animate-hit-shake'
                      : '';

              return (
                <div
                  key={hero.uid}
                  className={`relative flex flex-col items-center transition-opacity ${motionClass} ${
                    isDead ? 'opacity-25 grayscale' : ''
                  }`}
                >
                  {unitPopups.map((pop) => (
                    <div
                      key={pop.id}
                      className={`animate-float-damage pointer-events-none absolute -top-6 left-1/2 z-30 font-mono font-bold text-sm sm:text-base whitespace-nowrap drop-shadow-[0_2px_0_#090A0F] ${
                        pop.tone === 'crit'
                          ? 'text-amber-300 text-base sm:text-lg'
                          : pop.tone === 'heal'
                            ? 'text-emerald-300'
                            : pop.tone === 'buff'
                              ? 'text-sky-300'
                              : 'text-rose-400'
                      }`}
                    >
                      {pop.text}
                    </div>
                  ))}

                  {/* VFX Burst Overlay */}
                  {unitVfx.map((v) => (
                    <div key={v.id} className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                      <PixelImpactVfx kind={v.kind} />
                    </div>
                  ))}

                  {/* Overhead Mini HP Bar */}
                  <div className="w-20 sm:w-24 bg-[#090A0F] border border-black p-0.5 mb-0.5">
                    <div className="h-1.5 sm:h-2 bg-[#1D2230]">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-200"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                  </div>
                  {(hero.defBuffTurns > 0 || hero.atkBuffTurns > 0 || hero.epiphanyTurns > 0 || hero.breakdownTurns > 0) && (
                    <div className="flex flex-wrap justify-center gap-1 text-[9px] font-mono font-bold drop-shadow-[0_1px_0_#000]">
                      {hero.epiphanyTurns > 0 && <span className="text-violet-300">✦EPIPHANY</span>}
                      {hero.breakdownTurns > 0 && <span className="text-rose-400">⚠BRK</span>}
                      {hero.defBuffTurns > 0 && <span className="text-sky-300">DEF+{hero.defBuffPercent}%</span>}
                      {hero.atkBuffTurns > 0 && <span className="text-amber-300">ATK+{hero.atkBuffPercent}%</span>}
                    </div>
                  )}

                  <div className={isActive ? 'drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]' : ''}>
                    <PixelSprite
                      character={hero.charDef}
                      mode="BATTLE"
                      anim={hero.anim}
                      size={94}
                      customImageUrl={hero.customImageUrl}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Enemies / Boss */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-5 w-1/2">
          {enemiesList.map((enemy) => {
            const isDead = enemy.hp <= 0;
            const isActive = enemy.uid === activeUid && battleState === 'FIGHTING';
            const hpPct = Math.max(0, Math.round((enemy.hp / enemy.maxHp) * 100));
            const unitPopups = popups.filter((p) => p.unitUid === enemy.uid);
            const unitVfx = vfxList.filter((v) => v.unitUid === enemy.uid);

            const motionClass =
              enemy.anim === 'ATTACK' || enemy.anim === 'SKILL'
                ? 'animate-enemy-attack z-20'
                : enemy.anim === 'DAMAGE'
                  ? 'animate-hit-shake'
                  : '';

            return (
              <div
                key={enemy.uid}
                className={`relative flex flex-col items-center transition-opacity ${motionClass} ${
                  isDead ? 'opacity-20 grayscale' : ''
                }`}
              >
                {unitPopups.map((pop) => (
                  <div
                    key={pop.id}
                    className={`animate-float-damage pointer-events-none absolute -top-6 left-1/2 z-30 font-mono font-bold text-sm sm:text-base whitespace-nowrap drop-shadow-[0_2px_0_#090A0F] ${
                      pop.tone === 'crit' ? 'text-amber-300 text-base sm:text-lg' : 'text-white'
                    }`}
                  >
                    {pop.text}
                  </div>
                ))}

                {unitVfx.map((v) => (
                  <div key={v.id} className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                    <PixelImpactVfx kind={v.kind} />
                  </div>
                ))}

                <div className="w-20 sm:w-28 bg-[#090A0F] border border-black p-0.5 mb-0.5">
                  <div className="h-1.5 sm:h-2 bg-[#2B1720]">
                    <div
                      className="h-full bg-rose-500 transition-all duration-200"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                </div>
                <div className="text-[10px] font-mono text-rose-200 drop-shadow-[0_1px_0_#000] truncate max-w-[110px]">
                  {enemy.enemyDef?.isBoss ? 'BOSS ' : ''}
                  {enemy.name}
                </div>
                {enemy.defDebuffTurns > 0 && (
                  <div className="text-[9px] font-mono font-bold text-cyan-300 drop-shadow-[0_1px_0_#000]">
                    DEF-{enemy.defDebuffPercent}%
                  </div>
                )}

                <div className={isActive ? 'drop-shadow-[0_0_10px_rgba(244,63,94,0.7)]' : ''}>
                  <PixelSprite
                    enemy={enemy.enemyDef}
                    anim={enemy.anim}
                    size={enemy.enemyDef?.isBoss ? 114 : 90}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* CZN TACTICAL CARD HAND (When AUTO is OFF & Hero waiting) */}
      {battleState === 'FIGHTING' && waitingHero && !autoBattle && waitingHero.charDef && (
        <div className="relative z-20 mx-auto mb-1.5 w-[95%] max-w-2xl bg-[#0D1120]/95 border border-[#D9B675]/70 shadow-[0_8px_28px_rgba(0,0,0,0.85)] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2 pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-[#D9B675] text-[#090B14] font-mono font-bold text-[10px]">
                TACTICAL HAND
              </span>
              <span className="font-bold text-[#FDE68A]">{waitingHero.name}</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
              <span className="text-cyan-300">AP {teamAp}/{MAX_TEAM_AP}</span>
              <span className="text-sky-300">Energy {waitingHero.energy}/100</span>
              <span className={waitingHero.stress >= 75 ? 'text-rose-400 font-bold' : 'text-violet-300'}>
                Stress {waitingHero.stress}%
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Card 1: Basic (+1 AP) */}
            <button
              onClick={() => handleManualAction('BASIC')}
              className="group bg-[#161C33] hover:bg-[#1E2642] border border-slate-500/60 hover:border-cyan-400 p-2 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[68px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  +1 AP
                </span>
                <Swords className="w-3.5 h-3.5 text-slate-300 group-hover:text-cyan-300" />
              </div>
              <div className="mt-1">
                <div className="text-xs font-bold text-[#F3EFE6] truncate">
                  {waitingHero.charDef.basicSkill.name}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  +{waitingHero.charDef.basicSkill.energyGain ?? 25} Energy · Basic
                </div>
              </div>
            </button>

            {/* Card 2: Active Skill (-1 AP) */}
            <button
              disabled={waitingHero.skillCooldown > 0 || teamAp < 1}
              onClick={() => handleManualAction('ACTIVE')}
              className="group bg-[#142038] hover:bg-[#1A2D4F] disabled:opacity-40 border border-sky-500/60 hover:border-sky-300 p-2 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[68px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-sky-500/20 text-sky-300 border border-sky-400/50">
                  1 AP
                </span>
                <Shield className="w-3.5 h-3.5 text-sky-300" />
              </div>
              <div className="mt-1">
                <div className="text-xs font-bold text-white truncate">
                  {waitingHero.skillCooldown > 0
                    ? `CD ${waitingHero.skillCooldown}T`
                    : teamAp < 1
                      ? 'Low AP'
                      : waitingHero.charDef.activeSkill.name}
                </div>
                <div className="text-[10px] font-mono text-sky-200/80">
                  +{waitingHero.charDef.activeSkill.energyGain ?? 35} Energy
                  {waitingHero.charDef.activeSkill.stressDelta
                    ? ` · +${waitingHero.charDef.activeSkill.stressDelta}% Stress`
                    : ' · Skill'}
                </div>
              </div>
            </button>

            {/* Card 3: Chaos Calm (-1 AP, -35% Stress) */}
            <button
              disabled={teamAp < 1}
              onClick={() => handleManualAction('GUARD')}
              className="group bg-[#1D1536] hover:bg-[#2A1D4D] disabled:opacity-40 border border-violet-500/70 hover:border-violet-300 p-2 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[68px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-violet-500/25 text-violet-200 border border-violet-400/50">
                  1 AP
                </span>
                <Brain className="w-3.5 h-3.5 text-violet-300" />
              </div>
              <div className="mt-1">
                <div className="text-xs font-bold text-violet-100 truncate">
                  {waitingHero.charDef.calmSkill?.name || 'Chaos Calm'}
                </div>
                <div className="text-[10px] font-mono text-violet-300">-35% Stress · DEF+25%</div>
              </div>
            </button>

            {/* Card 4: Ego Ultimate (0 AP, 100 Energy) */}
            <button
              disabled={waitingHero.energy < 100}
              onClick={() => handleManualAction('ULTIMATE')}
              className="group bg-[#2A1C12] hover:bg-[#3B2614] disabled:opacity-40 border border-[#D9B675] p-2 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[68px]"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 bg-amber-400 text-[#0B0D18]">
                  0 AP · EGO
                </span>
                <Zap className="w-3.5 h-3.5 text-amber-300" />
              </div>
              <div className="mt-1">
                <div className="text-xs font-bold text-[#FDE68A] truncate">
                  {waitingHero.charDef.ultimateSkill.name}
                </div>
                <div className="text-[10px] font-mono text-amber-200/80">
                  {waitingHero.energy >= 100 ? 'READY BURST!' : `Energy ${waitingHero.energy}/100`}
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM PARTY DECK + MORE MENU BUTTON */}
      <div className="relative z-20 px-2.5 sm:pl-20 sm:pr-4 pb-[60px] sm:pb-3 pt-1 flex items-stretch gap-2">
        <div className="flex-1 grid grid-cols-3 gap-1.5 sm:gap-2">
          {heroesList.map((hero) => {
            const hpPct = Math.max(0, Math.round((hero.hp / hero.maxHp) * 100));
            const prog = hero.charDef ? save.heroes[hero.charDef.id] : null;
            const isTurn = hero.uid === activeUid && battleState === 'FIGHTING';

            return (
              <div
                key={hero.uid}
                className={`bg-[#111526]/95 border ${
                  hero.epiphanyTurns > 0
                    ? 'border-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.45)]'
                    : isTurn
                      ? 'border-[#FDE68A] shadow-[0_0_10px_rgba(253,230,138,0.4)]'
                      : 'border-[#2E3859]'
                } p-1.5 sm:p-2 flex items-center gap-2`}
              >
                <div className="hidden sm:flex shrink-0 w-11 h-13 bg-[#090C16] border border-white/10 items-center justify-center overflow-hidden">
                  <PixelSprite
                    character={hero.charDef}
                    mode="FULL_BODY"
                    anim={hero.anim}
                    size={46}
                    customImageUrl={prog?.customFullBodyImage}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px]">
                    <span className="font-bold text-[#F1EDE4] truncate uppercase">{hero.name}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {hero.epiphanyTurns > 0 && (
                        <span className="px-1 bg-violet-600/80 text-white text-[8px] font-mono font-bold">
                          EPIPH
                        </span>
                      )}
                      {hero.breakdownTurns > 0 && (
                        <span className="px-1 bg-rose-600/80 text-white text-[8px] font-mono font-bold">
                          BRK
                        </span>
                      )}
                      <span className="font-mono text-[#D9B675]">LV{prog?.level || 1}</span>
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center justify-between text-[9px] font-mono text-slate-300">
                    <span>
                      {hero.charDef?.rarity} · {hero.charDef?.element}
                    </span>
                    <span className={hero.stress >= 75 ? 'text-rose-400 font-bold' : 'text-violet-300'}>
                      STR {hero.stress}%
                    </span>
                  </div>
                  <div className="relative h-3 bg-[#080A12] border border-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-200"
                      style={{ width: `${hpPct}%` }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center text-[8px] sm:text-[9px] font-mono tabular-nums font-bold text-white drop-shadow-[0_1px_1px_#000]">
                      {hero.hp} / {hero.maxHp}
                    </span>
                  </div>
                  {/* Energy + Chaos Stress Mini Gauges */}
                  <div className="grid grid-cols-2 gap-1">
                    <div className="h-1.5 bg-[#080A12] border border-white/10 overflow-hidden" title="Ego Energy">
                      <div
                        className={`h-full transition-all duration-200 ${
                          hero.energy >= 100 ? 'bg-amber-400' : 'bg-sky-400'
                        }`}
                        style={{ width: `${hero.energy}%` }}
                      />
                    </div>
                    <div className="h-1.5 bg-[#080A12] border border-white/10 overflow-hidden" title="Chaos Stress">
                      <div
                        className={`h-full transition-all duration-200 ${
                          hero.stress >= 80
                            ? 'bg-rose-500'
                            : hero.stress >= 45
                              ? 'bg-fuchsia-500'
                              : 'bg-violet-500'
                        }`}
                        style={{ width: `${hero.stress}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={() => {
            soundFx.tap();
            onOpenMore();
          }}
          className="w-20 sm:w-28 bg-gradient-to-b from-[#3B82F6] to-[#1D4ED8] hover:from-[#60A5FA] hover:to-[#2563EB] text-white pixel-btn px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0"
        >
          <span className="text-[9px] font-mono font-bold bg-[#0B0C10]/85 text-sky-200 px-1.5 py-0.5 leading-none">
            MENU
          </span>
          <MoreHorizontal className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          <span
            className="text-[10px] sm:text-xs font-bold tracking-wide"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            MORE
          </span>
        </button>
      </div>

      {/* HSR ASTRAL SIMULATION SECTOR SELECTOR MODAL */}
      {showStagePicker && (
        <div className="absolute inset-0 z-40 bg-[#05070E]/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-4xl max-h-[88dvh] bg-[#0B0F1D] border border-[#D9B675]/50 shadow-[0_24px_60px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 sm:px-6 py-3 bg-[#10162B] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Map className="w-5 h-5 text-[#D9B675]" />
                <div>
                  <h2
                    className="text-sm sm:text-base font-bold text-[#F3EFE6] tracking-wide"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    STAR RAIL SECTOR NAVIGATION · CHAOS ANOMALIES
                  </h2>
                  <div className="text-[10px] font-mono text-slate-400">
                    CLEARED {save.clearedStages.length}/{STAGES.length} SECTORS · TEAM PWR{' '}
                    <span className="text-[#FDE68A]">{teamPower.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {(['ALL', 'Chapter 1', 'Chapter 2'] as const).map((chap) => (
                  <button
                    key={chap}
                    onClick={() => {
                      soundFx.tap();
                      setStageChapterFilter(chap);
                    }}
                    className={`px-2.5 py-1 text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                      stageChapterFilter === chap
                        ? 'bg-[#D9B675] text-[#090B14] border-[#FDE68A]'
                        : 'bg-[#161D35] text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {chap === 'ALL' ? 'ALL' : chap.toUpperCase()}
                  </button>
                ))}
                <button
                  onClick={() => {
                    soundFx.tap();
                    setShowStagePicker(false);
                  }}
                  aria-label="Close Stage Navigation"
                  className="ml-1 w-8 h-8 bg-[#182038] hover:bg-rose-600/80 border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Split Content */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-y-auto md:overflow-hidden">
              {/* Left 5 Cols: Sector List */}
              <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-white/10 p-3 space-y-2 md:overflow-y-auto">
                {filteredStages.map((st) => {
                  const isCurrent = st.id === stage.id;
                  const isSelected = st.id === previewStage.id;
                  const isCleared = save.clearedStages.includes(st.id);
                  const underPower = teamPower < st.recommendedPower;

                  return (
                    <button
                      key={st.id}
                      onClick={() => {
                        soundFx.tap();
                        setPreviewStageId(st.id);
                      }}
                      className={`w-full text-left p-2.5 border transition-all cursor-pointer flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#17213E] border-[#D9B675] shadow-[inset_3px_0_0_#D9B675]'
                          : 'bg-[#11172A]/85 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="relative w-16 h-12 shrink-0 border border-white/15 overflow-hidden bg-black">
                        <img
                          src={st.backgroundImage}
                          alt={st.name}
                          className="w-full h-full object-cover pixelated opacity-85"
                        />
                        {st.isBossStage && (
                          <span className="absolute top-0.5 left-0.5 px-1 bg-rose-600 text-white text-[8px] font-mono font-bold">
                            BOSS
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-mono text-[#D9B675] uppercase">
                            {st.chapter}
                          </span>
                          {isCurrent ? (
                            <span className="text-[9px] font-mono px-1.5 bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
                              ACTIVE
                            </span>
                          ) : isCleared ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : null}
                        </div>
                        <div className="text-xs font-bold text-[#F3EFE6] truncate">{st.name}</div>
                        <div className="flex items-center justify-between text-[10px] font-mono mt-0.5">
                          <span className={underPower ? 'text-rose-300' : 'text-emerald-300'}>
                            REC {st.recommendedPower.toLocaleString()}
                          </span>
                          {st.chaosAnomaly && (
                            <span className="text-violet-300 truncate max-w-[110px]">
                              ✦ {st.chaosAnomaly.name}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right 7 Cols: Sector Tactical Briefing */}
              <div className="md:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4 md:overflow-y-auto bg-[#0D1223]">
                <div className="space-y-4">
                  {/* Arena Preview Header */}
                  <div className="relative h-28 sm:h-32 border border-white/15 overflow-hidden bg-black">
                    <img
                      src={previewStage.backgroundImage}
                      alt={previewStage.name}
                      className="w-full h-full object-cover object-bottom pixelated opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D1223] via-[#0D1223]/40 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono text-[#D9B675] uppercase">
                          {previewStage.chapter} · SECTOR {previewStage.id}
                        </div>
                        <h3
                          className="text-base sm:text-lg font-bold text-white"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {previewStage.name}
                        </h3>
                      </div>
                      <div className="text-right font-mono text-[11px]">
                        <div className="text-slate-300">REC PWR</div>
                        <div
                          className={`font-bold ${
                            teamPower >= previewStage.recommendedPower ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {previewStage.recommendedPower.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Chaos Zero Anomaly Box */}
                  {previewStage.chaosAnomaly && (
                    <div className="bg-[#181330] border border-violet-400/50 p-3 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-bold text-violet-200">
                          CHAOS ANOMALY: {previewStage.chaosAnomaly.name}
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                          {previewStage.chaosAnomaly.description}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Hostile Signatures */}
                  <div>
                    <div className="text-[10px] font-mono font-bold text-slate-400 uppercase mb-2">
                      HOSTILE SIGNATURES ({previewStage.enemies.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {previewStage.enemies.map((en) => (
                        <div
                          key={en.id}
                          className={`p-2 bg-[#12182D] border ${
                            en.isBoss ? 'border-rose-500/70' : 'border-white/10'
                          } flex items-center gap-2`}
                        >
                          <div className="shrink-0 w-10 h-10 bg-[#090C16] border border-white/10 flex items-center justify-center">
                            <PixelSprite enemy={en} anim="IDLE" size={38} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">
                              {en.isBoss ? '★ ' : ''}
                              {en.name}
                            </div>
                            <div className="text-[9px] font-mono text-slate-400">
                              LV{en.level} · HP {en.hp.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Clear Rewards */}
                  <div>
                    <div className="text-[10px] font-mono font-bold text-slate-400 uppercase mb-2">
                      SECTOR CLEAR REWARDS
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs">
                      <div className="bg-[#12182D] border border-white/10 p-2">
                        <div className="text-[9px] text-slate-400">EXP</div>
                        <div className="font-bold text-sky-300">+{previewStage.rewards.exp}</div>
                      </div>
                      <div className="bg-[#12182D] border border-white/10 p-2">
                        <div className="text-[9px] text-slate-400">CREDITS</div>
                        <div className="font-bold text-[#FDE68A]">+{previewStage.rewards.gold}</div>
                      </div>
                      <div className="bg-[#12182D] border border-white/10 p-2">
                        <div className="text-[9px] text-slate-400">GEMS</div>
                        <div className="font-bold text-rose-300">+{previewStage.rewards.gems}</div>
                      </div>
                      <div className="bg-[#12182D] border border-white/10 p-2">
                        <div className="text-[9px] text-slate-400">RELIC DROP</div>
                        <div className="font-bold text-emerald-300">
                          {Math.round(previewStage.rewards.dropChance * 100)}%
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    onClick={() => {
                      soundFx.tap();
                      setShowStagePicker(false);
                    }}
                    className="min-h-[42px] px-4 py-2 bg-[#1B223A] text-slate-300 text-xs font-bold border border-white/15 cursor-pointer"
                  >
                    CANCEL
                  </button>
                  <button
                    onClick={() => {
                      soundFx.buff();
                      onSelectStage(previewStage.id);
                      setShowStagePicker(false);
                    }}
                    className="min-h-[42px] px-5 py-2 bg-gradient-to-r from-[#D9B675] to-[#F3CF86] text-[#090B14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    <span>
                      {previewStage.id === stage.id
                        ? `RESTART SECTOR ${previewStage.id}`
                        : `WARP TO SECTOR ${previewStage.id}`}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT MODAL */}
      {resultSummary && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#111526] border border-[#D9B675] shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-6 space-y-4 text-center">
            <div className="flex justify-center">
              {resultSummary.outcome === 'VICTORY' ? (
                <Trophy className="w-10 h-10 text-amber-400" />
              ) : (
                <Skull className="w-10 h-10 text-rose-400" />
              )}
            </div>
            <h2
              className={`text-2xl font-bold ${
                resultSummary.outcome === 'VICTORY' ? 'text-amber-300' : 'text-rose-400'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {resultSummary.outcome === 'VICTORY' ? 'VICTORY' : 'DEFEAT'}
            </h2>
            <p className="text-xs text-slate-300">{resultSummary.stage.name}</p>

            {resultSummary.outcome === 'VICTORY' && (
              <div className="grid grid-cols-3 gap-2 text-xs bg-[#0B0D14] border border-white/10 p-3">
                <div>
                  <div className="text-slate-400">EXP</div>
                  <div className="font-mono tabular-nums font-bold text-sky-300">+{resultSummary.expGained}</div>
                </div>
                <div>
                  <div className="text-slate-400">Credits</div>
                  <div className="font-mono tabular-nums font-bold text-amber-300">+{resultSummary.goldGained}</div>
                </div>
                <div>
                  <div className="text-slate-400">Gems</div>
                  <div className="font-mono tabular-nums font-bold text-rose-300">+{resultSummary.gemsGained}</div>
                </div>
              </div>
            )}

            {resultSummary.droppedItem && (
              <div className="text-xs bg-amber-950/60 border border-amber-500 p-2.5 text-amber-200">
                Drop: {resultSummary.droppedItem.name} ({resultSummary.droppedItem.rarity})
              </div>
            )}

            {resultSummary.outcome === 'VICTORY' && nextStage && (
              <div className="text-xs font-mono bg-[#0E111E] border border-[#2C3352] p-2 text-emerald-300">
                {autoAdvanceSec !== null
                  ? `กำลังไปยังด่าน ${nextStage.name} อัตโนมัติใน ${autoAdvanceSec} วิ...`
                  : `พร้อมไปยังด่านถัดไป: ${nextStage.name}`}
              </div>
            )}

            {resultSummary.outcome === 'VICTORY' && !nextStage && (
              <div className="text-xs font-mono bg-amber-950/40 border border-amber-500/60 p-2 text-amber-200">
                เคลียร์ครบทุกด่านใน Chapter 1–2 แล้ว! กดเล่นซ้ำหรือเลือกด่านเพื่อฟาร์มรางวัลต่อได้
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {resultSummary.outcome === 'VICTORY' && nextStage && (
                <button
                  onClick={() => {
                    soundFx.tap();
                    setAutoAdvanceSec(null);
                    onSelectStage(nextStage.id);
                  }}
                  className="min-h-[44px] px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#0B0C10] font-bold text-sm pixel-btn cursor-pointer whitespace-nowrap"
                >
                  ไปด่าน {nextStage.id} ทันที →
                </button>
              )}
              <button
                onClick={() => {
                  soundFx.tap();
                  setAutoAdvanceSec(null);
                  startStageBattle(stage);
                }}
                className="min-h-[44px] px-5 py-2 bg-amber-500 hover:bg-amber-400 text-[#0B0C10] font-bold text-sm pixel-btn cursor-pointer whitespace-nowrap"
              >
                {resultSummary.outcome === 'VICTORY' ? 'เล่นด่านนี้ซ้ำ' : 'ลองใหม่'}
              </button>
              {resultSummary.outcome === 'VICTORY' && nextStage && autoAdvanceSec !== null && (
                <button
                  onClick={() => {
                    soundFx.tap();
                    setAutoAdvanceSec(null);
                  }}
                  className="min-h-[44px] px-4 py-2 bg-[#23293D] text-slate-200 text-xs font-semibold pixel-btn cursor-pointer whitespace-nowrap"
                >
                  หยุดเปลี่ยนด่านอัตโนมัติ
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
