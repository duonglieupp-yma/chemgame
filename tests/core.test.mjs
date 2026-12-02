import test from 'node:test';
import assert from 'node:assert/strict';

import { findReaction, CHEMICALS, CHEMICAL_ORDER } from '../src/chemistry.js';
import { getBiomeAt, resolveCircleObstacles } from '../src/map.js';
import { generateChunk, isTownHubChunk } from '../src/infinite_world.js';
import {
  createWorldState,
  respawnPlayer,
  stepWorld,
  selectChemicalForSlot,
  cycleReactionCondition,
  triggerReaction,
  startRace,
  depositToHome,
  withdrawFromHome,
  getCollectionStats,
  enterBuilding,
  exitBuilding,
  interactInteriorStation,
  useBandage,
  attackMonsters,
  craftChemBomb,
  throwChemBomb,
  mineNearbyOre,
  setLevel,
  startVersusMode,
  triggerVersusReaction,
  versusAttack,
  selectVersusChemical,
  cycleVersusCondition,
  openTreasureChest,
  submitTreasurePassword,
  NODE_RESPAWN_SECONDS,
} from '../src/world.js';
import { LIBRARY_BOOK_PAGES, checkTreasureAnswer } from '../src/library.js';
import {
  createEffectsState,
  spawnReactionEffect,
  stepEffects,
} from '../src/effects.js';
import {
  registerAccount,
  loginAccount,
  validateCredentials,
} from '../src/auth.js';
import {
  LEVELS,
  getLevelProgress,
  canAdvanceToLevel,
} from '../src/progression.js';

test('Grade 12 reactions match order-independently across all 5 chapters', () => {
  const rxn1 = findReaction('CH3COOH', 'C2H5OH');
  const rxn2 = findReaction('C2H5OH', 'CH3COOH');
  assert.ok(rxn1);
  assert.equal(rxn1.id, 'este_hoa');
  assert.equal(rxn1.id, rxn2.id);
  assert.equal(rxn1.requiredCondition, 'h2so4_heat');

  const rxn3 = findReaction('Glucozo', 'AgNO3');
  assert.equal(rxn3?.requiredCondition, 'nh3_heat');
  assert.equal(rxn3?.level, 2);

  assert.equal(findReaction('Anilin', 'Br2')?.level, 3);
  assert.equal(findReaction('Zn', 'CuSO4')?.level, 4);
  assert.equal(findReaction('Na', 'H2O')?.level, 5);
});

test('infinite procedural chunks generate beyond Town Hub in any direction', () => {
  assert.equal(isTownHubChunk(0, 0), true);
  assert.equal(isTownHubChunk(-2, -3), false);

  const chunk = generateChunk(-2, -3);
  assert.equal(chunk.nodes.length, 2);
  assert.ok(['forest', 'lake', 'mine', 'factory'].includes(chunk.biome.id));

  const biomeFar = getBiomeAt(-5000, 8000);
  assert.ok(biomeFar.nameVi.length > 0);
});

test('resolveCircleObstacles blocks movement through houses and trees', () => {
  const obstacles = [{ id: 'house', x: 200, y: 200, w: 100, h: 100 }];
  const res = resolveCircleObstacles(220, 220, 24, obstacles);
  assert.ok(res.x <= 200 - 24 || res.x >= 300 + 24 || res.y <= 200 - 24 || res.y >= 300 + 24);
});

