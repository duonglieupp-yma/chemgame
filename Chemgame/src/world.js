/**
 * Chem Survival Academy — Pure World Simulation (Landscape 1280x720)
 *
 * Manages:
 * - Expanded Earth-like map (2400x1800) + smooth camera tracking (1280x720 landscape viewport)
 * - Player HP, invulnerability frames, respawn, and chasing monsters ("quái lùa theo")
 * - Real-world environment chemical gathering & automatic respawn
 * - Kho đồ (raw chemicals + reaction products) & Reaction Flask (Bình phản ứng)
 */

import { CHEMICALS, CHEMICAL_ORDER, REACTION_CONDITIONS, findReaction, getConditionMeta } from './chemistry.js';
import {
  MAP_WIDTH,
  MAP_HEIGHT,
  EARTH_NODES,
  MONSTER_SPAWNS,
  STARTER_CHESTS,
  OBSTACLES,
  HOME_DOOR,
  resolveCircleObstacles,
} from './map.js';
import { CHUNK_SIZE, generateChunk } from './infinite_world.js';
import { canAdvanceToLevel, getLevelProgress } from './progression.js';
import { pickRandomQuestion, checkTreasureAnswer, rollTreasureReward } from './library.js';
import {
  INTERIOR_WIDTH,
  INTERIOR_HEIGHT,
  INTERIOR_EXIT_DOOR,
  getInteriorTemplate,
} from './interiors.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = MAP_WIDTH;
export const WORLD_HEIGHT = MAP_HEIGHT;
export const PLAYER_RADIUS = 24;
export const MONSTER_RADIUS = 24;
export const NODE_RADIUS = 28;
export const NODE_RESPAWN_SECONDS = 5.0;

export const DEFAULT_CONFIG = {
  moveSpeed: 310,
  gatherRadius: 72,
  playerStart: { x: 690, y: 560 },
  nodes: EARTH_NODES.map((n) => ({ ...n })),
};

export function normalizeConfig(rawConfig) {
  const cfg = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const moveSpeed = Number.isFinite(cfg.moveSpeed) ? cfg.moveSpeed : DEFAULT_CONFIG.moveSpeed;
  const gatherRadius = Number.isFinite(cfg.gatherRadius) ? cfg.gatherRadius : DEFAULT_CONFIG.gatherRadius;
  const playerStart = {
    x: Number.isFinite(cfg.playerStart?.x) ? cfg.playerStart.x : DEFAULT_CONFIG.playerStart.x,
    y: Number.isFinite(cfg.playerStart?.y) ? cfg.playerStart.y : DEFAULT_CONFIG.playerStart.y,
  };
  const nodes = Array.isArray(cfg.nodes) && cfg.nodes.length > 0
    ? cfg.nodes.map((n, idx) => {
        const chemId = CHEMICALS[n.chemId] ? n.chemId : 'Na';
        const isOre = Boolean(n.isOre) || ['metal', 'crystal', 'stone'].includes(CHEMICALS[chemId]?.form);
        return {
          id: n.id || `node_${idx}`,
          chemId,
          x: Number.isFinite(n.x) ? n.x : 300 + (idx * 120) % 1600,
          y: Number.isFinite(n.y) ? n.y : 300 + (idx * 140) % 1200,
          isOre,
          oreHp: isOre ? (Number.isFinite(n.oreHp) ? n.oreHp : 3) : 0,
          maxOreHp: isOre ? (Number.isFinite(n.maxOreHp) ? n.maxOreHp : 3) : 0,
        };
      })
    : DEFAULT_CONFIG.nodes.map((n) => ({ ...n }));

  return { moveSpeed, gatherRadius, playerStart, nodes };
}

export function getMonsterStatsForLevel(level) {
  const lv = Math.max(1, Math.min(5, Number(level) || 1));
  return {
    hp: 180 + (lv - 1) * 65,
    speedMult: 1 + (lv - 1) * 0.11,
    rangedInterval: Math.max(1.15, 2.2 - (lv - 1) * 0.25),
    projectileDamage: 12 + (lv - 1) * 3,
    extraMonsters: lv - 1,
  };
}

export function createMonsterFromSpawn(m, idx, level = 1) {
  const stats = getMonsterStatsForLevel(level);
  return {
    id: m.id || `monster_${idx}`,
    kind: m.kind || 'slime',
    x: m.x,
    y: m.y,
    homeX: m.x,
    homeY: m.y,
    speed: Math.round((m.speed || 130) * stats.speedMult),
    aggroRadius: m.aggroRadius || 320,
    damage: (m.damage || 15) + (level - 1) * 3,
    hp: stats.hp,
    maxHp: stats.hp,
    alive: true,
    respawnTimer: 0,
    chasing: false,
    stunTimer: 0,
    attackCooldown: 0,
    rangedCooldown: stats.rangedInterval * (0.5 + (idx % 3) * 0.25),
    patrolPhase: idx * 1.3,
  };
}
export function computeCameraForPlayer(px, py) {
  return {
    x: px - VIEW_WIDTH / 2,
    y: py - VIEW_HEIGHT / 2,
  };
}

export function ensureChunksAround(chunksMap, px, py) {
  const cx = Math.floor(px / CHUNK_SIZE);
  const cy = Math.floor(py / CHUNK_SIZE);
  const active = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const key = `${cx + dx},${cy + dy}`;
      if (!chunksMap[key]) {
        chunksMap[key] = generateChunk(cx + dx, cy + dy);
      }
      active.push(chunksMap[key]);
    }
  }
  return active;
}

