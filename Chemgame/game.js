/**
 * Chem Survival Academy — Main Entry Point
 *
 * Features:
 * - Login / Register screen with Nickname & Password
 * - 1280x720 Landscape pixel-art Earth survival world (3200x2400)
 * - 13 THPT chemicals matched to real-world environments & 12 textbook reactions
 * - Kho đồ (raw chemicals + reaction products), HP & chasing Slime monsters
 * - Grade 10–12 Level progression (Level 1 -> Level 2 -> Level 3) & Sổ tay Ôn tập
 * - Integrated AI Chemistry Tutor (lib.llm)
 */

import {
  DEFAULT_CONFIG,
  normalizeConfig,
  createWorldState,
  respawnPlayer,
  stepWorld,
  selectChemicalForSlot,
  clearSlot,
  cycleReactionCondition,
  triggerReaction,
  startRace,
  setLevel,
  loadProgressIntoState,
  exportProgressFromState,
  depositToHome,
  withdrawFromHome,
  enterBuilding,
  exitBuilding,
  interactInteriorStation,
  useBandage,
  attackMonsters,
  renameCharacter,
  setCharacterGender,
  craftChemBomb,
  throwChemBomb,
  mineNearbyOre,
  startVersusMode,
  triggerVersusReaction,
  versusAttack,
  selectVersusChemical,
  clearVersusSlot,
  cycleVersusCondition,
  openTreasureChest,
  submitTreasurePassword,
} from './src/world.js';
import {
  createEffectsState,
  spawnReactionEffect,
  spawnPickupEffect,
  stepEffects,
} from './src/effects.js';
import { renderFrame } from './src/renderer.js';
import { createInputController } from './src/input.js';
import { UI_RECTS } from './src/layout.js';
import { getLevelProgress } from './src/progression.js';
import {
  setupHomeOverlay,
  setupAuthOverlay,
  setupAiOverlay,
  setupLeaderboardOverlay,
  setupLibraryOverlay,
  setupChestOverlay,
  saveAccountProgress,
  hydrateCloudAccounts,
  pushCloudSnapshot,
  saveAutoUser,
  loadAutoUser,
  getSavedAccount,
} from './src/ui_overlays.js';

let activeCleanup = null;

function loadSprites() {
  const keys = ['player_sprite', 'player_female_sprite', 'monster_sprite', 'tree_sprite', 'house_sprite', 'flask_sprite'];
  const sprites = {};
  for (const key of keys) {
    const asset = lib.getAsset(key);
    if (asset && asset.url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = asset.url;
      sprites[key] = img;
    }
  }
  return sprites;
}

function ensureConfigDefaults() {
  if (!window.gameConfig || typeof window.gameConfig !== 'object') {
    window.gameConfig = {};
  }
  const normalized = normalizeConfig(window.gameConfig);
  if (!Number.isFinite(window.gameConfig.moveSpeed)) {
    window.gameConfig.moveSpeed = normalized.moveSpeed;
  }
  if (!Number.isFinite(window.gameConfig.gatherRadius)) {
    window.gameConfig.gatherRadius = normalized.gatherRadius;
  }
  if (!window.gameConfig.playerStart) {
    window.gameConfig.playerStart = { ...normalized.playerStart };
  }
  if (!Array.isArray(window.gameConfig.nodes) || window.gameConfig.nodes.length === 0) {
    window.gameConfig.nodes = DEFAULT_CONFIG.nodes.map((n) => ({ ...n }));
  }
}

