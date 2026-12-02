/**
 * Chem Survival Academy — Town & Lab Hub + Infinite World Integration
 */

import { CHUNK_SIZE, getChunkBiome } from './infinite_world.js';

export const MAP_WIDTH = 3200;
export const MAP_HEIGHT = 2400;

export const BIOMES = [
  { id: 'town', nameVi: 'Thị trấn & Phòng Lab', x: 0, y: 0, w: 1450, h: 1180, groundColor: '#4d7c4f', accentColor: '#5c8f5e' },
  { id: 'forest', nameVi: 'Rừng cây Tự nhiên', x: 1450, y: 0, w: 1750, h: 1180, groundColor: '#2d5a3c', accentColor: '#366947' },
  { id: 'mine', nameVi: 'Mỏ muối & Quặng khoáng', x: 0, y: 1180, w: 1260, h: 1220, groundColor: '#78716c', accentColor: '#8c837c' },
  { id: 'lake', nameVi: 'Hồ nước & Suối', x: 1260, y: 1180, w: 980, h: 1220, groundColor: '#528255', accentColor: '#639466' },
  { id: 'factory', nameVi: 'Khu Công nghiệp Hóa chất', x: 2240, y: 1180, w: 960, h: 1220, groundColor: '#52525b', accentColor: '#63636e' },
];

export const ROADS = [
  { x: 160, y: 510, w: 1580, h: 100, color: '#a89f91' },
  { x: 640, y: 200, w: 100, h: 1220, color: '#a89f91' },
];

export const WATER_BODIES = [];

export const HOME_DOOR = { x: 580, y: 382, radius: 85 };

export const OBSTACLES = [
  { id: 'house_1', type: 'house', x: 200, y: 200, w: 210, h: 180, roofColor: '#dc2626', label: 'Nhà dân (Vũ khí)', door: { x: 305, y: 396 } },
  { id: 'house_home', type: 'house', x: 480, y: 180, w: 200, h: 175, roofColor: '#d97706', label: 'Nhà & Kho riêng', door: { x: 580, y: 382 } },
  { id: 'lab_hq', type: 'lab', x: 820, y: 170, w: 270, h: 210, roofColor: '#0284c7', label: 'Phòng Lab', door: { x: 955, y: 398 } },
  { id: 'academy_hq', type: 'lab', x: 1140, y: 180, w: 240, h: 195, roofColor: '#0d9488', label: 'Thư viện Trường', door: { x: 1260, y: 394 } },
  { id: 'house_3', type: 'house', x: 210, y: 700, w: 210, h: 180, roofColor: '#2563eb', label: 'Nhà gỗ (Vũ khí)', door: { x: 315, y: 896 } },
  { id: 'house_4', type: 'house', x: 850, y: 710, w: 200, h: 175, roofColor: '#dc2626', label: 'Trạm y tế', door: { x: 950, y: 902 } },
  { id: 'tree_13', type: 'tree', x: 1120, y: 740, w: 94, h: 94 },
  { id: 'tree_14', type: 'tree', x: 110, y: 460, w: 92, h: 92 },
];

export const EARTH_NODES = [
  // Town Lab & Plaza starter chemicals
  { id: 'node_ch3cooh_lab', chemId: 'CH3COOH', x: 840, y: 440 },
  { id: 'node_c2h5oh_town', chemId: 'C2H5OH', x: 1160, y: 560 },
  { id: 'node_naoh_lab', chemId: 'NaOH', x: 980, y: 440 },
  { id: 'node_ch3cooc2h5_lab', chemId: 'CH3COOC2H5', x: 1120, y: 440 },
  { id: 'node_glucozo_town', chemId: 'Glucozo', x: 1280, y: 440 },
  { id: 'node_agno3_lab', chemId: 'AgNO3', x: 760, y: 620 },
  { id: 'node_hcl_town', chemId: 'HCl', x: 540, y: 820 },

  // Nearby Metal Ore & Nonmetal Solid Mine (requiring player to mine with Pickaxe!)
  { id: 'ore_fe_1', chemId: 'Fe', x: 420, y: 1020, isOre: true, oreHp: 3, maxOreHp: 3 },
  { id: 'ore_zn_1', chemId: 'Zn', x: 560, y: 1060, isOre: true, oreHp: 3, maxOreHp: 3 },
  { id: 'ore_al_1', chemId: 'Al', x: 700, y: 1030, isOre: true, oreHp: 3, maxOreHp: 3 },
  { id: 'ore_na_1', chemId: 'Na', x: 840, y: 1050, isOre: true, oreHp: 3, maxOreHp: 3 },
  { id: 'ore_s_1', chemId: 'S', x: 490, y: 1140, isOre: true, oreHp: 3, maxOreHp: 3 },
  { id: 'ore_chatbeo_1', chemId: 'ChatBeo', x: 460, y: 660, isOre: true, oreHp: 3, maxOreHp: 3 },
];

export const MONSTER_SPAWNS = [
  { id: 'slime_out_1', kind: 'slime', x: 1680, y: 420, speed: 125, aggroRadius: 310, damage: 15 },
  { id: 'slime_out_2', kind: 'slime', x: -240, y: 520, speed: 130, aggroRadius: 310, damage: 15 },
];

export const STARTER_CHESTS = [
  { id: 'chest_town_1', x: 1080, y: 660 },
  { id: 'chest_town_2', x: 320, y: 580 },
  { id: 'chest_mine_1', x: 620, y: 1240 },
  { id: 'chest_east_1', x: 1520, y: 580 },
];

export function getBiomeAt(x, y) {
  const cx = Math.floor(x / CHUNK_SIZE);
  const cy = Math.floor(y / CHUNK_SIZE);
  return getChunkBiome(cx, cy);
}

export function resolveCircleObstacles(x, y, radius, obstacles = OBSTACLES) {
  let px = x;
  let py = y;

  for (const obs of obstacles) {
    const closestX = Math.max(obs.x, Math.min(px, obs.x + obs.w));
    const closestY = Math.max(obs.y, Math.min(py, obs.y + obs.h));
    const dx = px - closestX;
    const dy = py - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        px += (dx / dist) * push;
        py += (dy / dist) * push;
      } else {
        const leftPen = px - obs.x;
        const rightPen = obs.x + obs.w - px;
        const topPen = py - obs.y;
        const bottomPen = obs.y + obs.h - py;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) px = obs.x - radius;
        else if (minPen === rightPen) px = obs.x + obs.w + radius;
        else if (minPen === topPen) py = obs.y - radius;
        else py = obs.y + obs.h + radius;
      }
    }
  }

  return { x: px, y: py };
}