export function createWorldState(rawConfig, options = {}) {
  const cfg = normalizeConfig(rawConfig);
  const inventory = {};
  const homeStorage = {};
  for (const id of CHEMICAL_ORDER) {
    inventory[id] = 0;
    homeStorage[id] = 0;
  }

  const monsterSpawns = Array.isArray(options.monsters) ? options.monsters : MONSTER_SPAWNS;

  return {
    config: cfg,
    obstacles: Array.isArray(options.obstacles) ? options.obstacles : OBSTACLES,
    player: {
      x: cfg.playerStart.x,
      y: cfg.playerStart.y,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      walkPhase: 0,
      hp: 100,
      maxHp: 100,
      invulnTimer: 0,
    },
    gameOver: false,
    camera: computeCameraForPlayer(cfg.playerStart.x, cfg.playerStart.y),
    nodes: cfg.nodes.map((n) => ({
      ...n,
      active: true,
      respawnTimer: 0,
    })),
    chests: STARTER_CHESTS.map((c) => ({ ...c })),
    openedChests: [],
    nearChest: null,
    activeChest: null,
    libraryOpen: false,
    coins: 0,
    monsters: monsterSpawns.map((m, idx) => createMonsterFromSpawn(m, idx, 1)),
    monsterProjectiles: [],
    playerProjectiles: [],
    inventory,
    homeStorage,
    bandages: 0,
    hasWeapon: false,
    chemBombs: 0,
    attackSlashTimer: 0,
    currentInterior: null, // { buildingId, playerX, playerY, exitCooldown, pickups: [...] }
    nearDoorBuilding: null,
    nearInteriorStation: false,
    nearOreNode: null,
    slots: [null, null],
    reactionCondition: 'normal', // 'normal' | 'heat' | 'h2so4_heat' | 'nh3_heat'
    lampOn: false,
    catalyst: 'none', // 'none' | 'h2so4' | 'nh3'
    stirred: false,
    labBenchOpen: false,
    chunks: {},
    raceActive: false,
    raceTimer: 120.0,
    raceBestTimeSec: null,
    selectedChemInfo: null, // chemId currently inspected in Kho đồ
    inventoryOpen: false,
    inventoryTab: 'raw', // 'raw' | 'product'
    homeOpen: false,
    homeTab: 'deposit', // 'deposit' | 'withdraw'
    nearHome: false,
    notebookOpen: false,
    notebookTab: 1,
    aiOpen: false,
    authOpen: false,
    homeScreenOpen: false,
    leaderboardOpen: false,
    tutorialDone: false,
    tutorialStep: 0, // 0: gather, 1: inspect in Kho đồ, 2: enter Phòng Lab, 3: react in Lab
    nickname: 'Học sinh',
    characterName: 'Học sinh',
    gender: 'male', // 'male' | 'female'
    score: 0,
    versusMode: false,
    versusTimer: 120.0,
    versusOver: false,
    versusWinner: '',
    p2: {
      x: 800,
      y: 560,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      walkPhase: 0,
      score: 0,
      stunTimer: 0,
      slashTimer: 0,
      inventory: {},
      slots: [null, null],
      condition: 'normal',
      bagOpen: false,
    },
    p1VersusBagOpen: false,
    level: 1,
    unlockedReactions: [],
    lastReaction: null,
    flask: {
      liquidColor: null,
      effectType: null,
      timer: 0,
      maxTimer: 0,
      isSuccess: false,
    },
    banner: null,
    time: 0,
  };
}

export function respawnPlayer(state) {
  state.player.x = state.config.playerStart.x;
  state.player.y = state.config.playerStart.y;
  state.player.hp = state.player.maxHp;
  state.player.invulnTimer = 1.5;
  state.gameOver = false;
  state.camera = computeCameraForPlayer(state.player.x, state.player.y);
  for (const m of state.monsters) {
    m.x = m.homeX;
    m.y = m.homeY;
    m.chasing = false;
    m.stunTimer = 0;
  }
}

/**
 * Advances player movement, chasing monsters, gathering, and timers.
 * Returns { gathered: [...], hitByMonster: boolean }.
 */