function run(mode) {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  ensureConfigDefaults();

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const currentMode = mode === 'edit' ? 'edit' : 'play';

  const sprites = loadSprites();
  let state = createWorldState(window.gameConfig);
  const effects = createEffectsState();

  function persistProgress() {
    if (state.versusMode) return;
    const progress = exportProgressFromState(state);
    saveAccountProgress(state.nickname, progress);
    pushCloudSnapshot(state.nickname, progress);
  }

  const aiOverlay = setupAiOverlay({
    getState: () => state,
    onClose: () => {
      state.aiOpen = false;
    },
  });

  const leaderboardOverlay = setupLeaderboardOverlay({
    getState: () => state,
    onRenameCharacter: (newName) => {
      const res = renameCharacter(state, newName);
      if (res.ok) {
        persistProgress();
        return true;
      }
      return false;
    },
    onChangeGender: (gender) => {
      setCharacterGender(state, gender);
      persistProgress();
    },
    onClose: () => {
      state.leaderboardOpen = false;
    },
  });

  const libraryOverlay = setupLibraryOverlay({
    onClose: () => {
      state.libraryOpen = false;
    },
  });

  const chestOverlay = setupChestOverlay({
    onSubmitPassword: (ans) => {
      const res = submitTreasurePassword(state, ans);
      if (res.ok) {
        persistProgress();
      }
      return res;
    },
    onClose: () => {
      state.activeChest = null;
    },
  });

  let homeOverlay = null;

  function enterGameWithAccount(account) {
    state = createWorldState(window.gameConfig);
    state.homeScreenOpen = false;
    state.authOpen = false;
    loadProgressIntoState(state, account.progress, account.nickname);
    state.banner = {
      equation: `Xin chào, ${state.characterName || account.nickname}!`,
      phenomenonVi: `Level ${state.level} · Đã tự động tải tiến trình của bạn`,
      color: '#38bdf8',
      timer: 3.4,
      maxTimer: 3.4,
      isSuccess: true,
    };
  }

  const authOverlay = setupAuthOverlay({
    onAuthenticated: (account) => {
      enterGameWithAccount(account);
    },
    onBack: () => {
      state.authOpen = false;
      state.homeScreenOpen = true;
      homeOverlay.open();
    },
  });

  homeOverlay = setupHomeOverlay({
    onPlay: () => {
      state.homeScreenOpen = false;
      const autoNick = loadAutoUser();
      const savedAcc = getSavedAccount(autoNick);
      if (savedAcc) {
        enterGameWithAccount(savedAcc);
        return;
      }
      state.authOpen = true;
      authOverlay.open();
    },
    onPlay2P: () => {
      state = createWorldState(window.gameConfig);
      startVersusMode(state);
    },
  });

  if (currentMode === 'play') {
    state.homeScreenOpen = true;
    state.authOpen = false;
    homeOverlay.open();
    authOverlay.close();
    hydrateCloudAccounts();
  } else {
    state.homeScreenOpen = false;
    state.authOpen = false;
    homeOverlay.close();
    authOverlay.close();
    aiOverlay.close();
  }

  lib.showGameParameters({
    name: 'Chem Survival Academy',
    params: {
      'Tốc độ di chuyển': {
        key: 'moveSpeed',
        type: 'slider',
        min: 140,
        max: 450,
        step: 10,
        onChange: (val) => {
          window.gameConfig.moveSpeed = val;
          state.config.moveSpeed = val;
        },
      },
      'Phạm vi thu thập': {
        key: 'gatherRadius',
        type: 'slider',
        min: 44,
        max: 110,
        step: 4,
        onChange: (val) => {
          window.gameConfig.gatherRadius = val;
          state.config.gatherRadius = val;
        },
      },
    },
  });

  const input = createInputController(canvas, {
    getMode: () => currentMode,
    getState: () => state,
    isLevelComplete: () => getLevelProgress(state.unlockedReactions, state.level).isComplete,
    onStartRace: () => {
      startRace(state);
      lib.haptics.play('success');
    },
    onToggleFullscreen: () => {
      const el = document.documentElement;
      const reqFs = el.requestFullscreen || el.webkitRequestFullscreen;
      const exitFs = document.exitFullscreen || document.webkitExitFullscreen;
      try {
        if (!document.fullscreenElement && !document.webkitFullscreenElement) {
          if (reqFs) {
            const p = reqFs.call(el);
            if (p && typeof p.catch === 'function') {
              p.catch(() => {
                state.banner = {
                  equation: 'TRÌNH DUYỆT ĐANG KHÓA FULLSCREEN TRONG KHUNG NÀY',
                  phenomenonVi: 'Hãy bấm phím F11 (hoặc mở trang chơi game) để phóng to toàn màn hình!',
                  color: '#38bdf8',
                  timer: 3.8,
                  maxTimer: 3.8,
                  isSuccess: false,
                };
              });
            }
          }
        } else if (exitFs) {
          exitFs.call(document)?.catch?.(() => {});
        }
      } catch {
        state.banner = {
          equation: 'NHẤN F11 ĐỂ PHÓNG TO TOÀN MÀN HÌNH',
          phenomenonVi: 'Khung xem trước không cho phép tự động bật Fullscreen.',
          color: '#38bdf8',
          timer: 3.5,
          maxTimer: 3.5,
          isSuccess: false,
        };
      }
      lib.haptics.play('tick');
    },
    onToggleLabBench: (forceOpen) => {
      state.labBenchOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.labBenchOpen;
      lib.haptics.play('tick');
    },
    onLabToggleLamp: () => {
      state.lampOn = !state.lampOn;
      lib.haptics.play('tick');
    },
    onLabToggleCatalyst: (cat) => {
      state.catalyst = state.catalyst === cat ? 'none' : cat;
      lib.haptics.play('tick');
    },
    onLabToggleStir: () => {
      state.stirred = !state.stirred;
      lib.haptics.play('tick');
    },
    onSelectChemical: (chemId) => {
      if (selectChemicalForSlot(state, chemId)) {
        lib.haptics.play('tick');
        if (state.slots[0] && state.slots[1]) {
          state.inventoryOpen = false;
        }
      }
    },
    onInspectChemical: (chemId) => {
      state.selectedChemInfo = chemId;
      if (!state.tutorialDone && state.tutorialStep === 1) {
        state.tutorialStep = 2;
      }
      lib.haptics.play('tick');
    },
    onCycleCondition: () => {
      cycleReactionCondition(state);
      lib.haptics.play('tick');
    },
    onSkipTutorial: () => {
      state.tutorialDone = true;
      state.tutorialStep = 4;
      persistProgress();
      lib.haptics.play('tap');
    },
    onClearSlot: (slotIndex) => {
      if (clearSlot(state, slotIndex)) {
        lib.haptics.play('tick');
      }
    },
    onToggleInventory: (forceOpen) => {
      state.inventoryOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.inventoryOpen;
      if (state.inventoryOpen) {
        state.notebookOpen = false;
        state.homeOpen = false;
      }
      lib.haptics.play('tick');
    },
    onSwitchInventoryTab: (tab) => {
      state.inventoryTab = tab;
      lib.haptics.play('tick');
    },
    onToggleHome: (forceOpen) => {
      state.homeOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.homeOpen;
      if (state.homeOpen) {
        state.inventoryOpen = false;
        state.notebookOpen = false;
      }
      lib.haptics.play('tick');
    },
    onSwitchHomeTab: (tab) => {
      state.homeTab = tab;
      lib.haptics.play('tick');
    },
    onHomeItemAction: (chemId) => {
      const ok = state.homeTab === 'deposit'
        ? depositToHome(state, chemId, 1)
        : withdrawFromHome(state, chemId, 1);
      if (ok) {
        persistProgress();
        lib.haptics.play('tap');
      }
    },
    onEnterBuilding: (buildingId) => {
      if (enterBuilding(state, buildingId)) {
        lib.haptics.play('tap');
      }
    },
    onExitBuilding: () => {
      if (exitBuilding(state)) {
        lib.haptics.play('tap');
      }
    },
    onInteractStation: () => {
      const res = interactInteriorStation(state);
      if (res.ok) {
        lib.haptics.play('success');
        if (res.type === 'lab_bench') {
          state.labBenchOpen = true;
        } else if (res.type === 'library_books') {
          libraryOverlay.open();
        }
      }
    },
    onOpenChest: () => {
      if (!state.nearChest) return;
      const opened = openTreasureChest(state, state.nearChest);
      if (opened) {
        chestOverlay.open(opened.question);
        lib.haptics.play('tap');
      }
    },
    onAttack: () => {
      const res = attackMonsters(state);
      if (state.hasWeapon && !state.currentInterior) {
        lib.haptics.play(res.hit ? 'thud' : 'tick');
      }
    },
    onUseBandage: () => {
      if (useBandage(state)) {
        lib.haptics.play('success');
      }
    },
    onCraftBomb: (chemId) => {
      if (craftChemBomb(state, chemId)) {
        persistProgress();
        lib.haptics.play('success');
      }
    },
    onThrowBomb: () => {
      const ok = throwChemBomb(state, (bx, by) => {
        spawnReactionEffect(effects, bx, by, { effectType: 'gas_fire', primaryColor: '#bef264' });
        lib.haptics.play('thud');
      });
      if (ok) lib.haptics.play('tap');
    },
    onMineOre: () => {
      const res = mineNearbyOre(state);
      if (res.hit) {
        spawnPickupEffect(effects, res.node.x, res.node.y, res.chem.color);
        lib.haptics.play(res.broken ? 'success' : 'tap');
      }
    },
    onVersusSelect: (playerNum, chemId) => {
      if (selectVersusChemical(state, playerNum, chemId)) {
        lib.haptics.play('tick');
        const slots = playerNum === 2 ? state.p2.slots : state.slots;
        if (slots[0] && slots[1]) {
          if (playerNum === 2) state.p2.bagOpen = false;
          else state.p1VersusBagOpen = false;
        }
      }
    },
    onVersusClear: (playerNum, idx) => {
      if (clearVersusSlot(state, playerNum, idx)) lib.haptics.play('tick');
    },
    onVersusCycleCond: (playerNum) => {
      cycleVersusCondition(state, playerNum);
      lib.haptics.play('tick');
    },
    onVersusToggleBag: (playerNum) => {
      if (playerNum === 2) state.p2.bagOpen = !state.p2.bagOpen;
      else state.p1VersusBagOpen = !state.p1VersusBagOpen;
      lib.haptics.play('tick');
    },
    onVersusReact: (playerNum) => {
      const res = triggerVersusReaction(state, playerNum);
      if (res.ok) {
        const actor = playerNum === 2 ? state.p2 : state.player;
        spawnReactionEffect(effects, actor.x, actor.y - 16, res.reaction, Math.random, 'world');
        lib.haptics.play('success');
      } else {
        lib.haptics.play('warning');
      }
    },
    onVersusAttack: (attackerNum) => {
      const hit = versusAttack(state, attackerNum);
      lib.haptics.play(hit ? 'thud' : 'tick');
    },
    onVersusReplay: () => {
      state = createWorldState(window.gameConfig);
      startVersusMode(state);
      lib.haptics.play('success');
    },
    onToggleNotebook: (forceOpen) => {
      state.notebookOpen = typeof forceOpen === 'boolean' ? forceOpen : !state.notebookOpen;
      if (state.notebookOpen) {
        state.inventoryOpen = false;
        state.homeOpen = false;
      }
      lib.haptics.play('tick');
    },
    onSwitchNotebookTab: (lvl) => {
      state.notebookTab = lvl;
      lib.haptics.play('tick');
    },
    onSwitchLevel: (lvl) => {
      if (setLevel(state, lvl)) {
        state.notebookOpen = false;
        persistProgress();
        lib.haptics.play('success');
        state.banner = {
          equation: `CHUYỂN SANG LEVEL ${lvl} (LỚP ${lvl + 9})`,
          phenomenonVi: 'Khám phá các phản ứng hóa học mới!',
          color: '#10b981',
          timer: 3.0,
          maxTimer: 3.0,
          isSuccess: true,
        };
      } else {
        lib.haptics.play('warning');
      }
    },
    onTryNextLevel: () => {
      const prog = getLevelProgress(state.unlockedReactions, state.level);
      if (prog.isComplete && state.level < 5 && setLevel(state, state.level + 1)) {
        persistProgress();
        lib.haptics.play('success');
        state.banner = {
          equation: `CHÚC MỪNG! ĐÃ LÊN LEVEL ${state.level}`,
          phenomenonVi: 'Tiếp tục thu thập & ôn tập chương mới Hóa học 12!',
          color: '#10b981',
          timer: 3.4,
          maxTimer: 3.4,
          isSuccess: true,
        };
        return true;
      }
      return false;
    },
    onOpenAi: () => {
      state.aiOpen = true;
      aiOverlay.open();
      lib.haptics.play('tick');
    },
    onOpenLeaderboard: () => {
      state.leaderboardOpen = true;
      leaderboardOverlay.open();
      lib.haptics.play('tick');
    },
    onLogout: () => {
      persistProgress();
      saveAutoUser('');
      pushCloudSnapshot('', null);
      state = createWorldState(window.gameConfig);
      state.homeScreenOpen = true;
      state.authOpen = false;
      aiOverlay.close();
      leaderboardOverlay.close();
      authOverlay.close();
      homeOverlay.open();
      lib.haptics.play('tap');
    },
    onRespawn: () => {
      respawnPlayer(state);
      lib.haptics.play('success');
    },
    onTriggerReaction: () => {
      const result = triggerReaction(state);
      if (result.incomplete || result.labRequired || result.wrongCondition) {
        if (result.labRequired || result.wrongCondition) {
          lib.haptics.play('warning');
        }
        return;
      }
      const flaskNeckX = UI_RECTS.flask.x + UI_RECTS.flask.w / 2;
      const flaskNeckY = UI_RECTS.flask.y + 18;
      if (result.ok) {
        state.labBenchOpen = false;
        spawnReactionEffect(effects, state.player.x, state.player.y - 16, result.reaction, Math.random, 'world');
        spawnReactionEffect(effects, flaskNeckX, flaskNeckY, result.reaction, Math.random, 'flask');
        persistProgress(result.raceCompletedTimeSec);
        lib.addPlayerScoreToLeaderboard?.(state.score).catch(() => {});
        lib.haptics.play('success');
      } else {
        spawnReactionEffect(effects, state.player.x, state.player.y - 16, null, Math.random, 'world');
        spawnReactionEffect(effects, flaskNeckX, flaskNeckY, null, Math.random, 'flask');
        lib.haptics.play('tap');
      }
    },
    onEditDrag: (target, x, y) => {
      if (target.type === 'player') {
        state.player.x = x;
        state.player.y = y;
        window.gameConfig.playerStart = { x, y };
      } else if (target.type === 'node' && state.nodes[target.index]) {
        state.nodes[target.index].x = x;
        state.nodes[target.index].y = y;
        if (window.gameConfig.nodes[target.index]) {
          window.gameConfig.nodes[target.index].x = x;
          window.gameConfig.nodes[target.index].y = y;
        }
      }
    },
  });

  let rafId = 0;
  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.11);
    lastTime = now;

    if (currentMode === 'play') {
      const { gathered, hitByMonster } = stepWorld(state, input.getMoveInput(), dt, input.getMoveInputP2());
      for (const item of gathered) {
        spawnPickupEffect(effects, item.node.x, item.node.y, item.chem.color);
        lib.haptics.play('tap');
      }
      if (hitByMonster) {
        lib.haptics.play('thud');
      }
      stepEffects(effects, dt);
    }

    renderFrame(ctx, state, effects, input.uiState, currentMode, sprites);
    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  activeCleanup = () => {
    cancelAnimationFrame(rafId);
    input.destroy();
    homeOverlay.close();
    authOverlay.close();
    aiOverlay.close();
    leaderboardOverlay.close();
    libraryOverlay.close();
    chestOverlay.close();
  };
}

window.run = run;
