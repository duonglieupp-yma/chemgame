/**
 * Chem Survival Academy — Landscape (1280x720) UI Hitboxes
 *
 * Keeps touch hit-testing and canvas rendering 100% aligned.
 */

import { CHEMICAL_ORDER, RAW_CHEMICAL_ORDER, PRODUCT_CHEMICAL_ORDER } from './chemistry.js';

export const LANDSCAPE_WIDTH = 1280;
export const LANDSCAPE_HEIGHT = 720;

export const UI_RECTS = {
  // Top-left HUD
  levelBtn: { x: 18, y: 112, w: 260, h: 46 },
  nextLevelBtn: { x: 18, y: 164, w: 260, h: 46 },
  raceBtn: { x: 18, y: 214, w: 260, h: 42 },

  // Top-right HUD (next to mini-map)
  aiBtn: { x: 922, y: 16, w: 164, h: 48 },
  rankBtn: { x: 922, y: 70, w: 164, h: 44 },
  logoutBtn: { x: 922, y: 120, w: 164, h: 42 },
  fullscreenBtn: { x: 1102, y: 138, w: 160, h: 38 },

  // Prompt button when standing at any building door, ore vein, or inside a building
  homeBtn: { x: 294, y: 522, w: 260, h: 50 },
  enterBtn: { x: 294, y: 522, w: 280, h: 50 },
  mineBtn: { x: 294, y: 522, w: 280, h: 50 },
  chestBtn: { x: 294, y: 522, w: 280, h: 50 },
  exitBtn: { x: 294, y: 522, w: 180, h: 50 },
  interactBtn: { x: 490, y: 522, w: 300, h: 50 },

  // Combat & Healing buttons (far right)
  attackBtn: { x: 1116, y: 596, w: 146, h: 104 },
  healBtn: { x: 1116, y: 486, w: 146, h: 96 },
  bombBtn: { x: 1116, y: 378, w: 146, h: 96 },

  // 2-Player Versus Mode Controls (P1 bottom-left, P2 bottom-right)
  p1Slot0: { x: 14, y: 604, w: 68, h: 96 },
  p1Slot1: { x: 88, y: 604, w: 68, h: 96 },
  p1CondBtn: { x: 162, y: 604, w: 92, h: 96 },
  p1BagBtn: { x: 260, y: 604, w: 80, h: 96 },
  p1ReactBtn: { x: 346, y: 604, w: 120, h: 96 },
  p1AtkBtn: { x: 472, y: 604, w: 84, h: 96 },

  p2AtkBtn: { x: 724, y: 604, w: 84, h: 96 },
  p2ReactBtn: { x: 814, y: 604, w: 120, h: 96 },
  p2BagBtn: { x: 940, y: 604, w: 80, h: 96 },
  p2CondBtn: { x: 1026, y: 604, w: 92, h: 96 },
  p2Slot0: { x: 1124, y: 604, w: 68, h: 96 },
  p2Slot1: { x: 1198, y: 604, w: 68, h: 96 },

  versusReplayBtn: { x: 360, y: 410, w: 260, h: 96 },
  versusHomeBtn: { x: 660, y: 410, w: 260, h: 96 },

  // Bottom-right Lab Dock (y = 582..712)
  slot0: { x: 268, y: 596, w: 96, h: 104 },
  slot1: { x: 386, y: 596, w: 96, h: 104 },
  condBtn: { x: 492, y: 596, w: 132, h: 104 },
  flask: { x: 632, y: 590, w: 102, h: 114 },
  reactBtn: { x: 744, y: 596, w: 184, h: 104 },
  bagBtn: { x: 938, y: 596, w: 156, h: 104 },

  // Tutorial Skip button
  skipTutorialBtn: { x: 760, y: 112, w: 120, h: 36 },

  // Game Over Respawn button
  respawnBtn: { x: 490, y: 400, w: 300, h: 100 },

  // Kho đồ (Inventory Modal) with Property Inspector Panel
  bagModal: { x: 90, y: 46, w: 1100, h: 628 },
  tabRaw: { x: 120, y: 68, w: 240, h: 64 },
  tabProduct: { x: 376, y: 68, w: 260, h: 64 },
  closeBagBtn: { x: 1044, y: 68, w: 116, h: 64 },
  craftBombBtn: { x: 720, y: 546, w: 204, h: 96 },
  useChemBtn: { x: 936, y: 546, w: 224, h: 96 },

  // Sổ tay Ôn tập & Chuyển Level Modal (5 Chapters of Grade 12)
  notebookModal: { x: 110, y: 48, w: 1060, h: 624 },
  nbTab1: { x: 132, y: 68, w: 166, h: 60 },
  nbTab2: { x: 306, y: 68, w: 166, h: 60 },
  nbTab3: { x: 480, y: 68, w: 166, h: 60 },
  nbTab4: { x: 654, y: 68, w: 166, h: 60 },
  nbTab5: { x: 828, y: 68, w: 166, h: 60 },
  closeNbBtn: { x: 1028, y: 68, w: 114, h: 60 },
  switchLevelBtn: { x: 440, y: 594, w: 400, h: 58 },

  // Dedicated Lab Experiment Workbench Modal
  labBenchModal: { x: 90, y: 46, w: 1100, h: 628 },
  closeLabBtn: { x: 1044, y: 68, w: 116, h: 64 },
  labLampBtn: { x: 140, y: 470, w: 210, h: 78 },
  labCatH2SO4Btn: { x: 368, y: 470, w: 210, h: 78 },
  labCatNH3Btn: { x: 596, y: 470, w: 210, h: 78 },
  labStirBtn: { x: 824, y: 470, w: 196, h: 78 },
  labRunBtn: { x: 440, y: 568, w: 400, h: 76 },

  // Nhà & Tủ Sưu tầm (Home Storage Modal)
  homeModal: { x: 80, y: 52, w: 1120, h: 616 },
  homeTabDeposit: { x: 110, y: 74, w: 290, h: 68 },
  homeTabWithdraw: { x: 416, y: 74, w: 310, h: 68 },
  closeHomeBtn: { x: 1054, y: 74, w: 116, h: 68 },
};

export function getHomeGridRects() {
  const cols = 9;
  const cardW = 108;
  const cardH = 106;
  const gap = 8;
  const startX = 110;
  const startY = 160;

  return CHEMICAL_ORDER.map((chemId, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      chemId,
      x: startX + col * (cardW + gap),
      y: startY + row * (cardH + gap),
      w: cardW,
      h: cardH,
    };
  });
}

export function getInventoryGridRects(tab) {
  const list = tab === 'product' ? PRODUCT_CHEMICAL_ORDER : RAW_CHEMICAL_ORDER;
  const cols = 8;
  const cardW = 122;
  const cardH = 112;
  const gap = 9;
  const startX = 120;
  const startY = 148;

  return list.map((chemId, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      chemId,
      x: startX + col * (cardW + gap),
      y: startY + row * (cardH + gap),
      w: cardW,
      h: cardH,
    };
  });
}

export function getVersusBagRects(playerNum, inventory) {
  const owned = Object.keys(inventory || {}).filter((id) => (inventory[id] || 0) > 0);
  const startX = playerNum === 2 ? 730 : 20;
  const startY = 230;
  const cols = 4;
  const cardW = 122;
  const cardH = 82;
  const gap = 8;

  return owned.slice(0, 16).map((chemId, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      chemId,
      x: startX + col * (cardW + gap),
      y: startY + row * (cardH + gap),
      w: cardW,
      h: cardH,
    };
  });
}

export function hitRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}