export function stepWorld(state, moveInput, dt, moveP2 = null) {
  const clampedDt = Math.min(Math.max(dt, 0), 0.11);
  state.time += clampedDt;

  if (state.gameOver || state.versusOver || state.inventoryOpen || state.homeOpen || state.notebookOpen || state.labBenchOpen || state.libraryOpen || state.activeChest || state.aiOpen || state.authOpen || state.homeScreenOpen || state.leaderboardOpen) {
    return { gathered: [], hitByMonster: false };
  }

  if (state.versusMode) {
    return stepVersusWorld(state, moveInput, moveP2, clampedDt);
  }

  if (state.player.invulnTimer > 0) {
    state.player.invulnTimer = Math.max(0, state.player.invulnTimer - clampedDt);
  }

  if (state.attackSlashTimer > 0) {
    state.attackSlashTimer = Math.max(0, state.attackSlashTimer - clampedDt);
  }

  let ix = moveInput?.x || 0;
  let iy = moveInput?.y || 0;
  const mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
  }

  const speed = state.config.moveSpeed;
  state.player.vx = ix * speed;
  state.player.vy = iy * speed;

  if (mag > 0.05) {
    state.player.facingX = ix;
    state.player.facingY = iy;
    state.player.walkPhase += clampedDt * 10;
  }

  const gathered = [];
  let hitByMonster = false;

  // 2-Minute Race Mode countdown
  if (state.raceActive) {
    state.raceTimer = Math.max(0, state.raceTimer - clampedDt);
    if (state.raceTimer === 0) {
      state.raceActive = false;
      state.banner = {
        equation: 'HẾT GIỜ THI ĐẤU 2 PHÚT!',
        phenomenonVi: `Bạn đạt ${state.score} điểm. Bấm THI ĐẤU 2P để thử lại!`,
        color: '#ef4444',
        timer: 3.4,
        maxTimer: 3.4,
        isSuccess: false,
      };
    }
  }

  // === INSIDE A BUILDING INTERIOR (Safe from monsters!) ===
  if (state.currentInterior) {
    const interior = state.currentInterior;
    if (interior.exitCooldown > 0) {
      interior.exitCooldown = Math.max(0, interior.exitCooldown - clampedDt);
    }

    interior.playerX = Math.max(46, Math.min(INTERIOR_WIDTH - 46, interior.playerX + state.player.vx * clampedDt));
    interior.playerY = Math.max(76, Math.min(INTERIOR_HEIGHT - 30, interior.playerY + state.player.vy * clampedDt));

    const tpl = getInteriorTemplate(interior.buildingId);
    const st = tpl.station;
    state.nearInteriorStation = Math.hypot(interior.playerX - st.x, interior.playerY - st.y) <= 92;

    // Gather lab reagent pickups inside the room
    for (const p of interior.pickups) {
      if (!p.active) {
        p.respawnTimer -= clampedDt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.respawnTimer = 0;
        }
        continue;
      }
      if (Math.hypot(interior.playerX - p.x, interior.playerY - p.y) <= 58) {
        p.active = false;
        p.respawnTimer = NODE_RESPAWN_SECONDS;
        state.inventory[p.chemId] = (state.inventory[p.chemId] || 0) + 1;
        gathered.push({ node: p, chem: CHEMICALS[p.chemId] });
      }
    }

    // Monsters outside calm down and never attack player while indoors
    for (const m of state.monsters) {
      m.chasing = false;
    }
    state.monsterProjectiles = [];

    // Walk onto exit door mat to leave building
    if (
      interior.exitCooldown <= 0 &&
      Math.abs(interior.playerX - INTERIOR_EXIT_DOOR.x) <= INTERIOR_EXIT_DOOR.w / 2 &&
      interior.playerY >= INTERIOR_EXIT_DOOR.y - 24
    ) {
      exitBuilding(state);
    }
  } else {
    // === OUTSIDE IN THE INFINITE EARTH WORLD ===
    const activeChunks = state.obstacles.length > 0 ? ensureChunksAround(state.chunks, state.player.x, state.player.y) : [];
    const allObstacles = [...state.obstacles];
    const allNodes = [...state.nodes];
    const allMonsters = [...state.monsters];
    const allChests = [...state.chests];

    for (const ch of activeChunks) {
      allObstacles.push(...ch.obstacles);
      allNodes.push(...ch.nodes);
      if (Array.isArray(ch.chests)) allChests.push(...ch.chests);
      // Scale chunk monster stats to current level
      const stats = getMonsterStatsForLevel(state.level);
      for (const cm of ch.monsters) {
        if (!cm._scaledLevel || cm._scaledLevel !== state.level) {
          cm._scaledLevel = state.level;
          const prevRatio = cm.maxHp ? cm.hp / cm.maxHp : 1;
          cm.maxHp = stats.hp;
          cm.hp = Math.max(1, Math.round(stats.hp * prevRatio));
          cm.speed = Math.round(128 * stats.speedMult);
          cm.damage = 15 + (state.level - 1) * 3;
          if (cm.rangedCooldown === undefined) cm.rangedCooldown = stats.rangedInterval;
        }
        allMonsters.push(cm);
      }
    }

    const nextX = state.player.x + state.player.vx * clampedDt;
    const nextY = state.player.y + state.player.vy * clampedDt;

    const resolved = resolveCircleObstacles(nextX, nextY, PLAYER_RADIUS, allObstacles);
    state.player.x = resolved.x;
    state.player.y = resolved.y;

    state.nearHome = Math.hypot(state.player.x - HOME_DOOR.x, state.player.y - HOME_DOOR.y) <= HOME_DOOR.radius;

    // Detect nearest enterable building door
    state.nearDoorBuilding = null;
    let bestDoorDist = 72;
    for (const obs of state.obstacles) {
      if (!obs.door) continue;
      const d = Math.hypot(state.player.x - obs.door.x, state.player.y - obs.door.y);
      if (d <= bestDoorDist) {
        bestDoorDist = d;
        state.nearDoorBuilding = obs;
      }
    }

    // Detect nearest unopened Treasure Chest
    state.nearChest = null;
    let bestChestDist = 74;
    for (const chst of allChests) {
      if (state.openedChests.includes(chst.id)) continue;
      const d = Math.hypot(state.player.x - chst.x, state.player.y - chst.y);
      if (d <= bestChestDist) {
        bestChestDist = d;
        state.nearChest = chst;
      }
    }

    // Smooth camera tracking
    const targetCam = computeCameraForPlayer(state.player.x, state.player.y);
    const lerp = Math.min(1, clampedDt * 10);
    state.camera.x += (targetCam.x - state.camera.x) * lerp;
    state.camera.y += (targetCam.y - state.camera.y) * lerp;

    // Update chasing monsters ("quái lùa theo")
    for (const m of allMonsters) {
      if (!m.alive) {
        m.respawnTimer -= clampedDt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          m.x = m.homeX;
          m.y = m.homeY;
          m.chasing = false;
        }
        continue;
      }

      if (m.attackCooldown > 0) m.attackCooldown = Math.max(0, m.attackCooldown - clampedDt);
      if (m.rangedCooldown > 0) m.rangedCooldown = Math.max(0, m.rangedCooldown - clampedDt);
      if (m.stunTimer > 0) {
        m.stunTimer = Math.max(0, m.stunTimer - clampedDt);
        m.chasing = false;
        continue;
      }

      const dx = state.player.x - m.x;
      const dy = state.player.y - m.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= m.aggroRadius) {
        m.chasing = true;
        // Ranged toxic projectile attack when within 270px!
        const lvlStats = getMonsterStatsForLevel(state.level);
        if (dist <= 270 && dist > 55 && m.rangedCooldown <= 0) {
          m.rangedCooldown = lvlStats.rangedInterval;
          const pSpeed = 270 + (state.level - 1) * 20;
          state.monsterProjectiles.push({
            x: m.x,
            y: m.y,
            vx: (dx / dist) * pSpeed,
            vy: (dy / dist) * pSpeed,
            damage: lvlStats.projectileDamage,
            life: 1.5,
            color: '#a3e635',
          });
        }
        if (dist > 1) {
          const mx = m.x + (dx / dist) * m.speed * clampedDt;
          const my = m.y + (dy / dist) * m.speed * clampedDt;
          const mRes = resolveCircleObstacles(mx, my, MONSTER_RADIUS, allObstacles);
          m.x = mRes.x;
          m.y = mRes.y;
        }
      } else {
        m.chasing = false;
        m.patrolPhase += clampedDt * 1.4;
        const targetX = m.homeX + Math.cos(m.patrolPhase) * 65;
        const targetY = m.homeY + Math.sin(m.patrolPhase * 0.8) * 50;
        const pdx = targetX - m.x;
        const pdy = targetY - m.y;
        const pdist = Math.hypot(pdx, pdy);
        if (pdist > 2) {
          const patrolSpeed = m.speed * 0.45;
          m.x += (pdx / pdist) * Math.min(pdist, patrolSpeed * clampedDt);
          m.y += (pdy / pdist) * Math.min(pdist, patrolSpeed * clampedDt);
        }
      }

      const postDist = Math.hypot(state.player.x - m.x, state.player.y - m.y);
      if (state.tutorialDone && postDist <= PLAYER_RADIUS + MONSTER_RADIUS && state.player.invulnTimer <= 0 && m.attackCooldown <= 0) {
        state.player.hp = Math.max(0, state.player.hp - m.damage);
        state.player.invulnTimer = 1.0;
        m.attackCooldown = 1.1;
        hitByMonster = true;

        if (postDist > 0.1) {
          const kx = state.player.x + ((state.player.x - m.x) / postDist) * 34;
          const ky = state.player.y + ((state.player.y - m.y) / postDist) * 34;
          const kRes = resolveCircleObstacles(kx, ky, PLAYER_RADIUS, allObstacles);
          state.player.x = kRes.x;
          state.player.y = kRes.y;
        }

        if (state.player.hp <= 0) {
          state.gameOver = true;
        }
      }
    }

    // Update monster ranged projectiles
    for (let i = state.monsterProjectiles.length - 1; i >= 0; i--) {
      const p = state.monsterProjectiles[i];
      p.life -= clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      if (p.life <= 0) {
        state.monsterProjectiles.splice(i, 1);
        continue;
      }
      if (
        state.tutorialDone &&
        state.player.invulnTimer <= 0 &&
        Math.hypot(p.x - state.player.x, p.y - state.player.y) <= PLAYER_RADIUS + 10
      ) {
        state.player.hp = Math.max(0, state.player.hp - p.damage);
        state.player.invulnTimer = 0.85;
        hitByMonster = true;
        state.monsterProjectiles.splice(i, 1);
        if (state.player.hp <= 0) {
          state.gameOver = true;
        }
      }
    }

    // Update player chemical bomb projectiles
    for (let i = state.playerProjectiles.length - 1; i >= 0; i--) {
      const b = state.playerProjectiles[i];
      b.life -= clampedDt;
      b.x += b.vx * clampedDt;
      b.y += b.vy * clampedDt;

      let detonated = b.life <= 0;
      if (!detonated) {
        for (const m of allMonsters) {
          if (m.alive && Math.hypot(b.x - m.x, b.y - m.y) <= MONSTER_RADIUS + 18) {
            detonated = true;
            break;
          }
        }
      }

      if (detonated) {
        // AoE chemical bomb explosion!
        for (const m of allMonsters) {
          if (!m.alive) continue;
          const dist = Math.hypot(b.x - m.x, b.y - m.y);
          if (dist <= 130) {
            m.hp -= b.damage;
            m.stunTimer = 1.6;
            if (m.hp <= 0) {
              m.alive = false;
              m.respawnTimer = 14.0;
              m.chasing = false;
            }
          }
        }
        b.onExplode?.(b.x, b.y);
        state.playerProjectiles.splice(i, 1);
      }
    }

    // Update world node respawns & gathering (solid ores require mining!)
    const gatherDist = state.config.gatherRadius;
    state.nearOreNode = null;
    let bestOreDist = gatherDist + 24;

    for (const node of allNodes) {
      if (!node.active) {
        node.respawnTimer -= clampedDt;
        if (node.respawnTimer <= 0) {
          node.active = true;
          node.respawnTimer = 0;
          if (node.isOre) {
            node.oreHp = node.maxOreHp || 3;
          }
        }
        continue;
      }

      const dx = state.player.x - node.x;
      const dy = state.player.y - node.y;
      const d = Math.hypot(dx, dy);

      if (node.isOre) {
        if (d <= bestOreDist) {
          bestOreDist = d;
          state.nearOreNode = node;
        }
        continue;
      }

      if (d <= gatherDist) {
        node.active = false;
        node.respawnTimer = NODE_RESPAWN_SECONDS;
        state.inventory[node.chemId] = (state.inventory[node.chemId] || 0) + 1;
        gathered.push({ node, chem: CHEMICALS[node.chemId] });
        if (!state.tutorialDone && state.tutorialStep === 0) {
          state.tutorialStep = 1;
        }
      }
    }
  }

  if (state.flask && state.flask.timer > 0) {
    state.flask.timer = Math.max(0, state.flask.timer - clampedDt);
    if (state.flask.timer === 0) {
      state.flask.liquidColor = null;
      state.flask.effectType = null;
    }
  }

  if (state.banner) {
    state.banner.timer -= clampedDt;
    if (state.banner.timer <= 0) {
      state.banner = null;
    }
  }

  return { gathered, hitByMonster };
}

