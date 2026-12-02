/**
 * Chem Survival Academy — Landscape (1280x720) Touch, Keyboard & Edit Input
 *
 * Maps portrait 720x1280 rotated-90deg pointer coordinates into 1280x720 landscape canvas space.
 * Handles:
 * - Game Over Respawn tap
 * - Kho đồ (Inventory) modal tabs, close button, and item selection
 * - Lab Dock taps (Slots, Bình phản ứng, PHẢN ỨNG, KHO ĐỒ)
 * - Virtual Joystick on playfield + WASD/Arrow keys
 * - Edit-mode dragging of player spawn and chemical nodes
 */

import { WORLD_WIDTH, WORLD_HEIGHT, NODE_RADIUS, PLAYER_RADIUS } from './world.js';
import { LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT, UI_RECTS, getInventoryGridRects, getHomeGridRects, getVersusBagRects, hitRect } from './layout.js';

const JOYSTICK_MAX_RADIUS = 56;

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const uiState = {
    joystick: {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currentX: 0,
      currentY: 0,
      vx: 0,
      vy: 0,
    },
    joystickP2: {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currentX: 0,
      currentY: 0,
      vx: 0,
      vy: 0,
    },
    selectedEditTarget: null,
    editDragPointerId: null,
  };

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * LANDSCAPE_WIDTH,
      y: ((clientY - rect.top) / rect.height) * LANDSCAPE_HEIGHT,
    };
  }

  function onPointerDown(e) {
    e.preventDefault();
    const { x, y } = toCanvasCoords(e.clientX, e.clientY);
    const mode = callbacks.getMode();

    if (mode === 'edit') {
      handleEditPointerDown(e.pointerId, x, y);
      return;
    }

    const state = callbacks.getState();

    // 0. If HTML Home, Auth, AI, Library, Chest, or Leaderboard modal is open, ignore canvas taps
    if (state.homeScreenOpen || state.authOpen || state.aiOpen || state.leaderboardOpen || state.libraryOpen || state.activeChest) {
      return;
    }

    // 1. Game Over / Versus Over overlay
    if (state.versusOver) {
      if (hitRect(x, y, UI_RECTS.versusReplayBtn)) { callbacks.onVersusReplay(); return; }
      if (hitRect(x, y, UI_RECTS.versusHomeBtn)) { callbacks.onLogout(); return; }
      return;
    }

    if (state.versusMode) {
      if (hitRect(x, y, { x: UI_RECTS.logoutBtn.x, y: 16, w: UI_RECTS.logoutBtn.w, h: UI_RECTS.logoutBtn.h })) {
        callbacks.onLogout();
        return;
      }
      if (state.p1VersusBagOpen && x < 640) {
        for (const item of getVersusBagRects(1, state.inventory)) {
          if (hitRect(x, y, item)) { callbacks.onVersusSelect(1, item.chemId); return; }
        }
      }
      if (state.p2.bagOpen && x >= 640) {
        for (const item of getVersusBagRects(2, state.p2.inventory)) {
          if (hitRect(x, y, item)) { callbacks.onVersusSelect(2, item.chemId); return; }
        }
      }
      if (hitRect(x, y, UI_RECTS.p1Slot0)) { callbacks.onVersusClear(1, 0); return; }
      if (hitRect(x, y, UI_RECTS.p1Slot1)) { callbacks.onVersusClear(1, 1); return; }
      if (hitRect(x, y, UI_RECTS.p1CondBtn)) { callbacks.onVersusCycleCond(1); return; }
      if (hitRect(x, y, UI_RECTS.p1BagBtn)) { callbacks.onVersusToggleBag(1); return; }
      if (hitRect(x, y, UI_RECTS.p1ReactBtn)) { callbacks.onVersusReact(1); return; }
      if (hitRect(x, y, UI_RECTS.p1AtkBtn)) { callbacks.onVersusAttack(1); return; }

      if (hitRect(x, y, UI_RECTS.p2Slot0)) { callbacks.onVersusClear(2, 0); return; }
      if (hitRect(x, y, UI_RECTS.p2Slot1)) { callbacks.onVersusClear(2, 1); return; }
      if (hitRect(x, y, UI_RECTS.p2CondBtn)) { callbacks.onVersusCycleCond(2); return; }
      if (hitRect(x, y, UI_RECTS.p2BagBtn)) { callbacks.onVersusToggleBag(2); return; }
      if (hitRect(x, y, UI_RECTS.p2ReactBtn)) { callbacks.onVersusReact(2); return; }
      if (hitRect(x, y, UI_RECTS.p2AtkBtn)) { callbacks.onVersusAttack(2); return; }

      const jTarget = x >= 640 ? uiState.joystickP2 : uiState.joystick;
      if (!jTarget.active) {
        jTarget.active = true;
        jTarget.pointerId = e.pointerId;
        jTarget.originX = x;
        jTarget.originY = y;
        jTarget.currentX = x;
        jTarget.currentY = y;
        jTarget.vx = 0;
        jTarget.vy = 0;
        canvas.setPointerCapture?.(e.pointerId);
      }
      return;
    }

    if (state.gameOver) {
      if (hitRect(x, y, UI_RECTS.respawnBtn)) {
        callbacks.onRespawn();
      }
      return;
    }

    // 2. Sổ tay Ôn tập & Chuyển Level modal
    if (state.notebookOpen) {
      if (hitRect(x, y, UI_RECTS.closeNbBtn) || !hitRect(x, y, UI_RECTS.notebookModal)) {
        callbacks.onToggleNotebook(false);
        return;
      }
      if (hitRect(x, y, UI_RECTS.nbTab1)) { callbacks.onSwitchNotebookTab(1); return; }
      if (hitRect(x, y, UI_RECTS.nbTab2)) { callbacks.onSwitchNotebookTab(2); return; }
      if (hitRect(x, y, UI_RECTS.nbTab3)) { callbacks.onSwitchNotebookTab(3); return; }
      if (hitRect(x, y, UI_RECTS.nbTab4)) { callbacks.onSwitchNotebookTab(4); return; }
      if (hitRect(x, y, UI_RECTS.nbTab5)) { callbacks.onSwitchNotebookTab(5); return; }
      if (hitRect(x, y, UI_RECTS.switchLevelBtn)) {
        callbacks.onSwitchLevel(state.notebookTab);
        return;
      }
      return;
    }

    // 2.2 Dedicated Lab Experiment Workbench modal
    if (state.labBenchOpen) {
      if (hitRect(x, y, UI_RECTS.closeLabBtn) || !hitRect(x, y, UI_RECTS.labBenchModal)) {
        callbacks.onToggleLabBench(false);
        return;
      }
      if (hitRect(x, y, UI_RECTS.labLampBtn)) { callbacks.onLabToggleLamp(); return; }
      if (hitRect(x, y, UI_RECTS.labCatH2SO4Btn)) { callbacks.onLabToggleCatalyst('h2so4'); return; }
      if (hitRect(x, y, UI_RECTS.labCatNH3Btn)) { callbacks.onLabToggleCatalyst('nh3'); return; }
      if (hitRect(x, y, UI_RECTS.labStirBtn)) { callbacks.onLabToggleStir(); return; }
      if (hitRect(x, y, UI_RECTS.labRunBtn)) { callbacks.onTriggerReaction(); return; }
      return;
    }

    // 2.5 Nhà & Tủ Sưu tầm modal
    if (state.homeOpen) {
      if (hitRect(x, y, UI_RECTS.closeHomeBtn) || !hitRect(x, y, UI_RECTS.homeModal)) {
        callbacks.onToggleHome(false);
        return;
      }
      if (hitRect(x, y, UI_RECTS.homeTabDeposit)) {
        callbacks.onSwitchHomeTab('deposit');
        return;
      }
      if (hitRect(x, y, UI_RECTS.homeTabWithdraw)) {
        callbacks.onSwitchHomeTab('withdraw');
        return;
      }
      for (const item of getHomeGridRects()) {
        if (hitRect(x, y, item)) {
          callbacks.onHomeItemAction(item.chemId);
          return;
        }
      }
      return;
    }

    // 3. Kho đồ (Inventory) modal
    if (state.inventoryOpen) {
      if (hitRect(x, y, UI_RECTS.closeBagBtn) || !hitRect(x, y, UI_RECTS.bagModal)) {
        callbacks.onToggleInventory(false);
        return;
      }
      if (hitRect(x, y, UI_RECTS.tabRaw)) {
        callbacks.onSwitchInventoryTab('raw');
        return;
      }
      if (hitRect(x, y, UI_RECTS.tabProduct)) {
        callbacks.onSwitchInventoryTab('product');
        return;
      }
      if (state.selectedChemInfo && hitRect(x, y, UI_RECTS.craftBombBtn)) {
        callbacks.onCraftBomb(state.selectedChemInfo);
        return;
      }
      if (state.selectedChemInfo && hitRect(x, y, UI_RECTS.useChemBtn)) {
        callbacks.onSelectChemical(state.selectedChemInfo);
        return;
      }
      for (const item of getInventoryGridRects(state.inventoryTab)) {
        if (hitRect(x, y, item)) {
          callbacks.onInspectChemical(item.chemId);
          return;
        }
      }
      return;
    }

    // 3.5 Tutorial Skip button
    if (!state.tutorialDone && hitRect(x, y, UI_RECTS.skipTutorialBtn)) {
      callbacks.onSkipTutorial();
      return;
    }

    // 4. Top HUD buttons (Level / Sổ tay / Next Level / Trợ lý AI)
    if (hitRect(x, y, UI_RECTS.levelBtn)) {
      callbacks.onToggleNotebook(true);
      return;
    }
    if (hitRect(x, y, UI_RECTS.nextLevelBtn) && callbacks.onTryNextLevel()) {
      return;
    }
    const raceY = state.level < 5 && callbacks.isLevelComplete() ? 216 : 164;
    if (hitRect(x, y, { x: UI_RECTS.raceBtn.x, y: raceY, w: UI_RECTS.raceBtn.w, h: UI_RECTS.raceBtn.h })) {
      callbacks.onStartRace();
      return;
    }
    if (hitRect(x, y, UI_RECTS.fullscreenBtn)) {
      callbacks.onToggleFullscreen();
      return;
    }
    if (hitRect(x, y, UI_RECTS.aiBtn)) {
      callbacks.onOpenAi();
      return;
    }
    if (hitRect(x, y, UI_RECTS.rankBtn)) {
      callbacks.onOpenLeaderboard();
      return;
    }
    if (hitRect(x, y, UI_RECTS.logoutBtn)) {
      callbacks.onLogout();
      return;
    }
    if (state.currentInterior) {
      if (hitRect(x, y, UI_RECTS.exitBtn)) {
        callbacks.onExitBuilding();
        return;
      }
      if (state.nearInteriorStation && hitRect(x, y, UI_RECTS.interactBtn)) {
        callbacks.onInteractStation();
        return;
      }
    } else if (state.nearDoorBuilding && hitRect(x, y, UI_RECTS.enterBtn)) {
      callbacks.onEnterBuilding(state.nearDoorBuilding.id);
      return;
    } else if (state.nearChest && hitRect(x, y, UI_RECTS.chestBtn)) {
      callbacks.onOpenChest();
      return;
    } else if (state.nearOreNode && hitRect(x, y, UI_RECTS.mineBtn)) {
      callbacks.onMineOre();
      return;
    }

    if (state.hasWeapon && !state.currentInterior && hitRect(x, y, UI_RECTS.attackBtn)) {
      callbacks.onAttack();
      return;
    }
    if (state.bandages > 0 && hitRect(x, y, UI_RECTS.healBtn)) {
      callbacks.onUseBandage();
      return;
    }
    if (state.chemBombs > 0 && !state.currentInterior && hitRect(x, y, UI_RECTS.bombBtn)) {
      callbacks.onThrowBomb();
      return;
    }

    // 5. Bottom-right Lab Dock
    if (hitRect(x, y, UI_RECTS.slot0)) {
      callbacks.onClearSlot(0);
      return;
    }
    if (hitRect(x, y, UI_RECTS.slot1)) {
      callbacks.onClearSlot(1);
      return;
    }
    if (hitRect(x, y, UI_RECTS.condBtn)) {
      callbacks.onCycleCondition();
      return;
    }
    if (hitRect(x, y, UI_RECTS.flask)) {
      if (state.currentInterior && (state.currentInterior.buildingId === 'lab_hq' || state.currentInterior.buildingId === 'academy_hq')) {
        callbacks.onToggleLabBench(true);
      } else {
        callbacks.onTriggerReaction();
      }
      return;
    }
    if (hitRect(x, y, UI_RECTS.reactBtn)) {
      callbacks.onTriggerReaction();
      return;
    }
    if (hitRect(x, y, UI_RECTS.bagBtn)) {
      callbacks.onToggleInventory(true);
      return;
    }

    // 4. Playfield touch -> Virtual Joystick
    if (!uiState.joystick.active) {
      uiState.joystick.active = true;
      uiState.joystick.pointerId = e.pointerId;
      uiState.joystick.originX = x;
      uiState.joystick.originY = y;
      uiState.joystick.currentX = x;
      uiState.joystick.currentY = y;
      uiState.joystick.vx = 0;
      uiState.joystick.vy = 0;
      canvas.setPointerCapture?.(e.pointerId);
    }
  }

  function onPointerMove(e) {
    const mode = callbacks.getMode();
    if (mode === 'edit') {
      if (uiState.editDragPointerId !== e.pointerId || !uiState.selectedEditTarget) return;
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      const state = callbacks.getState();
      const worldX = x + state.camera.x;
      const worldY = y + state.camera.y;
      const margin = 44;
      const cx = Math.max(margin, Math.min(WORLD_WIDTH - margin, Math.round(worldX)));
      const cy = Math.max(margin, Math.min(WORLD_HEIGHT - margin, Math.round(worldY)));
      callbacks.onEditDrag(uiState.selectedEditTarget, cx, cy);
      return;
    }

    for (const j of [uiState.joystick, uiState.joystickP2]) {
      if (!j.active || j.pointerId !== e.pointerId) continue;
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      const dx = x - j.originX;
      const dy = y - j.originY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS);
      const angle = Math.atan2(dy, dx);

      j.currentX = j.originX + Math.cos(angle) * clamped;
      j.currentY = j.originY + Math.sin(angle) * clamped;
      j.vx = dist > 6 ? (Math.cos(angle) * clamped) / JOYSTICK_MAX_RADIUS : 0;
      j.vy = dist > 6 ? (Math.sin(angle) * clamped) / JOYSTICK_MAX_RADIUS : 0;
    }
  }

  function onPointerUp(e) {
    if (uiState.editDragPointerId === e.pointerId) {
      uiState.editDragPointerId = null;
    }
    for (const j of [uiState.joystick, uiState.joystickP2]) {
      if (j.active && j.pointerId === e.pointerId) {
        j.active = false;
        j.pointerId = null;
        j.vx = 0;
        j.vy = 0;
      }
    }
  }

  function handleEditPointerDown(pointerId, x, y) {
    const state = callbacks.getState();
    const wx = x + state.camera.x;
    const wy = y + state.camera.y;
    if (Math.hypot(wx - state.player.x, wy - state.player.y) <= PLAYER_RADIUS + 18) {
      uiState.selectedEditTarget = { type: 'player' };
      uiState.editDragPointerId = pointerId;
      canvas.setPointerCapture?.(pointerId);
      return;
    }
    for (let i = state.nodes.length - 1; i >= 0; i--) {
      const n = state.nodes[i];
      if (Math.hypot(wx - n.x, wy - n.y) <= NODE_RADIUS + 16) {
        uiState.selectedEditTarget = { type: 'node', index: i };
        uiState.editDragPointerId = pointerId;
        canvas.setPointerCapture?.(pointerId);
        return;
      }
    }
    uiState.selectedEditTarget = null;
  }

  function onKeyDown(e) {
    if (callbacks.getMode() !== 'play') return;
    const state = callbacks.getState();
    if (state.homeScreenOpen || state.authOpen || state.aiOpen || state.leaderboardOpen || state.libraryOpen || state.activeChest) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
      e.preventDefault();
    }
    keys.add(e.key.toLowerCase());
    if (state.versusMode) {
      if (e.key === ' ') callbacks.onVersusReact(1);
      else if (e.key.toLowerCase() === 'f') callbacks.onVersusAttack(1);
      else if (e.key === 'Enter') callbacks.onVersusReact(2);
      else if (e.key.toLowerCase() === 'l' || e.key === 'Shift') callbacks.onVersusAttack(2);
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      callbacks.onTriggerReaction();
    } else if (e.key.toLowerCase() === 'i' || e.key.toLowerCase() === 'b') {
      callbacks.onToggleInventory();
    } else if (e.key.toLowerCase() === 'f') {
      callbacks.onAttack();
    } else if (e.key.toLowerCase() === 'g') {
      callbacks.onThrowBomb();
    } else if (e.key.toLowerCase() === 'h') {
      callbacks.onUseBandage();
    } else if (e.key.toLowerCase() === 'e') {
      const st = callbacks.getState();
      if (st.currentInterior && st.nearInteriorStation) callbacks.onInteractStation();
      else if (st.nearDoorBuilding) callbacks.onEnterBuilding(st.nearDoorBuilding.id);
      else if (st.nearChest) callbacks.onOpenChest();
      else if (st.nearOreNode) callbacks.onMineOre();
    }
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function getMoveInput() {
    let x = uiState.joystick.active ? uiState.joystick.vx : 0;
    let y = uiState.joystick.active ? uiState.joystick.vy : 0;
    const state = callbacks.getState();

    if (keys.has('a') || (!state.versusMode && keys.has('arrowleft'))) x -= 1;
    if (keys.has('d') || (!state.versusMode && keys.has('arrowright'))) x += 1;
    if (keys.has('w') || (!state.versusMode && keys.has('arrowup'))) y -= 1;
    if (keys.has('s') || (!state.versusMode && keys.has('arrowdown'))) y += 1;

    return { x, y };
  }

  function getMoveInputP2() {
    let x = uiState.joystickP2.active ? uiState.joystickP2.vx : 0;
    let y = uiState.joystickP2.active ? uiState.joystickP2.vy : 0;

    if (keys.has('arrowleft')) x -= 1;
    if (keys.has('arrowright')) x += 1;
    if (keys.has('arrowup')) y -= 1;
    if (keys.has('arrowdown')) y += 1;

    return { x, y };
  }

  function destroy() {
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  }

  return { uiState, getMoveInput, getMoveInputP2, destroy };
}