test('stepWorld gathers liquid nodes, requires mining for solid ores, and chasing monster deals HP damage', () => {
  const state = createWorldState(
    {
      moveSpeed: 300,
      gatherRadius: 60,
      playerStart: { x: 100, y: 100 },
      nodes: [
        { id: 'n1', chemId: 'H2O', x: 150, y: 100 },
        { id: 'ore1', chemId: 'Fe', x: 155, y: 100, isOre: true, oreHp: 3, maxOreHp: 3 },
      ],
    },
    {
      obstacles: [],
      monsters: [{ id: 'm1', x: 220, y: 100, speed: 150, aggroRadius: 300, damage: 60 }],
    }
  );

  // Liquid H2O gathers on walk-over; solid ore Fe waits for mining
  const { gathered } = stepWorld(state, { x: 1, y: 0 }, 0.1);
  assert.equal(gathered.length, 1);
  assert.equal(state.inventory.H2O, 1);
  assert.equal(state.inventory.Fe, 0);
  assert.ok(state.nearOreNode);

  // Mine Fe ore in 3 hits
  assert.equal(mineNearbyOre(state).broken, false);
  assert.equal(mineNearbyOre(state).broken, false);
  assert.equal(mineNearbyOre(state).broken, true);
  assert.equal(state.inventory.Fe, 1);

  state.tutorialDone = true;
  let hitCount = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepWorld(state, { x: 0, y: 0 }, 0.1);
    if (res.hitByMonster) hitCount++;
    if (state.gameOver) break;
  }
  assert.ok(hitCount >= 2);
  assert.equal(state.player.hp, 0);
  assert.equal(state.gameOver, true);

  respawnPlayer(state);
  assert.equal(state.gameOver, false);
  assert.equal(state.player.hp, 100);
  assert.equal(state.inventory.Fe, 1);
});

test('triggerReaction requires Phòng Lab, apparatus condition, and tracks 2-minute race completion', () => {
  const state = createWorldState({}, { obstacles: [], monsters: [] });
  state.inventory.CH3COOH = 1;
  state.inventory.C2H5OH = 1;
  state.inventory.CH3COOC2H5 = 1;
  state.inventory.ChatBeo = 1;
  state.inventory.NaOH = 2;

  // Outside Lab -> blocked
  selectChemicalForSlot(state, 'CH3COOH');
  selectChemicalForSlot(state, 'C2H5OH');
  assert.equal(triggerReaction(state).labRequired, true);

  // Inside Lab, wrong condition -> blocked
  enterBuilding(state, 'lab_hq');
  assert.equal(triggerReaction(state).wrongCondition, true);

  // Set apparatus: Đèn cồn ON + H2SO4 catalyst -> succeeds!
  startRace(state);
  stepWorld(state, { x: 0, y: 0 }, 0.1);
  state.lampOn = true;
  state.catalyst = 'h2so4';
  const r1 = triggerReaction(state);
  assert.equal(r1.ok, true);
  assert.equal(state.inventory.CH3COOC2H5, 2);

  // Finish remaining 2 reactions of Level 1 in Race Mode
  state.catalyst = 'none'; // lampOn = true -> 'heat'
  selectChemicalForSlot(state, 'CH3COOC2H5');
  selectChemicalForSlot(state, 'NaOH');
  assert.equal(triggerReaction(state).ok, true);

  selectChemicalForSlot(state, 'ChatBeo');
  selectChemicalForSlot(state, 'NaOH');
  const r3 = triggerReaction(state);
  assert.equal(r3.ok, true);
  assert.ok(r3.raceCompletedTimeSec > 0);
  assert.equal(state.raceActive, false);
});

test('all Grade 12 chemicals define real-world form, physicalPropsVi, and chemicalPropsVi', () => {
  for (const id of CHEMICAL_ORDER) {
    const c = CHEMICALS[id];
    assert.ok(c.form, `${id} missing form`);
    assert.ok(c.physicalPropsVi?.length > 10, `${id} missing physicalPropsVi`);
    assert.ok(c.chemicalPropsVi?.length > 10, `${id} missing chemicalPropsVi`);
  }
});

test('progression has 5 Grade 12 chapters with study notes and sequential unlocking', () => {
  assert.equal(LEVELS.length, 5);
  assert.ok(LEVELS[0].studyNotesVi.includes('Ester'));
  assert.equal(canAdvanceToLevel([], 2), false);

  const lv1Done = ['este_hoa', 'xa_phong_hoa', 'chat_beo_naoh'];
  assert.equal(getLevelProgress(lv1Done, 1).isComplete, true);
  assert.equal(canAdvanceToLevel(lv1Done, 2), true);
  assert.equal(canAdvanceToLevel(lv1Done, 3), false);
});