export function countInSlots(state, chemId) {
  let count = 0;
  if (state.slots[0] === chemId) count++;
  if (state.slots[1] === chemId) count++;
  return count;
}

export function selectChemicalForSlot(state, chemId) {
  const owned = state.inventory[chemId] || 0;
  const used = countInSlots(state, chemId);
  if (owned - used <= 0) return false;

  if (state.slots[0] === null) {
    state.slots[0] = chemId;
    return true;
  }
  if (state.slots[1] === null) {
    state.slots[1] = chemId;
    return true;
  }
  return false;
}

export function clearSlot(state, slotIndex) {
  if (slotIndex !== 0 && slotIndex !== 1) return false;
  if (state.slots[slotIndex] === null) return false;
  state.slots[slotIndex] = null;
  return true;
}

/**
 * Triggers a reaction inside the Reaction Flask.
 * On success: consumes 1 of each reactant, adds reaction products to Kho đồ (inventory),
 * and stuns nearby chasing monsters!
 */
export function getEffectiveCondition(state) {
  if (state.lampOn) {
    if (state.catalyst === 'h2so4') return 'h2so4_heat';
    if (state.catalyst === 'nh3') return 'nh3_heat';
    return 'heat';
  }
  if (state.catalyst !== 'none') return 'catalyst_only';
  return state.reactionCondition || 'normal';
}

export function startRace(state) {
  state.raceActive = true;
  state.raceTimer = 120.0;
  state.banner = {
    equation: 'CHẾ ĐỘ THI ĐẤU 2 PHÚT BẮT ĐẦU!',
    phenomenonVi: 'Hoàn thành tất cả phản ứng của Level hiện tại nhanh nhất!',
    color: '#f97316',
    timer: 3.0,
    maxTimer: 3.0,
    isSuccess: true,
  };
}

export function cycleReactionCondition(state) {
  const idx = REACTION_CONDITIONS.findIndex((c) => c.id === state.reactionCondition);
  const next = REACTION_CONDITIONS[(idx + 1) % REACTION_CONDITIONS.length];
  state.reactionCondition = next.id;
  // Sync lamp & catalyst with selected condition
  state.lampOn = next.id === 'heat' || next.id === 'h2so4_heat' || next.id === 'nh3_heat';
  state.catalyst = next.id === 'h2so4_heat' ? 'h2so4' : next.id === 'nh3_heat' ? 'nh3' : 'none';
  return next;
}

/**
 * Triggers a reaction inside the Reaction Flask.
 * Rules:
 * 1. Player MUST be inside Phòng Lab (lab_hq or academy_hq) to conduct experiments.
 * 2. Player MUST select the matching reaction condition (`requiredCondition`).
 */
