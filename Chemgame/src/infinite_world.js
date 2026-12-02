/**
 * Chem Survival Academy — Infinite Procedural Chunk Generator
 *
 * Pure ES module generating deterministic 640x640 Earth-like chunks
 * in every direction beyond the central Town & Lab Hub (0..1500, 0..1180).
 */

export const CHUNK_SIZE = 640;

const PROCEDURAL_BIOMES = [
  {
    id: 'forest',
    nameVi: 'Rừng cây & Tự nhiên',
    groundColor: '#2d5a3c',
    accentColor: '#366947',
    chemicals: ['C2H5OH', 'ChatBeo', 'Glucozo', 'TinhBot', 'Peptit'],
  },
  {
    id: 'lake',
    nameVi: 'Hồ nước & Suối',
    groundColor: '#528255',
    accentColor: '#639466',
    chemicals: ['H2O', 'I2', 'Br2'],
  },
  {
    id: 'mine',
    nameVi: 'Mỏ Quặng Kim Loại & Phi Kim',
    groundColor: '#78716c',
    accentColor: '#8c837c',
    chemicals: ['Fe', 'Zn', 'Al', 'Na', 'S', 'CuSO4', 'CuOH2'],
  },
  {
    id: 'factory',
    nameVi: 'Khu Công nghiệp Hóa chất',
    groundColor: '#52525b',
    accentColor: '#63636e',
    chemicals: ['CH3COOH', 'CH3COOC2H5', 'CH3NH2', 'Anilin', 'Etilen', 'HCl', 'NaOH', 'AgNO3', 'FeCl3'],
  },
];

export function hashCoords(cx, cy, salt = 0) {
  let h = (cx * 374761393 + cy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function isTownHubChunk(cx, cy) {
  return cx >= 0 && cx <= 2 && cy >= 0 && cy <= 1;
}

export function getChunkBiome(cx, cy) {
  if (isTownHubChunk(cx, cy)) {
    return {
      id: 'town',
      nameVi: 'Thị trấn & Phòng Lab',
      groundColor: '#4d7c4f',
      accentColor: '#5c8f5e',
      chemicals: ['CH3COOH', 'HCl', 'AgNO3', 'Glucozo'],
    };
  }
  const idx = Math.floor(hashCoords(cx, cy, 11) * PROCEDURAL_BIOMES.length);
  return PROCEDURAL_BIOMES[idx];
}

export function generateChunk(cx, cy) {
  const biome = getChunkBiome(cx, cy);
  const ox = cx * CHUNK_SIZE;
  const oy = cy * CHUNK_SIZE;

  if (isTownHubChunk(cx, cy)) {
    return { key: `${cx},${cy}`, cx, cy, biome, obstacles: [], waterBodies: [], nodes: [], monsters: [], chests: [] };
  }

  const obstacles = [];
  const waterBodies = [];
  const nodes = [];
  const monsters = [];
  const chests = [];

  if (biome.id === 'forest') {
    for (let i = 0; i < 3; i++) {
      const tx = ox + 80 + Math.floor(hashCoords(cx, cy, 20 + i) * (CHUNK_SIZE - 220));
      const ty = oy + 80 + Math.floor(hashCoords(cx, cy, 30 + i) * (CHUNK_SIZE - 220));
      obstacles.push({ id: `t_${cx}_${cy}_${i}`, type: 'tree', x: tx, y: ty, w: 96, h: 96 });
    }
  } else if (biome.id === 'mine') {
    for (let i = 0; i < 2; i++) {
      const rx = ox + 90 + Math.floor(hashCoords(cx, cy, 40 + i) * (CHUNK_SIZE - 240));
      const ry = oy + 90 + Math.floor(hashCoords(cx, cy, 50 + i) * (CHUNK_SIZE - 240));
      obstacles.push({ id: `r_${cx}_${cy}_${i}`, type: 'rock', x: rx, y: ry, w: 115, h: 90 });
    }
  } else if (biome.id === 'lake') {
    const wx = ox + 140;
    const wy = oy + 140;
    waterBodies.push({ id: `w_${cx}_${cy}`, x: wx, y: wy, w: 320, h: 280 });
    obstacles.push({ id: `wc_${cx}_${cy}`, type: 'water', x: wx + 24, y: wy + 24, w: 272, h: 232 });
  } else if (biome.id === 'factory') {
    const tx = ox + 220;
    const ty = oy + 200;
    obstacles.push({ id: `tk_${cx}_${cy}`, type: 'tank', x: tx, y: ty, w: 110, h: 110 });
  }

  // Spawn 2 environment-matched chemical nodes per chunk (ores & solids have oreHp = 3)
  for (let i = 0; i < 2; i++) {
    const chemIdx = Math.floor(hashCoords(cx, cy, 60 + i) * biome.chemicals.length);
    const chemId = biome.chemicals[chemIdx];
    const isSolidOre = ['Fe', 'Zn', 'Al', 'Na', 'S', 'ChatBeo', 'CuOH2'].includes(chemId);
    const nx = ox + 70 + Math.floor(hashCoords(cx, cy, 70 + i) * (CHUNK_SIZE - 140));
    const ny = oy + 70 + Math.floor(hashCoords(cx, cy, 80 + i) * (CHUNK_SIZE - 140));
    nodes.push({
      id: `cn_${cx}_${cy}_${i}`,
      chemId,
      x: nx,
      y: ny,
      isOre: isSolidOre,
      oreHp: isSolidOre ? 3 : 0,
      maxOreHp: isSolidOre ? 3 : 0,
      active: true,
      respawnTimer: 0,
    });
  }

  // Spawn 1 patrolling Slime in ~55% of chunks
  if (hashCoords(cx, cy, 99) < 0.55) {
    const mx = ox + 120 + Math.floor(hashCoords(cx, cy, 101) * (CHUNK_SIZE - 240));
    const my = oy + 120 + Math.floor(hashCoords(cx, cy, 102) * (CHUNK_SIZE - 240));
    monsters.push({
      id: `cm_${cx}_${cy}`,
      kind: 'slime',
      x: mx,
      y: my,
      homeX: mx,
      homeY: my,
      speed: 128,
      aggroRadius: 300,
      damage: 15,
      hp: 80,
      maxHp: 80,
      alive: true,
      respawnTimer: 0,
      chasing: false,
      stunTimer: 0,
      attackCooldown: 0,
      patrolPhase: (cx + cy) * 1.1,
    });
  }

  // Spawn 1 Treasure Chest in ~35% of chunks
  if (hashCoords(cx, cy, 123) < 0.35) {
    const chx = ox + 100 + Math.floor(hashCoords(cx, cy, 124) * (CHUNK_SIZE - 200));
    const chy = oy + 100 + Math.floor(hashCoords(cx, cy, 125) * (CHUNK_SIZE - 200));
    chests.push({ id: `chest_${cx}_${cy}`, x: chx, y: chy });
  }

  return { key: `${cx},${cy}`, cx, cy, biome, obstacles, waterBodies, nodes, monsters, chests };
}