test('2-player local versus mode tracks P1 & P2 movement, reactions, attacks, and winner', () => {
  const state = createWorldState({}, { obstacles: [], monsters: [] });
  startVersusMode(state);
  assert.equal(state.versusMode, true);
  assert.equal(state.versusTimer, 120);

  // Move P1 & P2 independently
  stepWorld(state, { x: 1, y: 0 }, 0.1, { x: -1, y: 0 });
  assert.ok(state.player.x > 580);
  assert.ok(state.p2.x < 800);

  // P1 manually selects CH3COOH + C2H5OH and sets H2SO4, t° condition (+100 pts)
  assert.equal(selectVersusChemical(state, 1, 'CH3COOH'), true);
  assert.equal(selectVersusChemical(state, 1, 'C2H5OH'), true);
  // Wrong condition -> fails
  assert.equal(triggerVersusReaction(state, 1).wrongCondition, true);
  cycleVersusCondition(state, 1); // heat
  cycleVersusCondition(state, 1); // h2so4_heat
  const r1 = triggerVersusReaction(state, 1);
  assert.equal(r1.ok, true);
  assert.equal(state.score, 100);

  // P2 attacks P1 nearby -> steals 20 pts
  state.p2.x = state.player.x + 40;
  state.p2.y = state.player.y;
  assert.equal(versusAttack(state, 2), true);
  assert.equal(state.score, 80);
  assert.equal(state.p2.score, 20);

  // Timer expires -> P1 wins
  state.versusTimer = 0.05;
  stepWorld(state, { x: 0, y: 0 }, 0.1, { x: 0, y: 0 });
  assert.equal(state.versusOver, true);
  assert.equal(state.versusWinner, 'P1 THẮNG!');
});

test('tanky ranged monsters scale with level, and crafted chemical bombs defeat them', () => {
  const state = createWorldState({}, {
    obstacles: [],
    monsters: [{ id: 'm1', x: 890, y: 560, speed: 120, aggroRadius: 350, damage: 15 }],
  });
  state.tutorialDone = true;
  assert.equal(state.monsters[0].hp, 180);

  // Monster fires ranged projectile at player (dist = 200 <= 270)
  state.monsters[0].rangedCooldown = 0;
  stepWorld(state, { x: 0, y: 0 }, 0.1);
  assert.equal(state.monsterProjectiles.length, 1);

  // Craft chemical bombs from HCl and throw at monster (2 bombs = 220 dmg > 180 HP)
  state.inventory.HCl = 1;
  assert.equal(craftChemBomb(state, 'HCl'), true);
  assert.equal(state.chemBombs, 3);
  assert.equal(state.inventory.HCl, 0);

  assert.equal(throwChemBomb(state), true);
  assert.equal(throwChemBomb(state), true);
  for (let i = 0; i < 15; i++) {
    stepWorld(state, { x: 0, y: 0 }, 0.05);
  }
  assert.equal(state.monsters[0].alive, false);

  // Level 2 increases monster count & HP
  state.unlockedReactions = ['este_hoa', 'xa_phong_hoa', 'chat_beo_naoh'];
  assert.equal(setLevel(state, 2), true);
  assert.equal(state.monsters.length, 3);
  assert.equal(state.monsters[0].maxHp, 245);
});

test('library book & treasure chest password quiz rewards coins and rare chemicals', () => {
  assert.equal(LIBRARY_BOOK_PAGES.length, 5);

  const state = createWorldState({}, { obstacles: [], monsters: [] });
  const chest = state.chests[0];
  const opened = openTreasureChest(state, chest, () => 0.4); // picks q_starch_iodine (xanh tim)
  assert.ok(opened);
  assert.equal(checkTreasureAnswer(opened.question, 'Xanh tím'), true);
  assert.equal(checkTreasureAnswer(opened.question, 'xanh tim'), true);

  // Wrong password rejected
  const wrong = submitTreasurePassword(state, 'mau do');
  assert.equal(wrong.ok, false);
  assert.equal(state.coins, 0);

  // Correct password unlocks chest, grants Xu and rare chemical
  const ok = submitTreasurePassword(state, 'xanh tim', () => 0.5);
  assert.equal(ok.ok, true);
  assert.ok(state.coins >= 60);
  assert.ok(state.openedChests.includes(chest.id));
  assert.equal(state.inventory[ok.chem.id], 1);
});