export function triggerReaction(state) {
  const [a, b] = state.slots;
  if (!a || !b) {
    return { ok: false, incomplete: true, reaction: null };
  }

  const inLab = Boolean(
    state.currentInterior &&
    (state.currentInterior.buildingId === 'lab_hq' || state.currentInterior.buildingId === 'academy_hq')
  );

  if (!inLab) {
    state.banner = {
      equation: 'BẮT BUỘC VÀO PHÒNG LAB!',
      phenomenonVi: 'Hãy đi vào Phòng Lab hoặc Học viện THPT để làm thí nghiệm',
      color: '#ef4444',
      timer: 3.0,
      maxTimer: 3.0,
      isSuccess: false,
    };
    return { ok: false, incomplete: false, labRequired: true, reaction: null };
  }

  const reaction = findReaction(a, b);
  if (!reaction) {
    state.slots[0] = null;
    state.slots[1] = null;
    state.flask = {
      liquidColor: '#64748b',
      effectType: 'fizz_fail',
      timer: 1.6,
      maxTimer: 1.6,
      isSuccess: false,
    };
    state.banner = {
      equation: `${CHEMICALS[a].formula} + ${CHEMICALS[b].formula}`,
      phenomenonVi: 'Hai chất này không phản ứng với nhau',
      color: '#64748b',
      timer: 2.4,
      maxTimer: 2.4,
      isSuccess: false,
    };
    return { ok: false, incomplete: false, reaction: null };
  }

  const reqCond = reaction.requiredCondition || 'normal';
  const currentCond = getEffectiveCondition(state);
  if (currentCond !== reqCond) {
    const reqMeta = getConditionMeta(reqCond);
    state.banner = {
      equation: 'SAI ĐIỀU KIỆN PHẢN ỨNG!',
      phenomenonVi: `${CHEMICALS[a].formula} + ${CHEMICALS[b].formula} cần điều kiện: ${reqMeta.fullLabelVi}`,
      color: '#f97316',
      timer: 3.2,
      maxTimer: 3.2,
      isSuccess: false,
    };
    return { ok: false, incomplete: false, wrongCondition: true, requiredCondition: reqCond, reaction: null };
  }

  state.slots[0] = null;
  state.slots[1] = null;

  state.inventory[a] = Math.max(0, (state.inventory[a] || 0) - 1);
  state.inventory[b] = Math.max(0, (state.inventory[b] || 0) - 1);

  if (Array.isArray(reaction.products)) {
    for (const prodId of reaction.products) {
      state.inventory[prodId] = (state.inventory[prodId] || 0) + 1;
    }
  }
  state.chemBombs = (state.chemBombs || 0) + 2;

  let newlyUnlocked = false;
  if (!state.unlockedReactions.includes(reaction.id)) {
    state.unlockedReactions.push(reaction.id);
    newlyUnlocked = true;
  }
  const pointsEarned = 100 + (newlyUnlocked ? 50 : 0);
  state.score = (state.score || 0) + pointsEarned;
  state.lastReaction = reaction;

  let tutorialJustFinished = false;
  if (!state.tutorialDone && state.tutorialStep === 3) {
    state.tutorialDone = true;
    state.tutorialStep = 4;
    tutorialJustFinished = true;
  }

  let raceCompletedTimeSec = null;
  if (state.raceActive) {
    const lvlProg = getLevelProgress(state.unlockedReactions, state.level);
    if (lvlProg.isComplete) {
      raceCompletedTimeSec = Math.max(0.1, Math.round((120.0 - state.raceTimer) * 10) / 10);
      state.raceActive = false;
      state.raceBestTimeSec = state.raceBestTimeSec === null
        ? raceCompletedTimeSec
        : Math.min(state.raceBestTimeSec, raceCompletedTimeSec);
    }
  }

  state.flask = {
    liquidColor: reaction.primaryColor,
    effectType: reaction.effectType,
    timer: 2.8,
    maxTimer: 2.8,
    isSuccess: true,
  };

  state.banner = {
    equation: raceCompletedTimeSec !== null
      ? `HOÀN THÀNH LEVEL ${state.level} TRONG ${raceCompletedTimeSec}s!`
      : tutorialJustFinished
        ? 'HOÀN THÀNH HƯỚNG DẪN! BẮT ĐẦU SINH TỒN!'
        : reaction.equation,
    phenomenonVi: reaction.phenomenonVi,
    color: reaction.primaryColor,
    timer: 3.6,
    maxTimer: 3.6,
    isSuccess: true,
  };

  return { ok: true, incomplete: false, reaction, newlyUnlocked, pointsEarned, tutorialJustFinished, raceCompletedTimeSec };
}

export function setLevel(state, targetLevel) {
  if (!canAdvanceToLevel(state.unlockedReactions, targetLevel)) {
    return false;
  }
  state.level = targetLevel;
  state.notebookTab = targetLevel;
  const stats = getMonsterStatsForLevel(targetLevel);
  for (let i = 0; i < state.monsters.length; i++) {
    const baseSpeed = MONSTER_SPAWNS[i]?.speed || 130;
    const baseDmg = MONSTER_SPAWNS[i]?.damage || 15;
    state.monsters[i].speed = Math.round(baseSpeed * stats.speedMult);
    state.monsters[i].damage = baseDmg + (targetLevel - 1) * 3;
    state.monsters[i].maxHp = stats.hp;
    state.monsters[i].hp = stats.hp;
  }
  // Spawn extra monsters scaling with Level
  while (state.monsters.length < MONSTER_SPAWNS.length + stats.extraMonsters) {
    const idx = state.monsters.length;
    const angle = idx * 1.9;
    const mx = Math.round(1700 + Math.cos(angle) * 320);
    const my = Math.round(520 + Math.sin(angle) * 360);
    state.monsters.push(
      createMonsterFromSpawn({ id: `lvl_monster_${idx}`, x: mx, y: my, speed: 135, aggroRadius: 340, damage: 16 }, idx, targetLevel)
    );
  }
  return true;
}

export function startVersusMode(state) {
  state.versusMode = true;
  state.versusTimer = 120.0;
  state.versusOver = false;
  state.versusWinner = '';
  state.tutorialDone = true;
  state.homeScreenOpen = false;
  state.authOpen = false;
  state.score = 0;
  state.player.x = 580;
  state.player.y = 560;
  state.player.hp = 100;
  state.attackSlashTimer = 0;

  state.p2 = {
    x: 800,
    y: 560,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    walkPhase: 0,
    score: 0,
    stunTimer: 0,
    slashTimer: 0,
    inventory: { CH3COOH: 1, C2H5OH: 1 },
    slots: [null, null],
    condition: 'normal',
    bagOpen: false,
  };
  state.p1VersusBagOpen = false;
  state.slots = [null, null];
  state.reactionCondition = 'normal';
  state.inventory.CH3COOH = 1;
  state.inventory.C2H5OH = 1;
  state.banner = {
    equation: '⚔️ ĐỐI KHÁNG 2 NGƯỜI (2 PHÚT)',
    phenomenonVi: 'P1 (WASD + Space) vs P2 (Mũi tên + Enter) · Ai nhiều điểm hơn thắng!',
    color: '#ea580c',
    timer: 3.6,
    maxTimer: 3.6,
    isSuccess: true,
  };
}

function moveVersusActor(actor, input, speed, dt, obstacles) {
  let ix = input?.x || 0;
  let iy = input?.y || 0;
  const mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
  }
  actor.vx = ix * speed;
  actor.vy = iy * speed;
  if (mag > 0.05) {
    actor.facingX = ix;
    actor.facingY = iy;
    actor.walkPhase += dt * 10;
  }
  const resolved = resolveCircleObstacles(actor.x + actor.vx * dt, actor.y + actor.vy * dt, PLAYER_RADIUS, obstacles);
  actor.x = resolved.x;
  actor.y = resolved.y;
}

export function stepVersusWorld(state, moveP1, moveP2, dt) {
  state.versusTimer = Math.max(0, state.versusTimer - dt);
  if (state.versusTimer === 0) {
    state.versusOver = true;
    state.versusWinner = state.score > state.p2.score
      ? 'P1 THẮNG!'
      : state.p2.score > state.score
        ? 'P2 THẮNG!'
        : 'HÒA NHAU!';
    return { gathered: [], hitByMonster: false };
  }

  if (state.attackSlashTimer > 0) state.attackSlashTimer = Math.max(0, state.attackSlashTimer - dt);
  if (state.p2.slashTimer > 0) state.p2.slashTimer = Math.max(0, state.p2.slashTimer - dt);
  if (state.p2.stunTimer > 0) state.p2.stunTimer = Math.max(0, state.p2.stunTimer - dt);

  const activeChunks = ensureChunksAround(state.chunks, (state.player.x + state.p2.x) / 2, (state.player.y + state.p2.y) / 2);
  const allObstacles = [...state.obstacles];
  const allNodes = [...state.nodes];
  for (const ch of activeChunks) {
    allObstacles.push(...ch.obstacles);
    allNodes.push(...ch.nodes);
  }

  moveVersusActor(state.player, moveP1, state.config.moveSpeed, dt, allObstacles);
  if (state.p2.stunTimer <= 0) {
    moveVersusActor(state.p2, moveP2, state.config.moveSpeed, dt, allObstacles);
  }

  const midX = (state.player.x + state.p2.x) / 2;
  const midY = (state.player.y + state.p2.y) / 2;
  const targetCam = computeCameraForPlayer(midX, midY);
  const lerp = Math.min(1, dt * 10);
  state.camera.x += (targetCam.x - state.camera.x) * lerp;
  state.camera.y += (targetCam.y - state.camera.y) * lerp;

  const gathered = [];
  const gatherDist = state.config.gatherRadius;
  for (const node of allNodes) {
    if (!node.active) {
      node.respawnTimer -= dt;
      if (node.respawnTimer <= 0) {
        node.active = true;
        node.respawnTimer = 0;
        if (node.isOre) node.oreHp = node.maxOreHp || 3;
      }
      continue;
    }

    if (Math.hypot(state.player.x - node.x, state.player.y - node.y) <= gatherDist) {
      node.active = false;
      node.respawnTimer = NODE_RESPAWN_SECONDS;
      state.inventory[node.chemId] = (state.inventory[node.chemId] || 0) + 1;
      gathered.push({ node, chem: CHEMICALS[node.chemId], player: 1 });
      continue;
    }

    if (Math.hypot(state.p2.x - node.x, state.p2.y - node.y) <= gatherDist) {
      node.active = false;
      node.respawnTimer = NODE_RESPAWN_SECONDS;
      state.p2.inventory[node.chemId] = (state.p2.inventory[node.chemId] || 0) + 1;
      gathered.push({ node, chem: CHEMICALS[node.chemId], player: 2 });
    }
  }

  if (state.banner) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) state.banner = null;
  }

  return { gathered, hitByMonster: false };
}

export function selectVersusChemical(state, playerNum, chemId) {
  const inv = playerNum === 2 ? state.p2.inventory : state.inventory;
  const slots = playerNum === 2 ? state.p2.slots : state.slots;
  const used = (slots[0] === chemId ? 1 : 0) + (slots[1] === chemId ? 1 : 0);
  if ((inv[chemId] || 0) - used <= 0) return false;
  if (slots[0] === null) { slots[0] = chemId; return true; }
  if (slots[1] === null) { slots[1] = chemId; return true; }
  return false;
}

export function clearVersusSlot(state, playerNum, idx) {
  const slots = playerNum === 2 ? state.p2.slots : state.slots;
  if (slots[idx] === null) return false;
  slots[idx] = null;
  return true;
}

export function cycleVersusCondition(state, playerNum) {
  const cur = playerNum === 2 ? state.p2.condition : state.reactionCondition;
  const idx = REACTION_CONDITIONS.findIndex((c) => c.id === cur);
  const next = REACTION_CONDITIONS[(idx + 1) % REACTION_CONDITIONS.length];
  if (playerNum === 2) state.p2.condition = next.id;
  else state.reactionCondition = next.id;
  return next;
}

export function triggerVersusReaction(state, playerNum) {
  const inv = playerNum === 2 ? state.p2.inventory : state.inventory;
  const slots = playerNum === 2 ? state.p2.slots : state.slots;
  const cond = playerNum === 2 ? state.p2.condition : state.reactionCondition;

  const [a, b] = slots;
  if (!a || !b) {
    state.banner = {
      equation: `P${playerNum}: HÃY CHỌN ĐỦ 2 CHẤT VÀO Ô!`,
      phenomenonVi: 'Mở TÚI để chọn 2 chất và chọn ĐIỀU KIỆN phù hợp',
      color: '#64748b',
      timer: 2.0,
      maxTimer: 2.0,
      isSuccess: false,
    };
    return { ok: false, incomplete: true, reaction: null };
  }

  const matched = findReaction(a, b);
  if (!matched) {
    slots[0] = null;
    slots[1] = null;
    state.banner = {
      equation: `P${playerNum}: ${CHEMICALS[a].formula} + ${CHEMICALS[b].formula}`,
      phenomenonVi: 'Hai chất này không phản ứng với nhau!',
      color: '#64748b',
      timer: 2.2,
      maxTimer: 2.2,
      isSuccess: false,
    };
    return { ok: false, incomplete: false, reaction: null };
  }

  const reqCond = matched.requiredCondition || 'normal';
  if (cond !== reqCond) {
    const reqMeta = getConditionMeta(reqCond);
    state.banner = {
      equation: `P${playerNum}: SAI ĐIỀU KIỆN PHẢN ỨNG!`,
      phenomenonVi: `Cần điều kiện: ${reqMeta.fullLabelVi}`,
      color: '#f97316',
      timer: 2.5,
      maxTimer: 2.5,
      isSuccess: false,
    };
    return { ok: false, wrongCondition: true, reaction: null };
  }

  slots[0] = null;
  slots[1] = null;
  inv[a] = Math.max(0, (inv[a] || 0) - 1);
  inv[b] = Math.max(0, (inv[b] || 0) - 1);
  if (Array.isArray(matched.products)) {
    for (const prodId of matched.products) {
      inv[prodId] = (inv[prodId] || 0) + 1;
    }
  }

  if (playerNum === 2) state.p2.score += 100;
  else state.score += 100;

  state.banner = {
    equation: `P${playerNum} +100Đ: ${matched.equation}`,
    phenomenonVi: matched.phenomenonVi,
    color: playerNum === 2 ? '#f97316' : '#14b8a6',
    timer: 2.6,
    maxTimer: 2.6,
    isSuccess: true,
  };
  return { ok: true, reaction: matched };
}

export function versusAttack(state, attackerNum) {
  if (!state.versusMode || state.versusOver) return false;
  const attacker = attackerNum === 2 ? state.p2 : state.player;
  const target = attackerNum === 2 ? state.player : state.p2;
  if (attackerNum === 2) state.p2.slashTimer = 0.25;
  else state.attackSlashTimer = 0.25;

  const dx = target.x - attacker.x;
  const dy = target.y - attacker.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 115) {
    if (attackerNum === 2) {
      const stolen = Math.min(20, state.score);
      state.score -= stolen;
      state.p2.score += stolen;
    } else {
      const stolen = Math.min(20, state.p2.score);
      state.p2.score -= stolen;
      state.score += stolen;
      state.p2.stunTimer = 1.1;
    }
    if (dist > 0.1) {
      target.x += (dx / dist) * 48;
      target.y += (dy / dist) * 48;
    }
    return true;
  }
  return false;
}

export function renameCharacter(state, newName) {
  const clean = String(newName || '').trim();
  if (clean.length < 2 || clean.length > 24) {
    return { ok: false, errorVi: 'Tên nhân vật phải từ 2 đến 24 ký tự.' };
  }
  state.characterName = clean;
  return { ok: true, characterName: clean };
}

export function setCharacterGender(state, gender) {
  state.gender = gender === 'female' ? 'female' : 'male';
  return state.gender;
}

export function loadProgressIntoState(state, progress, nickname) {
  if (nickname) {
    state.nickname = nickname;
    state.characterName = nickname;
  }
  if (!progress || typeof progress !== 'object') return;
  if (progress.gender === 'female' || progress.gender === 'male') {
    state.gender = progress.gender;
  }
  if (typeof progress.characterName === 'string' && progress.characterName.trim().length >= 2) {
    state.characterName = progress.characterName.trim();
  }
  if (Number.isFinite(progress.score)) {
    state.score = Math.max(0, progress.score);
  }
  if (Number.isFinite(progress.coins)) {
    state.coins = Math.max(0, progress.coins);
  }
  if (Array.isArray(progress.openedChests)) {
    state.openedChests = [...new Set(progress.openedChests)];
  }
  if (typeof progress.tutorialDone === 'boolean') {
    state.tutorialDone = progress.tutorialDone;
    state.tutorialStep = progress.tutorialDone ? 4 : 0;
  }
  if (Array.isArray(progress.unlockedReactions)) {
    state.unlockedReactions = [...new Set(progress.unlockedReactions)];
  }
  if (Number.isFinite(progress.level) && canAdvanceToLevel(state.unlockedReactions, progress.level)) {
    setLevel(state, progress.level);
  }
  if (progress.inventory && typeof progress.inventory === 'object') {
    for (const id of CHEMICAL_ORDER) {
      if (Number.isFinite(progress.inventory[id])) {
        state.inventory[id] = Math.max(0, progress.inventory[id]);
      }
    }
  }
  if (progress.homeStorage && typeof progress.homeStorage === 'object') {
    for (const id of CHEMICAL_ORDER) {
      if (Number.isFinite(progress.homeStorage[id])) {
        state.homeStorage[id] = Math.max(0, progress.homeStorage[id]);
      }
    }
  }
}

export function exportProgressFromState(state) {
  return {
    level: state.level,
    score: state.score || 0,
    coins: state.coins || 0,
    characterName: state.characterName || state.nickname,
    gender: state.gender || 'male',
    tutorialDone: state.tutorialDone,
    unlockedReactions: [...state.unlockedReactions],
    openedChests: [...state.openedChests],
    inventory: { ...state.inventory },
    homeStorage: { ...state.homeStorage },
  };
}

export function depositToHome(state, chemId, amount = 1) {
  const available = (state.inventory[chemId] || 0) - countInSlots(state, chemId);
  if (available <= 0) return false;
  const qty = Math.min(available, Math.max(1, amount));
  state.inventory[chemId] -= qty;
  state.homeStorage[chemId] = (state.homeStorage[chemId] || 0) + qty;
  return true;
}

export function withdrawFromHome(state, chemId, amount = 1) {
  const stored = state.homeStorage[chemId] || 0;
  if (stored <= 0) return false;
  const qty = Math.min(stored, Math.max(1, amount));
  state.homeStorage[chemId] -= qty;
  state.inventory[chemId] = (state.inventory[chemId] || 0) + qty;
  return true;
}

export function getCollectionStats(state) {
  let collected = 0;
  for (const id of CHEMICAL_ORDER) {
    if ((state.homeStorage[id] || 0) > 0 || (state.inventory[id] || 0) > 0) {
      collected++;
    }
  }
  return { collected, total: CHEMICAL_ORDER.length };
}

export function enterBuilding(state, buildingId) {
  const tpl = getInteriorTemplate(buildingId);
  state.currentInterior = {
    buildingId,
    playerX: INTERIOR_EXIT_DOOR.x,
    playerY: INTERIOR_EXIT_DOOR.y - 54,
    exitCooldown: 0.45,
    pickups: tpl.pickups.map((p) => ({ ...p, active: true, respawnTimer: 0 })),
  };
  state.nearDoorBuilding = null;
  state.nearInteriorStation = false;
  if (!state.tutorialDone && state.tutorialStep <= 2 && (buildingId === 'lab_hq' || buildingId === 'academy_hq')) {
    state.tutorialStep = 3;
  }
  return true;
}

export function exitBuilding(state) {
  if (!state.currentInterior) return false;
  const building = state.obstacles.find((o) => o.id === state.currentInterior.buildingId);
  if (building && building.door) {
    state.player.x = building.door.x;
    state.player.y = building.door.y + 18;
  }
  state.currentInterior = null;
  state.nearInteriorStation = false;
  return true;
}

export function interactInteriorStation(state) {
  if (!state.currentInterior) return { ok: false };
  const tpl = getInteriorTemplate(state.currentInterior.buildingId);
  const st = tpl.station;

  if (st.type === 'home_storage') {
    state.homeOpen = true;
    return { ok: true, type: 'home_storage' };
  }

  if (st.type === 'medkit') {
    state.bandages += 1;
    if (state.player.hp < state.player.maxHp) {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 30);
    }
    state.banner = {
      equation: 'ĐÃ LẤY BĂNG CỨU THƯƠNG (+1)',
      phenomenonVi: `Hồi máu & hiện có ${state.bandages} băng cứu thương`,
      color: '#ef4444',
      timer: 2.6,
      maxTimer: 2.6,
      isSuccess: true,
    };
    return { ok: true, type: 'medkit' };
  }

  if (st.type === 'weapon_rack') {
    state.hasWeapon = true;
    state.banner = {
      equation: 'ĐÃ NHẬN VŨ KHÍ: KIẾM HÓA HỌC ⚔️',
      phenomenonVi: 'Bấm nút ĐÁNH (hoặc phím F) để tiêu diệt quái Slime!',
      color: '#38bdf8',
      timer: 3.0,
      maxTimer: 3.0,
      isSuccess: true,
    };
    return { ok: true, type: 'weapon_rack' };
  }

  if (st.type === 'library_books') {
    state.libraryOpen = true;
    return { ok: true, type: 'library_books' };
  }

  if (st.type === 'lab_bench') {
    // Auto-load Glucozo + AgNO3 if player has them, or give hint
    if ((state.inventory.Glucozo || 0) > 0 && (state.inventory.AgNO3 || 0) > 0) {
      state.slots[0] = 'Glucozo';
      state.slots[1] = 'AgNO3';
      return { ok: true, type: 'lab_bench', autoReact: true };
    }
    state.banner = {
      equation: 'BÀN THÍ NGHIỆM TRÁNG GƯƠNG',
      phenomenonVi: 'Hãy nhặt C₆H₁₂O₆ & AgNO₃ ngay trong Phòng Lab rồi bấm PHẢN ỨNG!',
      color: '#a855f7',
      timer: 3.2,
      maxTimer: 3.2,
      isSuccess: true,
    };
    return { ok: true, type: 'lab_bench', autoReact: false };
  }

  return { ok: false };
}

export function useBandage(state) {
  if (state.bandages <= 0 || state.player.hp >= state.player.maxHp) return false;
  state.bandages -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
  return true;
}

export function attackMonsters(state) {
  if (!state.hasWeapon || state.currentInterior || state.gameOver) {
    return { hit: false, defeated: 0 };
  }
  state.attackSlashTimer = 0.25;
  let hit = false;
  let defeated = 0;

  const allMonsters = [...state.monsters];
  for (const ch of Object.values(state.chunks)) {
    allMonsters.push(...ch.monsters);
  }

  for (const m of allMonsters) {
    if (!m.alive) continue;
    const dx = m.x - state.player.x;
    const dy = m.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 115) {
      hit = true;
      m.hp -= 50;
      m.stunTimer = 0.6;
      if (dist > 0.1) {
        m.x += (dx / dist) * 42;
        m.y += (dy / dist) * 42;
      }
      if (m.hp <= 0) {
        m.alive = false;
        m.respawnTimer = 14.0;
        m.chasing = false;
        defeated++;
      }
    }
  }
  return { hit, defeated };
}

export function canCraftBombFrom(chemId) {
  const chem = CHEMICALS[chemId];
  if (!chem) return false;
  return chem.category === 'product' || ['HCl', 'CH3COOH', 'NaOH', 'Br2', 'I2'].includes(chemId);
}

export function craftChemBomb(state, chemId) {
  if (!canCraftBombFrom(chemId)) return false;
  const avail = (state.inventory[chemId] || 0) - countInSlots(state, chemId);
  if (avail <= 0) return false;
  state.inventory[chemId] -= 1;
  state.chemBombs = (state.chemBombs || 0) + 3;
  return true;
}

export function throwChemBomb(state, onExplode) {
  if ((state.chemBombs || 0) <= 0 || state.currentInterior || state.gameOver) {
    return false;
  }
  state.chemBombs -= 1;

  // Aim at nearest alive monster within 480px, else facing direction
  let dirX = state.player.facingX || 0;
  let dirY = state.player.facingY || 1;
  let bestDist = 480;

  const allMonsters = [...state.monsters];
  for (const ch of Object.values(state.chunks)) {
    allMonsters.push(...ch.monsters);
  }
  for (const m of allMonsters) {
    if (!m.alive) continue;
    const d = Math.hypot(m.x - state.player.x, m.y - state.player.y);
    if (d < bestDist && d > 1) {
      bestDist = d;
      dirX = (m.x - state.player.x) / d;
      dirY = (m.y - state.player.y) / d;
    }
  }

  const mag = Math.hypot(dirX, dirY) || 1;
  const speed = 420;
  state.playerProjectiles.push({
    x: state.player.x,
    y: state.player.y,
    vx: (dirX / mag) * speed,
    vy: (dirY / mag) * speed,
    damage: 110,
    life: 0.9,
    color: '#bef264',
    onExplode,
  });
  return true;
}

export function mineNearbyOre(state) {
  if (state.currentInterior || state.gameOver) return { hit: false, broken: false };

  const allNodes = [...state.nodes];
  for (const ch of Object.values(state.chunks)) {
    allNodes.push(...ch.nodes);
  }

  let target = null;
  let bestDist = state.config.gatherRadius + 24;
  for (const n of allNodes) {
    if (!n.active || !n.isOre) continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d <= bestDist) {
      bestDist = d;
      target = n;
    }
  }

  if (!target) return { hit: false, broken: false };
  target.oreHp = Math.max(0, (target.oreHp || 3) - 1);
  if (target.oreHp === 0) {
    target.active = false;
    target.respawnTimer = NODE_RESPAWN_SECONDS;
    target.oreHp = target.maxOreHp || 3;
    state.inventory[target.chemId] = (state.inventory[target.chemId] || 0) + 1;
    if (!state.tutorialDone && state.tutorialStep === 0) {
      state.tutorialStep = 1;
    }
    return { hit: true, broken: true, node: target, chem: CHEMICALS[target.chemId] };
  }
  return { hit: true, broken: false, node: target, chem: CHEMICALS[target.chemId] };
}

export function openTreasureChest(state, chest, rng = Math.random) {
  if (!chest || state.openedChests.includes(chest.id)) return null;
  const question = pickRandomQuestion(rng);
  state.activeChest = { chest, question };
  return state.activeChest;
}

export function submitTreasurePassword(state, answerInput, rng = Math.random) {
  if (!state.activeChest) return { ok: false, errorVi: 'Không có rương nào đang mở.' };
  const { chest, question } = state.activeChest;
  if (!checkTreasureAnswer(question, answerInput)) {
    return {
      ok: false,
      errorVi: 'Sai mật khẩu! Hãy vào Thư viện Trường (Học viện) đọc lại Sách Hóa Học 12!',
    };
  }

  state.openedChests.push(chest.id);
  const reward = rollTreasureReward(rng);
  state.coins = (state.coins || 0) + reward.coins;
  state.inventory[reward.chemId] = (state.inventory[reward.chemId] || 0) + 1;
  state.activeChest = null;
  state.nearChest = null;

  const chem = CHEMICALS[reward.chemId];
  state.banner = {
    equation: `MỞ KHO BÁU THÀNH CÔNG! +${reward.coins} XU`,
    phenomenonVi: `Nhận chất hiếm: ${chem.formula} (${chem.nameVi})`,
    color: '#fde047',
    timer: 3.6,
    maxTimer: 3.6,
    isSuccess: true,
  };
  return { ok: true, coins: reward.coins, chem };
}
