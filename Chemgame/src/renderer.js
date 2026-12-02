/**
 * Chem Survival Academy — Landscape 1280x720 Pixel-Art Renderer
 *
 * Uses generated 16-bit pixel-art sprites from `asset_map.json` (with crisp
 * pixel fallback if an image is still loading) for:
 * - Explorer character, chasing Slime monsters, lush Trees, Town Houses, and Reaction Flask
 * - Expanded 2400x1800 Earth-like biomes, roads, water, rocks, and factory
 * - Top-left HP bar + Biome badge, Top-right Mini-map
 * - Bottom-right Lab Dock (Slots + Bình phản ứng + PHẢN ỨNG + KHO ĐỒ)
 * - Kho đồ modal (Chất đã nhặt vs Sản phẩm phản ứng) & Game Over Respawn overlay
 */

import { CHEMICALS, getConditionMeta } from './chemistry.js';
import {
  BIOMES,
  ROADS,
  WATER_BODIES,
  HOME_DOOR,
  MAP_WIDTH,
  MAP_HEIGHT,
  getBiomeAt,
} from './map.js';
import {
  VIEW_WIDTH,
  VIEW_HEIGHT,
  countInSlots,
  getCollectionStats,
  canCraftBombFrom,
} from './world.js';
import { UI_RECTS, getInventoryGridRects, getHomeGridRects, getVersusBagRects } from './layout.js';
import { getLevelMeta, getLevelProgress, canAdvanceToLevel } from './progression.js';
import {
  INTERIOR_WIDTH,
  INTERIOR_HEIGHT,
  INTERIOR_EXIT_DOOR,
  getInteriorTemplate,
} from './interiors.js';
import { CHUNK_SIZE, isTownHubChunk } from './infinite_world.js';

function drawChemicalIcon(ctx, chem, cx, cy, size = 48) {
  const s = size;
  const x = Math.round(cx);
  const y = Math.round(cy);
  const form = chem.form || 'solution';

  if (form === 'solution') {
    // Glass test tube (ống nghiệm) with colored solution inside
    const tw = Math.round(s * 0.44);
    const th = Math.round(s * 0.84);
    const tx = x - Math.round(tw / 2);
    const ty = y - Math.round(th / 2);
    // Tube outline
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tx - 3, ty, tw + 6, th + 3);
    // Glass rim
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(tx - 5, ty - 3, tw + 10, 6);
    // Empty upper glass
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx, ty + 3, tw, th - 3);
    // Colored liquid (bottom 65%)
    const lh = Math.round(th * 0.65);
    ctx.fillStyle = chem.color;
    ctx.fillRect(tx, ty + th - lh, tw, lh);
    // Liquid meniscus highlight
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(tx + 2, ty + th - lh, tw - 4, 4);
    ctx.fillRect(tx + 3, ty + 6, 3, th - 12);
    return;
  }

  if (form === 'metal') {
    // Metallic ore / ingot nugget with specular sheen
    const w = Math.round(s * 0.86);
    const h = Math.round(s * 0.62);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - Math.round(w / 2) - 3, y - Math.round(h / 2) - 3, w + 6, h + 6);
    ctx.fillStyle = chem.accent;
    ctx.fillRect(x - Math.round(w / 2), y - Math.round(h / 2), w, h);
    ctx.fillStyle = chem.color;
    ctx.fillRect(x - Math.round(w / 2) + 3, y - Math.round(h / 2) + 3, w - 8, h - 10);
    // Metallic shine
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - Math.round(w / 2) + 6, y - Math.round(h / 2) + 6, Math.round(w * 0.45), 5);
    return;
  }

  if (form === 'crystal' || form === 'stone') {
    // Faceted crystal cluster or mineral rock
    const r = Math.round(s * 0.38);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - r - 3, y - r + 4, r * 2 + 6, r * 2 - 2);
    ctx.fillRect(x - Math.round(r * 0.6) - 3, y - r - 4, Math.round(r * 1.2) + 6, r + 6);
    ctx.fillStyle = chem.accent;
    ctx.fillRect(x - r, y - r + 6, r * 2, r * 2 - 8);
    ctx.fillStyle = chem.color;
    ctx.fillRect(x - Math.round(r * 0.6), y - r - 1, Math.round(r * 1.2), r * 2 - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x - Math.round(r * 0.35), y - r + 2, 6, 8);
    return;
  }

  // 'gas': sealed gas jar
  const gw = Math.round(s * 0.64);
  const gh = Math.round(s * 0.78);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - Math.round(gw / 2) - 3, y - Math.round(gh / 2) - 3, gw + 6, gh + 6);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - Math.round(gw / 2), y - Math.round(gh / 2), gw, gh);
  ctx.fillStyle = chem.color;
  ctx.fillRect(x - Math.round(gw / 2) + 4, y - Math.round(gh / 2) + 8, gw - 8, gh - 12);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - Math.round(gw / 2) - 2, y - Math.round(gh / 2) - 4, gw + 4, 7);
}

function drawPixelBox(ctx, x, y, w, h, fill, border = '#0f172a', borderWidth = 4) {
  ctx.fillStyle = border;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  ctx.fillStyle = fill;
  ctx.fillRect(
    Math.round(x + borderWidth),
    Math.round(y + borderWidth),
    Math.round(w - borderWidth * 2),
    Math.round(h - borderWidth * 2)
  );
}

function drawSprite(ctx, sprites, key, x, y, w, h) {
  const img = sprites && sprites[key];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    return true;
  }
  return false;
}

export function renderFrame(ctx, state, effects, uiState, mode, sprites) {
  ctx.imageSmoothingEnabled = false;

  const camX = Math.round(state.camera.x);
  const camY = Math.round(state.camera.y);

  // 1. World Viewport or Interior Room (1280x720)
  if (state.currentInterior) {
    renderInteriorScene(ctx, state, sprites);
  } else {
    ctx.save();
    ctx.translate(-camX, -camY);

    renderBiomesAndRoads(ctx, state, camX, camY);
    renderChunkWaterAndProps(ctx, state, sprites);
    renderBuildingDoors(ctx, state);
    renderObstacles(ctx, state, sprites);
    renderChests(ctx, state);
    renderNodes(ctx, state, uiState, mode);
    renderMonsters(ctx, state, sprites);
    renderProjectiles(ctx, state);
    renderPlayer(ctx, state, uiState, mode, sprites);
    if (state.versusMode) {
      renderPlayer2(ctx, state, sprites);
    }
    renderWorldEffects(ctx, effects);

    ctx.restore();
  }

  // 2. Landscape HUD Overlays
  renderHud(ctx, state, effects, uiState, mode, sprites);

  // 3. Kho đồ Modal
  if (state.inventoryOpen) {
    renderInventoryModal(ctx, state);
  }

  // 4. Nhà & Tủ Sưu tầm Modal
  if (state.homeOpen) {
    renderHomeModal(ctx, state);
  }

  // 5. Sổ tay Ôn tập & Chuyển Level Modal
  if (state.notebookOpen) {
    renderNotebookModal(ctx, state);
  }

  // 6. Dedicated Lab Experiment Workbench Modal
  if (state.labBenchOpen) {
    renderLabBenchModal(ctx, state, effects, sprites);
  }

  // 7. Game Over Overlay
  if (state.gameOver) {
    renderGameOverModal(ctx);
  }

  // 8. 2-Player Versus Over Modal
  if (state.versusOver) {
    renderVersusOverModal(ctx, state);
  }
}

function renderBiomesAndRoads(ctx, state, camX, camY) {
  // Draw infinite procedural chunk grounds visible in viewport
  const minCx = Math.floor(camX / CHUNK_SIZE);
  const maxCx = Math.floor((camX + VIEW_WIDTH) / CHUNK_SIZE);
  const minCy = Math.floor(camY / CHUNK_SIZE);
  const maxCy = Math.floor((camY + VIEW_HEIGHT) / CHUNK_SIZE);

  for (let cx = minCx; cx <= maxCx; cx++) {
    for (let cy = minCy; cy <= maxCy; cy++) {
      const ch = state.chunks[`${cx},${cy}`];
      const b = ch ? ch.biome : { groundColor: '#2d5a3c', accentColor: '#366947' };
      const ox = cx * CHUNK_SIZE;
      const oy = cy * CHUNK_SIZE;
      ctx.fillStyle = b.groundColor;
      ctx.fillRect(ox, oy, CHUNK_SIZE, CHUNK_SIZE);
      ctx.fillStyle = b.accentColor;
      for (let gx = ox; gx < ox + CHUNK_SIZE; gx += 64) {
        for (let gy = oy; gy < oy + CHUNK_SIZE; gy += 64) {
          if (((Math.floor(gx / 64) + Math.floor(gy / 64)) & 1) === 0) {
            ctx.fillRect(gx, gy, 64, 64);
          }
        }
      }
    }
  }

  for (const r of ROADS) {
    ctx.fillStyle = '#57534e';
    ctx.fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
    ctx.fillStyle = r.color;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
}

function renderChunkWaterAndProps(ctx, state, sprites) {
  const waveOffset = Math.sin(state.time * 2.5) * 4;
  for (const ch of Object.values(state.chunks)) {
    if (isTownHubChunk(ch.cx, ch.cy)) continue;
    for (const w of ch.waterBodies) {
      ctx.fillStyle = '#d6c79c';
      ctx.fillRect(w.x - 16, w.y - 16, w.w + 32, w.h + 32);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = '#38bdf8';
      for (let wx = w.x + 24; wx < w.x + w.w - 40; wx += 80) {
        for (let wy = w.y + 28; wy < w.y + w.h - 28; wy += 64) {
          ctx.fillRect(Math.round(wx + waveOffset), wy, 36, 8);
        }
      }
    }
    renderObstacleList(ctx, ch.obstacles, sprites);
    renderChestList(ctx, ch.chests || [], state.openedChests);
    renderNodeList(ctx, ch.nodes, state.time, null, 'play');
    renderMonsterList(ctx, ch.monsters, state.time, sprites);
  }
}

function renderBuildingDoors(ctx, state) {
  const pulse = 0.55 + 0.3 * Math.sin(state.time * 4);
  for (const obs of state.obstacles) {
    if (!obs.door) continue;
    const isHome = obs.id === 'house_home';
    ctx.save();
    ctx.globalAlpha = pulse;
    drawPixelBox(
      ctx,
      obs.door.x - 36,
      obs.door.y - 18,
      72,
      36,
      isHome ? '#f59e0b' : '#0284c7',
      isHome ? '#fef08a' : '#bae6fd',
      3
    );
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VÀO', obs.door.x, obs.door.y);
  }
}

function drawInteriorWindow(ctx, x, y) {
  drawPixelBox(ctx, x, y, 54, 42, '#7dd3fc', '#451a03', 4);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(x + 6, y + 6, 18, 14);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(x + 25, y + 4, 4, 34);
  ctx.fillRect(x + 4, y + 19, 46, 4);
}

function drawInteriorBed(ctx, x, y, blanketColor = '#dc2626') {
  // Wooden frame
  drawPixelBox(ctx, x, y, 64, 92, '#78350f', '#0f172a', 3);
  // White pillow
  drawPixelBox(ctx, x + 8, y + 8, 48, 22, '#f8fafc', '#cbd5e1', 2);
  // Blanket
  drawPixelBox(ctx, x + 6, y + 34, 52, 50, blanketColor, '#0f172a', 2);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(x + 10, y + 38, 44, 8);
}

function drawInteriorCabinet(ctx, x, y, color = '#92400e') {
  drawPixelBox(ctx, x, y, 68, 78, color, '#0f172a', 3);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(x + 33, y + 8, 3, 62);
  // Brass handles
  ctx.fillStyle = '#fde047';
  ctx.fillRect(x + 26, y + 34, 4, 8);
  ctx.fillRect(x + 39, y + 34, 4, 8);
}

function drawInteriorFlowerVase(ctx, x, y, flowerColor = '#f43f5e') {
  // Small round/square wooden table
  drawPixelBox(ctx, x - 22, y - 10, 44, 34, '#b45309', '#0f172a', 3);
  // Ceramic vase
  drawPixelBox(ctx, x - 9, y - 22, 18, 16, '#38bdf8', '#0f172a', 2);
  // Green stems & leaves
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(x - 2, y - 34, 4, 14);
  ctx.fillRect(x - 8, y - 30, 5, 4);
  ctx.fillRect(x + 3, y - 28, 5, 4);
  // Blossoms
  ctx.fillStyle = flowerColor;
  ctx.fillRect(x - 6, y - 40, 12, 9);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(x - 2, y - 37, 4, 4);
}

function drawInteriorRug(ctx, x, y, w, h, mainColor, borderColor) {
  drawPixelBox(ctx, x, y, w, h, mainColor, borderColor, 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 14, y + 14, w - 28, h - 28);
  // Fringe ends
  ctx.fillStyle = '#fef08a';
  for (let fx = x + 8; fx < x + w - 8; fx += 14) {
    ctx.fillRect(fx, y - 4, 6, 4);
    ctx.fillRect(fx, y + h, 6, 4);
  }
}

function renderInteriorScene(ctx, state, sprites) {
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const tpl = getInteriorTemplate(state.currentInterior.buildingId);
  const bId = state.currentInterior.buildingId;
  const ox = Math.round((VIEW_WIDTH - INTERIOR_WIDTH) / 2);
  const oy = Math.round((VIEW_HEIGHT - INTERIOR_HEIGHT) / 2 - 42);

  ctx.save();
  ctx.translate(ox, oy);

  // Outer walls & plank/tiled floor
  drawPixelBox(ctx, 0, 0, INTERIOR_WIDTH, INTERIOR_HEIGHT, tpl.floorColor, tpl.wallColor, 14);
  ctx.fillStyle = tpl.floorAccent;
  for (let gx = 16; gx < INTERIOR_WIDTH - 16; gx += 48) {
    for (let gy = 68; gy < INTERIOR_HEIGHT - 16; gy += 24) {
      if (((Math.floor(gx / 48) + Math.floor(gy / 24)) & 1) === 0) {
        ctx.fillRect(gx, gy, 46, 22);
      }
    }
  }

  // Top wall & baseboard trim
  ctx.fillStyle = tpl.wallColor;
  ctx.fillRect(14, 14, INTERIOR_WIDTH - 28, 62);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(14, 72, INTERIOR_WIDTH - 28, 6);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tpl.titleVi, INTERIOR_WIDTH / 2, 38);

  // Bright Windows on the top wall
  drawInteriorWindow(ctx, 74, 24);
  drawInteriorWindow(ctx, INTERIOR_WIDTH - 128, 24);

  // Center Decorative Rug
  const rugColors = bId === 'house_4'
    ? ['#0f766e', '#99f6e4']
    : bId === 'lab_hq'
      ? ['#312e81', '#818cf8']
      : bId === 'academy_hq'
        ? ['#78350f', '#fbbf24']
        : ['#991b1b', '#fca5a5'];
  drawInteriorRug(ctx, 210, 198, 340, 176, rugColors[0], rugColors[1]);

  // Room-specific cozy furniture (beds, cabinets, bookshelves, flower vases)
  if (bId === 'house_4') {
    // Trạm Y tế: 2 Hospital Beds + Medical Cabinet + Flower Vase
    drawInteriorBed(ctx, 42, 118, '#ef4444');
    drawInteriorBed(ctx, 42, 246, '#ef4444');
    drawInteriorCabinet(ctx, INTERIOR_WIDTH - 114, 112, '#cbd5e1');
    drawInteriorFlowerVase(ctx, INTERIOR_WIDTH - 78, 290, '#f43f5e');
  } else if (bId === 'lab_hq' || bId === 'academy_hq') {
    // Phòng Lab / Thư viện: Bookshelves/Cabinets & Flower Vases
    drawInteriorCabinet(ctx, 42, 108, bId === 'academy_hq' ? '#78350f' : '#334155');
    drawInteriorCabinet(ctx, INTERIOR_WIDTH - 110, 108, bId === 'academy_hq' ? '#78350f' : '#334155');
    drawInteriorFlowerVase(ctx, 76, 376, '#38bdf8');
    drawInteriorFlowerVase(ctx, INTERIOR_WIDTH - 76, 376, '#fde047');
  } else {
    // Nhà & Kho riêng, Nhà dân, Nhà gỗ: Cozy Bed, Wardrobe Cabinet, Table & Flower Vase
    drawInteriorBed(ctx, 42, 116, bId === 'house_3' ? '#2563eb' : '#dc2626');
    drawInteriorCabinet(ctx, INTERIOR_WIDTH - 114, 116, '#92400e');
    drawInteriorFlowerVase(ctx, 82, 340, '#f43f5e');
    drawInteriorFlowerVase(ctx, INTERIOR_WIDTH - 82, 340, '#facc15');
  }

  // Interactive Station
  const st = tpl.station;
  drawPixelBox(ctx, st.x - st.w / 2, st.y - st.h / 2, st.w, st.h, st.color, '#0f172a', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(st.labelVi, st.x, st.y);

  // Lab reagent pickups inside room
  for (const p of state.currentInterior.pickups) {
    if (!p.active) continue;
    const chem = CHEMICALS[p.chemId];
    drawChemicalIcon(ctx, chem, p.x, p.y - 6, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(chem.formula, p.x, p.y + 26);
  }

  // Exit Door Mat
  const ed = INTERIOR_EXIT_DOOR;
  drawPixelBox(ctx, ed.x - ed.w / 2, ed.y - ed.h / 2, ed.w, ed.h, '#10b981', '#ecfdf5', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('LỐI RA', ed.x, ed.y);

  // Player inside room
  const px = Math.round(state.currentInterior.playerX);
  const py = Math.round(state.currentInterior.playerY);
  const stepBounce = Math.abs(Math.sin(state.player.walkPhase)) * 4;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(px - 22, py + 18, 44, 12);
  const spriteKey = state.gender === 'female' ? 'player_female_sprite' : 'player_sprite';
  const drew = drawSprite(ctx, sprites, spriteKey, px - 36, py - 42 - stepBounce, 72, 72);
  if (!drew) {
    drawPixelBox(ctx, px - 22, py - 24 - stepBounce, 44, 46, '#14b8a6', '#0f172a', 4);
  }
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.characterName || state.nickname, px, py - 50 - stepBounce);

  ctx.restore();
}

function renderWaterBodies(ctx, state) {
  const waveOffset = Math.sin(state.time * 2.5) * 4;
  for (const w of WATER_BODIES) {
    ctx.fillStyle = '#d6c79c';
    ctx.fillRect(w.x - 16, w.y - 16, w.w + 32, w.h + 32);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(w.x, w.y, w.w, w.h);

    ctx.fillStyle = '#38bdf8';
    for (let wx = w.x + 24; wx < w.x + w.w - 40; wx += 80) {
      for (let wy = w.y + 28; wy < w.y + w.h - 28; wy += 64) {
        ctx.fillRect(Math.round(wx + waveOffset), wy, 36, 8);
      }
    }
  }
}

function renderObstacles(ctx, state, sprites) {
  renderObstacleList(ctx, state.obstacles, sprites);
}

function renderObstacleList(ctx, obstacles, sprites) {
  for (const obs of obstacles) {
    if (obs.type === 'water') continue;

    if (obs.type === 'house' || obs.type === 'lab') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(obs.x + 10, obs.y + 16, obs.w, obs.h);

      const drew = drawSprite(ctx, sprites, 'house_sprite', obs.x - 10, obs.y - 18, obs.w + 20, obs.h + 24);
      if (!drew) {
        drawPixelBox(ctx, obs.x, obs.y + 44, obs.w, obs.h - 44, '#f1f5f9', '#0f172a', 4);
        drawPixelBox(ctx, obs.x - 8, obs.y, obs.w + 16, 62, obs.roofColor || '#dc2626', '#0f172a', 4);
      }

      if (obs.label) {
        drawPixelBox(ctx, obs.x + obs.w / 2 - 58, obs.y - 14, 116, 28, 'rgba(15,23,42,0.88)', '#38bdf8', 2);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y);
      }
      continue;
    }

    if (obs.type === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(obs.x + 12, obs.y + obs.h - 12, obs.w - 24, 16);
      const drew = drawSprite(ctx, sprites, 'tree_sprite', obs.x - 10, obs.y - 16, obs.w + 20, obs.h + 20);
      if (!drew) {
        const cx = obs.x + obs.w / 2;
        drawPixelBox(ctx, cx - 12, obs.y + obs.h - 36, 24, 34, '#78350f', '#0f172a', 3);
        drawPixelBox(ctx, obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 26, '#15803d', '#052e16', 4);
      }
      continue;
    }

    if (obs.type === 'rock') {
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.fillRect(obs.x + 6, obs.y + obs.h - 10, obs.w - 8, 14);
      drawPixelBox(ctx, obs.x, obs.y, obs.w, obs.h, '#57534e', '#1c1917', 4);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(obs.x + 12, obs.y + 10, obs.w - 32, 18);
      continue;
    }

    if (obs.type === 'factory') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(obs.x + 10, obs.y + 14, obs.w, obs.h);
      drawPixelBox(ctx, obs.x, obs.y + 28, obs.w, obs.h - 28, '#475569', '#0f172a', 4);
      drawPixelBox(ctx, obs.x + 28, obs.y - 16, 36, 52, '#334155', '#0f172a', 4);
      drawPixelBox(ctx, obs.x + 84, obs.y - 16, 36, 52, '#334155', '#0f172a', 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(obs.x + 8, obs.y + obs.h - 24, obs.w - 16, 12);
      if (obs.label) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + 92);
      }
      continue;
    }

    if (obs.type === 'tank') {
      drawPixelBox(ctx, obs.x, obs.y, obs.w, obs.h, '#94a3b8', '#0f172a', 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(obs.x + 14, obs.y + 12, obs.w - 28, 20);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(obs.x + 12, obs.y + obs.h / 2 - 8, obs.w - 24, 16);
    }
  }
}

function renderChests(ctx, state) {
  renderChestList(ctx, state.chests, state.openedChests);
}

function renderChestList(ctx, chests, openedChests) {
  for (const c of chests) {
    if (openedChests.includes(c.id)) continue;
    const cx = Math.round(c.x);
    const cy = Math.round(c.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(cx - 24, cy + 16, 48, 12);
    // Wooden & gold pixel treasure chest
    drawPixelBox(ctx, cx - 26, cy - 20, 52, 40, '#92400e', '#fde047', 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 22, cy - 4, 44, 6);
    ctx.fillRect(cx - 6, cy - 8, 12, 14);
  }
}

function renderNodes(ctx, state, uiState, mode) {
  renderNodeList(ctx, state.nodes, state.time, uiState, mode);
}

function renderNodeList(ctx, nodes, time, uiState, mode) {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    const chem = CHEMICALS[node.chemId];
    if (!chem) continue;
    const isSelected = mode === 'edit' && uiState?.selectedEditTarget?.type === 'node' && uiState.selectedEditTarget.index === i;

    if (!node.active && mode !== 'edit') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(node.x, node.y, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    const bob = mode === 'edit' ? 0 : Math.sin(time * 3 + i * 1.4) * 3;
    const nx = Math.round(node.x);
    const ny = Math.round(node.y + bob);

    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(nx - 24, Math.round(node.y + 18), 48, 12);

    if (node.isOre) {
      // Rocky ore vein with embedded mineral crystals
      drawPixelBox(ctx, nx - 28, ny - 20, 56, 42, '#57534e', '#1c1917', 3);
      ctx.fillStyle = chem.color;
      ctx.fillRect(nx - 18, ny - 14, 14, 14);
      ctx.fillRect(nx + 4, ny - 8, 14, 14);
      ctx.fillRect(nx - 6, ny + 4, 12, 10);
      if (node.oreHp < node.maxOreHp) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(nx - 22, ny - 32, 44, 7);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(nx - 20, ny - 30, Math.round(40 * (node.oreHp / (node.maxOreHp || 3))), 3);
      }
    } else {
      drawChemicalIcon(ctx, chem, nx, ny - 4, 48);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chem.formula, nx, ny + 28);

    if (isSelected) {
      drawEditSelection(ctx, nx, ny, 36);
    }
  }
}

function renderMonsters(ctx, state, sprites) {
  renderMonsterList(ctx, state.monsters, state.time, sprites);
}

function renderMonsterList(ctx, monsters, time, sprites) {
  for (const m of monsters) {
    if (!m.alive) continue;
    const mx = Math.round(m.x);
    const my = Math.round(m.y);
    const bounce = m.stunTimer > 0 ? 0 : Math.abs(Math.sin(time * (m.chasing ? 10 : 4))) * 4;

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(mx - 24, my + 18, 48, 12);

    ctx.save();
    if (m.stunTimer > 0) ctx.globalAlpha = 0.55;
    const drew = drawSprite(ctx, sprites, 'monster_sprite', mx - 34, my - 38 - bounce, 68, 68);
    if (!drew) {
      drawPixelBox(ctx, mx - 24, my - 24 - bounce, 48, 46, '#22c55e', '#0f172a', 4);
    }
    ctx.restore();

    if (m.hp < m.maxHp) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(mx - 24, my - 44, 48, 8);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(mx - 22, my - 42, Math.round(44 * (m.hp / m.maxHp)), 4);
    }

    if (m.chasing) {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', mx, my - 52);
    }
  }
}

function renderProjectiles(ctx, state) {
  for (const p of state.monsterProjectiles) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color || '#a3e635';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const b of state.playerProjectiles) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(Math.round(b.x - 10), Math.round(b.y - 10), 20, 20);
    ctx.fillStyle = b.color || '#bef264';
    ctx.fillRect(Math.round(b.x - 7), Math.round(b.y - 7), 14, 14);
  }
}

function renderPlayer(ctx, state, uiState, mode, sprites) {
  const px = Math.round(state.player.x);
  const py = Math.round(state.player.y);
  const stepBounce = mode === 'edit' ? 0 : Math.abs(Math.sin(state.player.walkPhase)) * 4;

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(px - 22, py + 18, 44, 12);

  ctx.save();
  if (state.player.invulnTimer > 0 && Math.floor(state.time * 16) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const spriteKey = state.gender === 'female' ? 'player_female_sprite' : 'player_sprite';
  const drew = drawSprite(ctx, sprites, spriteKey, px - 36, py - 42 - stepBounce, 72, 72);
  if (!drew) {
    drawPixelBox(ctx, px - 22, py - 24 - stepBounce, 44, 46, '#14b8a6', '#0f172a', 4);
    drawPixelBox(ctx, px - 16, py - 34 - stepBounce, 32, 22, '#fef08a', '#0f172a', 4);
  }
  ctx.restore();

  if (mode === 'play') {
    ctx.fillStyle = state.versusMode ? '#5eead4' : '#fde047';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.versusMode ? 'P1' : (state.characterName || state.nickname), px, py - 50 - stepBounce);
  }

  if (state.attackSlashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.attackSlashTimer * 4);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(px, py, 78, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  if (mode === 'edit' && uiState.selectedEditTarget?.type === 'player') {
    drawEditSelection(ctx, px, py - 6, 40);
  }
}

function renderPlayer2(ctx, state, sprites) {
  const p2 = state.p2;
  const px = Math.round(p2.x);
  const py = Math.round(p2.y);
  const stepBounce = Math.abs(Math.sin(p2.walkPhase)) * 4;

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.fillRect(px - 22, py + 18, 44, 12);

  ctx.save();
  if (p2.stunTimer > 0) ctx.globalAlpha = 0.55;
  const p2Key = state.gender === 'female' ? 'player_sprite' : 'player_female_sprite';
  const drew = drawSprite(ctx, sprites, p2Key, px - 36, py - 42 - stepBounce, 72, 72);
  if (!drew) {
    drawPixelBox(ctx, px - 22, py - 24 - stepBounce, 44, 46, '#f97316', '#0f172a', 4);
  }
  ctx.restore();

  if (p2.slashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, p2.slashTimer * 4);
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(px, py, 78, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#fb923c';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P2', px, py - 50 - stepBounce);
}

function renderWorldEffects(ctx, effects) {
  for (const r of effects.rings) {
    if (r.space === 'flask') continue;
    const alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of effects.particles) {
    if (p.space === 'flask') continue;
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    const s = Math.round(p.size);
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    ctx.restore();
  }
}

function renderHud(ctx, state, effects, uiState, mode, sprites) {
  if (state.versusMode) {
    renderVersusHud(ctx, state, uiState);
    return;
  }
  // Top-left: HP Bar + Biome badge
  drawPixelBox(ctx, 18, 16, 260, 44, 'rgba(15, 23, 42, 0.88)', '#334155', 3);
  const hpRatio = Math.max(0, state.player.hp / state.player.maxHp);
  ctx.fillStyle = '#334155';
  ctx.fillRect(62, 26, 202, 24);
  ctx.fillStyle = hpRatio > 0.35 ? '#ef4444' : '#f97316';
  ctx.fillRect(62, 26, Math.round(202 * hpRatio), 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`HP ${state.player.hp}/${state.player.maxHp}`, 163, 38);
  // Heart icon
  ctx.fillStyle = '#ef4444';
  ctx.fillText('♥', 40, 39);

  const biome = getBiomeAt(state.player.x, state.player.y);
  drawPixelBox(ctx, 18, 68, 260, 38, 'rgba(15, 23, 42, 0.85)', '#334155', 3);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(biome.nameVi, 148, 87);

  // Level & Review Progress Pill (tap to open Sổ tay Ôn tập)
  const lvlProg = getLevelProgress(state.unlockedReactions, state.level);
  const lvlMeta = getLevelMeta(state.level);
  const lb = UI_RECTS.levelBtn;
  drawPixelBox(
    ctx,
    lb.x,
    lb.y,
    lb.w,
    lb.h,
    'rgba(15, 23, 42, 0.9)',
    lvlProg.isComplete ? '#10b981' : '#38bdf8',
    3
  );
  ctx.fillStyle = lvlProg.isComplete ? '#6ee7b7' : '#bae6fd';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${lvlMeta.titleVi}: ${lvlProg.done}/${lvlProg.total} 📖`, lb.x + lb.w / 2, lb.y + lb.h / 2);

  // Next Level Unlocked Button & 2-Minute Race Mode Button
  let nextHudY = 164;
  if (lvlProg.isComplete && state.level < 5) {
    const nb = UI_RECTS.nextLevelBtn;
    drawPixelBox(ctx, nb.x, nb.y, nb.w, nb.h, '#10b981', '#ecfdf5', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`LÊN LEVEL ${state.level + 1} →`, nb.x + nb.w / 2, nb.y + nb.h / 2);
    nextHudY = 216;
  }

  const rcb = UI_RECTS.raceBtn;
  const raceY = nextHudY;
  drawPixelBox(ctx, rcb.x, raceY, rcb.w, 42, state.raceActive ? '#ea580c' : '#334155', '#fed7aa', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  if (state.raceActive) {
    const secs = Math.ceil(state.raceTimer);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    ctx.fillText(`⏱️ ĐANG THI: ${mm}:${ss}`, rcb.x + rcb.w / 2, raceY + 21);
  } else {
    const best = state.raceBestTimeSec ? ` (Kỷ lục ${state.raceBestTimeSec}s)` : '';
    ctx.fillText(`⏱️ THI ĐẤU 2P${best}`, rcb.x + rcb.w / 2, raceY + 21);
  }

  // Score & Coins badge
  const scoreY = raceY + 48;
  drawPixelBox(ctx, 18, scoreY, 260, 36, 'rgba(15, 23, 42, 0.88)', '#fde047', 2);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`⭐ ${state.score} điểm  ·  🪙 ${state.coins} Xu`, 148, scoreY + 18);

  // Fullscreen toggle button below mini-map
  const fsb = UI_RECTS.fullscreenBtn;
  drawPixelBox(ctx, fsb.x, fsb.y, fsb.w, fsb.h, '#0f172a', '#94a3b8', 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('⛶ TOÀN MÀN HÌNH', fsb.x + fsb.w / 2, fsb.y + fsb.h / 2);

  // Top-right: TRỢ LÝ AI, XẾP HẠNG & ĐĂNG XUẤT buttons
  const ab = UI_RECTS.aiBtn;
  drawPixelBox(ctx, ab.x, ab.y, ab.w, ab.h, '#7c3aed', '#ede9fe', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('🤖 TRỢ LÝ AI', ab.x + ab.w / 2, ab.y + ab.h / 2);

  const rb = UI_RECTS.rankBtn;
  drawPixelBox(ctx, rb.x, rb.y, rb.w, rb.h, '#d97706', '#fef08a', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('🏆 XẾP HẠNG', rb.x + rb.w / 2, rb.y + rb.h / 2);

  const lo = UI_RECTS.logoutBtn;
  drawPixelBox(ctx, lo.x, lo.y, lo.w, lo.h, '#dc2626', '#fee2e2', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ĐĂNG XUẤT', lo.x + lo.w / 2, lo.y + lo.h / 2);

  if (mode === 'play' && state.currentInterior) {
    const eb = UI_RECTS.exitBtn;
    drawPixelBox(ctx, eb.x, eb.y, eb.w, eb.h, '#10b981', '#ecfdf5', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('🚪 RA NGOÀI', eb.x + eb.w / 2, eb.y + eb.h / 2);

    if (state.nearInteriorStation) {
      const tpl = getInteriorTemplate(state.currentInterior.buildingId);
      const ib = UI_RECTS.interactBtn;
      drawPixelBox(ctx, ib.x, ib.y, ib.w, ib.h, tpl.station.color, '#fef08a', 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(tpl.station.actionLabelVi, ib.x + ib.w / 2, ib.y + ib.h / 2);
    }
  } else if (mode === 'play' && state.nearDoorBuilding) {
    const eb = UI_RECTS.enterBtn;
    drawPixelBox(ctx, eb.x, eb.y, eb.w, eb.h, '#0284c7', '#e0f2fe', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`🚪 VÀO ${state.nearDoorBuilding.label.toUpperCase()}`, eb.x + eb.w / 2, eb.y + eb.h / 2);
  } else if (mode === 'play' && state.nearChest) {
    const chb = UI_RECTS.chestBtn;
    drawPixelBox(ctx, chb.x, chb.y, chb.w, chb.h, '#ca8a04', '#fef08a', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('🔐 MỞ KHO BÁU (PASSWORD)', chb.x + chb.w / 2, chb.y + chb.h / 2);
  } else if (mode === 'play' && state.nearOreNode) {
    const mb = UI_RECTS.mineBtn;
    const chem = CHEMICALS[state.nearOreNode.chemId];
    drawPixelBox(ctx, mb.x, mb.y, mb.w, mb.h, '#b45309', '#fde047', 3);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`⛏️ ĐÀO ${chem.formula} (${state.nearOreNode.oreHp}/${state.nearOreNode.maxOreHp})`, mb.x + mb.w / 2, mb.y + mb.h / 2);
  }

  // Combat & Bandage buttons
  if (mode === 'play' && state.hasWeapon && !state.currentInterior) {
    const atk = UI_RECTS.attackBtn;
    drawPixelBox(ctx, atk.x, atk.y, atk.w, atk.h, '#dc2626', '#fee2e2', 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('⚔️ ĐÁNH', atk.x + atk.w / 2, atk.y + atk.h / 2);
  }
  if (mode === 'play' && state.bandages > 0) {
    const hb = UI_RECTS.healBtn;
    drawPixelBox(ctx, hb.x, hb.y, hb.w, hb.h, '#16a34a', '#dcfce7', 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`🩹 ×${state.bandages}`, hb.x + hb.w / 2, hb.y + hb.h / 2);
  }
  if (mode === 'play' && state.chemBombs > 0 && !state.currentInterior) {
    const bb = UI_RECTS.bombBtn;
    drawPixelBox(ctx, bb.x, bb.y, bb.w, bb.h, '#ea580c', '#fef08a', 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`💣 NÉM ×${state.chemBombs}`, bb.x + bb.w / 2, bb.y + bb.h / 2);
  }

  // Top-right: Mini-map
  const mmW = 160;
  const mmH = 116;
  const mmX = VIEW_WIDTH - mmW - 18;
  const mmY = 16;
  drawPixelBox(ctx, mmX, mmY, mmW, mmH, '#0f172a', '#475569', 3);
  const sx = (mmW - 8) / MAP_WIDTH;
  const sy = (mmH - 8) / MAP_HEIGHT;

  for (const b of BIOMES) {
    ctx.fillStyle = b.groundColor;
    ctx.fillRect(mmX + 4 + b.x * sx, mmY + 4 + b.y * sy, b.w * sx, b.h * sy);
  }
  for (const w of WATER_BODIES) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(mmX + 4 + w.x * sx, mmY + 4 + w.y * sy, w.w * sx, w.h * sy);
  }
  for (const n of state.nodes) {
    if (!n.active) continue;
    ctx.fillStyle = CHEMICALS[n.chemId].color;
    ctx.fillRect(mmX + 4 + n.x * sx - 2, mmY + 4 + n.y * sy - 2, 4, 4);
  }
  for (const m of state.monsters) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(mmX + 4 + m.x * sx - 2, mmY + 4 + m.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = '#fde047';
  ctx.fillRect(mmX + 4 + state.player.x * sx - 3, mmY + 4 + state.player.y * sy - 3, 6, 6);

  // Floating Reaction Banner (top-center, clear of AI & Logout buttons)
  if (state.banner) {
    const alpha = Math.min(1, state.banner.timer / 0.45);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bx = 294;
    const by = 16;
    const bw = 606;
    const bh = 86;
    drawPixelBox(
      ctx,
      bx,
      by,
      bw,
      bh,
      state.banner.isSuccess ? 'rgba(15,23,42,0.92)' : 'rgba(30,41,59,0.92)',
      state.banner.color,
      4
    );

    ctx.fillStyle = state.banner.isSuccess ? '#fde047' : '#cbd5e1';
    ctx.font = 'bold 23px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.equation, bx + bw / 2, by + 30);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(state.banner.phenomenonVi, bx + bw / 2, by + 62);
    ctx.restore();
  }

  // Virtual Joystick (left thumb)
  if (mode === 'play' && uiState.joystick.active) {
    const j = uiState.joystick;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(j.originX, j.originY, 56, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(j.currentX, j.currentY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tutorial Guide Banner (when !state.tutorialDone)
  if (!state.tutorialDone && mode === 'play') {
    const steps = [
      'HƯỚNG DẪN (1/4): Di chuyển để nhặt 1 chất hóa học bất kỳ!',
      'HƯỚNG DẪN (2/4): Mở KHO ĐỒ & chạm vào chất để xem tính chất!',
      'HƯỚNG DẪN (3/4): Đi vào cửa PHÒNG LAB để làm thí nghiệm!',
      'HƯỚNG DẪN (4/4): Chọn 2 chất + ĐIỀU KIỆN rồi bấm PHẢN ỨNG!',
    ];
    const msg = steps[Math.min(3, state.tutorialStep)];
    drawPixelBox(ctx, 294, 108, 606, 44, 'rgba(15, 23, 42, 0.92)', '#fde047', 3);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(msg, 524, 130);

    const sk = UI_RECTS.skipTutorialBtn;
    drawPixelBox(ctx, sk.x, sk.y, sk.w, sk.h, '#334155', '#94a3b8', 2);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('Bỏ qua', sk.x + sk.w / 2, sk.y + sk.h / 2);
  }

  // Bottom-right Compact Lab Dock
  drawPixelBox(ctx, 256, 582, 850, 130, 'rgba(15, 23, 42, 0.88)', '#334155', 4);
  drawMixingSlot(ctx, UI_RECTS.slot0, state.slots[0]);
  drawMixingSlot(ctx, UI_RECTS.slot1, state.slots[1]);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', 375, UI_RECTS.slot0.y + UI_RECTS.slot0.h / 2);

  // Condition Selector Button
  const condMeta = getConditionMeta(state.reactionCondition);
  const cb = UI_RECTS.condBtn;
  drawPixelBox(ctx, cb.x, cb.y, cb.w, cb.h, '#0f172a', condMeta.color, 3);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ĐIỀU KIỆN', cb.x + cb.w / 2, cb.y + 26);
  ctx.fillStyle = condMeta.color;
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(condMeta.labelVi, cb.x + cb.w / 2, cb.y + 62);

  drawReactionFlask(ctx, UI_RECTS.flask, state, sprites);

  const ready = Boolean(state.slots[0] && state.slots[1]) && mode === 'play';
  const rBtn = UI_RECTS.reactBtn;
  drawPixelBox(
    ctx,
    rBtn.x,
    rBtn.y,
    rBtn.w,
    rBtn.h,
    ready ? '#10b981' : '#334155',
    ready ? '#ecfdf5' : '#0f172a',
    4
  );
  ctx.fillStyle = ready ? '#ffffff' : '#64748b';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PHẢN ỨNG', rBtn.x + rBtn.w / 2, rBtn.y + rBtn.h / 2);

  const bBtn = UI_RECTS.bagBtn;
  drawPixelBox(ctx, bBtn.x, bBtn.y, bBtn.w, bBtn.h, '#0284c7', '#e0f2fe', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('KHO ĐỒ', bBtn.x + bBtn.w / 2, bBtn.y + bBtn.h / 2);

  // Flask-space particles
  for (const p of effects.particles) {
    if (p.space !== 'flask') continue;
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    const s = Math.round(p.size);
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    ctx.restore();
  }
}

function drawReactionFlask(ctx, rect, state, sprites) {
  drawPixelBox(ctx, rect.x, rect.y, rect.w, rect.h, '#0f172a', '#475569', 3);

  let liquidColor = null;
  if (state.flask && state.flask.timer > 0 && state.flask.liquidColor) {
    liquidColor = state.flask.liquidColor;
  } else if (state.slots[0] && state.slots[1]) {
    liquidColor = CHEMICALS[state.slots[1]].color;
  } else if (state.slots[0]) {
    liquidColor = CHEMICALS[state.slots[0]].color;
  }

  if (liquidColor) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = liquidColor;
    ctx.fillRect(rect.x + 24, rect.y + 58, rect.w - 48, 36);
    ctx.restore();
  }

  const drew = drawSprite(ctx, sprites, 'flask_sprite', rect.x + 12, rect.y + 8, rect.w - 24, rect.h - 16);
  if (!drew) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(rect.x + rect.w / 2 - 12, rect.y + 14, 24, 24);
  }
}

function drawMixingSlot(ctx, rect, chemId) {
  if (!chemId) {
    drawPixelBox(ctx, rect.x, rect.y, rect.w, rect.h, '#0f172a', '#475569', 4);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', rect.x + rect.w / 2, rect.y + rect.h / 2);
    return;
  }
  const chem = CHEMICALS[chemId];
  drawPixelBox(ctx, rect.x, rect.y, rect.w, rect.h, '#1e293b', chem.color, 4);
  drawChemicalIcon(ctx, chem, rect.x + rect.w / 2, rect.y + 38, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chem.formula, rect.x + rect.w / 2, rect.y + 82);
}

function renderInventoryModal(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const m = UI_RECTS.bagModal;
  drawPixelBox(ctx, m.x, m.y, m.w, m.h, '#1e293b', '#38bdf8', 5);

  const isRaw = state.inventoryTab === 'raw';
  drawPixelBox(
    ctx,
    UI_RECTS.tabRaw.x,
    UI_RECTS.tabRaw.y,
    UI_RECTS.tabRaw.w,
    UI_RECTS.tabRaw.h,
    isRaw ? '#0284c7' : '#334155',
    isRaw ? '#e0f2fe' : '#0f172a',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Chất đã nhặt', UI_RECTS.tabRaw.x + UI_RECTS.tabRaw.w / 2, UI_RECTS.tabRaw.y + UI_RECTS.tabRaw.h / 2);

  drawPixelBox(
    ctx,
    UI_RECTS.tabProduct.x,
    UI_RECTS.tabProduct.y,
    UI_RECTS.tabProduct.w,
    UI_RECTS.tabProduct.h,
    !isRaw ? '#10b981' : '#334155',
    !isRaw ? '#ecfdf5' : '#0f172a',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Sản phẩm phản ứng', UI_RECTS.tabProduct.x + UI_RECTS.tabProduct.w / 2, UI_RECTS.tabProduct.y + UI_RECTS.tabProduct.h / 2);

  drawPixelBox(
    ctx,
    UI_RECTS.closeBagBtn.x,
    UI_RECTS.closeBagBtn.y,
    UI_RECTS.closeBagBtn.w,
    UI_RECTS.closeBagBtn.h,
    '#ef4444',
    '#fee2e2',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ĐÓNG', UI_RECTS.closeBagBtn.x + UI_RECTS.closeBagBtn.w / 2, UI_RECTS.closeBagBtn.y + UI_RECTS.closeBagBtn.h / 2);

  const items = getInventoryGridRects(state.inventoryTab);
  for (const item of items) {
    const chem = CHEMICALS[item.chemId];
    const total = state.inventory[item.chemId] || 0;
    const available = total - countInSlots(state, item.chemId);
    const hasSome = available > 0;
    const isSelected = state.selectedChemInfo === item.chemId;

    drawPixelBox(
      ctx,
      item.x,
      item.y,
      item.w,
      item.h,
      isSelected ? '#1e3a8a' : hasSome ? '#334155' : '#0f172a',
      isSelected ? '#fde047' : hasSome ? chem.color : '#334155',
      3
    );

    ctx.save();
    ctx.globalAlpha = hasSome || isSelected ? 1 : 0.42;
    drawChemicalIcon(ctx, chem, item.x + item.w / 2, item.y + 30, 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(chem.formula, item.x + item.w / 2, item.y + 62);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px sans-serif';
    ctx.fillText(chem.nameVi.slice(0, 15), item.x + item.w / 2, item.y + 80);
    ctx.restore();

    ctx.fillStyle = hasSome ? '#fde047' : '#64748b';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`×${available}`, item.x + item.w / 2, item.y + 98);
  }

  // Chemical Properties Inspector Panel (bottom of Kho đồ)
  drawPixelBox(ctx, 120, 518, 1040, 138, '#0f172a', '#475569', 3);
  const infoChem = state.selectedChemInfo ? CHEMICALS[state.selectedChemInfo] : null;
  if (infoChem) {
    drawChemicalIcon(ctx, infoChem, 174, 586, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(`${infoChem.formula} — ${infoChem.nameVi} (Lớp ${infoChem.grade})`, 228, 544);

    ctx.fillStyle = '#bae6fd';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Tính chất vật lí: ${infoChem.physicalPropsVi}`, 228, 578);

    ctx.fillStyle = '#bbf7d0';
    ctx.fillText(`Tính chất cơ bản: ${infoChem.chemicalPropsVi}`, 228, 610);

    const avail = (state.inventory[infoChem.id] || 0) - countInSlots(state, infoChem.id);
    if (canCraftBombFrom(infoChem.id)) {
      const cbb = UI_RECTS.craftBombBtn;
      drawPixelBox(ctx, cbb.x, cbb.y, cbb.w, cbb.h, avail > 0 ? '#ea580c' : '#334155', avail > 0 ? '#fef08a' : '#475569', 3);
      ctx.textAlign = 'center';
      ctx.fillStyle = avail > 0 ? '#ffffff' : '#64748b';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('💣 CHẾ BOM (+3)', cbb.x + cbb.w / 2, cbb.y + cbb.h / 2);
    }

    const ub = UI_RECTS.useChemBtn;
    drawPixelBox(ctx, ub.x, ub.y, ub.w, ub.h, avail > 0 ? '#10b981' : '#334155', avail > 0 ? '#ecfdf5' : '#475569', 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = avail > 0 ? '#ffffff' : '#64748b';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(avail > 0 ? 'ĐƯA VÀO BÌNH' : 'HẾT TRONG TÚI', ub.x + ub.w / 2, ub.y + ub.h / 2);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Chạm vào bất kỳ chất nào ở trên để xem Tính chất Vật lý & Tính chất Cơ bản!', 640, 586);
  }
}

function renderHomeModal(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const m = UI_RECTS.homeModal;
  drawPixelBox(ctx, m.x, m.y, m.w, m.h, '#1e293b', '#f59e0b', 5);

  const isDeposit = state.homeTab === 'deposit';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawPixelBox(
    ctx,
    UI_RECTS.homeTabDeposit.x,
    UI_RECTS.homeTabDeposit.y,
    UI_RECTS.homeTabDeposit.w,
    UI_RECTS.homeTabDeposit.h,
    isDeposit ? '#d97706' : '#334155',
    isDeposit ? '#fef08a' : '#0f172a',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Cất từ Túi vào Nhà', UI_RECTS.homeTabDeposit.x + UI_RECTS.homeTabDeposit.w / 2, UI_RECTS.homeTabDeposit.y + UI_RECTS.homeTabDeposit.h / 2);

  drawPixelBox(
    ctx,
    UI_RECTS.homeTabWithdraw.x,
    UI_RECTS.homeTabWithdraw.y,
    UI_RECTS.homeTabWithdraw.w,
    UI_RECTS.homeTabWithdraw.h,
    !isDeposit ? '#10b981' : '#334155',
    !isDeposit ? '#ecfdf5' : '#0f172a',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Tủ Sưu tầm & Lấy ra', UI_RECTS.homeTabWithdraw.x + UI_RECTS.homeTabWithdraw.w / 2, UI_RECTS.homeTabWithdraw.y + UI_RECTS.homeTabWithdraw.h / 2);

  const stats = getCollectionStats(state);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(`Bộ sưu tập: ${stats.collected}/${stats.total} chất`, 890, 108);

  drawPixelBox(
    ctx,
    UI_RECTS.closeHomeBtn.x,
    UI_RECTS.closeHomeBtn.y,
    UI_RECTS.closeHomeBtn.w,
    UI_RECTS.closeHomeBtn.h,
    '#ef4444',
    '#fee2e2',
    4
  );
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ĐÓNG', UI_RECTS.closeHomeBtn.x + UI_RECTS.closeHomeBtn.w / 2, UI_RECTS.closeHomeBtn.y + UI_RECTS.closeHomeBtn.h / 2);

  const items = getHomeGridRects();
  for (const item of items) {
    const chem = CHEMICALS[item.chemId];
    const inBag = (state.inventory[item.chemId] || 0) - countInSlots(state, item.chemId);
    const inHome = state.homeStorage[item.chemId] || 0;
    const activeCount = isDeposit ? inBag : inHome;
    const hasSome = activeCount > 0;

    drawPixelBox(
      ctx,
      item.x,
      item.y,
      item.w,
      item.h,
      hasSome ? '#334155' : '#0f172a',
      hasSome ? chem.color : '#334155',
      3
    );

    ctx.save();
    ctx.globalAlpha = hasSome ? 1 : 0.35;
    drawPixelBox(ctx, item.x + 18, item.y + 12, item.w - 36, 46, chem.color, '#0f172a', 2);
    ctx.fillStyle = chem.textColor;
    ctx.font = 'bold 17px monospace';
    ctx.fillText(chem.formula, item.x + item.w / 2, item.y + 35);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(chem.nameVi, item.x + item.w / 2, item.y + 74);
    ctx.restore();

    ctx.fillStyle = isDeposit ? '#38bdf8' : '#fde047';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(isDeposit ? `Túi: ${inBag}` : `Nhà: ${inHome}`, item.x + item.w / 2, item.y + 102);

    ctx.fillStyle = hasSome ? '#6ee7b7' : '#64748b';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(isDeposit ? 'Chạm để Cất' : 'Chạm để Lấy', item.x + item.w / 2, item.y + 128);
  }
}

function renderNotebookModal(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const m = UI_RECTS.notebookModal;
  drawPixelBox(ctx, m.x, m.y, m.w, m.h, '#1e293b', '#fde047', 5);

  const tabs = [
    { rect: UI_RECTS.nbTab1, lvl: 1, label: 'Lv1 · Ester' },
    { rect: UI_RECTS.nbTab2, lvl: 2, label: 'Lv2 · Carb' },
    { rect: UI_RECTS.nbTab3, lvl: 3, label: 'Lv3 · Nitơ' },
    { rect: UI_RECTS.nbTab4, lvl: 4, label: 'Lv4 · Pin/PE' },
    { rect: UI_RECTS.nbTab5, lvl: 5, label: 'Lv5 · KL 12' },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const t of tabs) {
    const unlocked = canAdvanceToLevel(state.unlockedReactions, t.lvl);
    const active = state.notebookTab === t.lvl;
    drawPixelBox(
      ctx,
      t.rect.x,
      t.rect.y,
      t.rect.w,
      t.rect.h,
      active ? '#0284c7' : unlocked ? '#334155' : '#0f172a',
      active ? '#e0f2fe' : '#475569',
      3
    );
    ctx.fillStyle = unlocked ? '#ffffff' : '#64748b';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(unlocked ? t.label : `🔒 ${t.label}`, t.rect.x + t.rect.w / 2, t.rect.y + t.rect.h / 2);
  }

  const cb = UI_RECTS.closeNbBtn;
  drawPixelBox(ctx, cb.x, cb.y, cb.w, cb.h, '#ef4444', '#fee2e2', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('ĐÓNG', cb.x + cb.w / 2, cb.y + cb.h / 2);

  const prog = getLevelProgress(state.unlockedReactions, state.notebookTab);
  const meta = getLevelMeta(state.notebookTab);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(`${meta.titleVi}: ${meta.subtitleVi} (${prog.done}/${prog.total})`, 640, 152);

  // Detailed Chapter Study Notes Box
  drawPixelBox(ctx, 140, 174, 1000, 118, '#0f172a', '#38bdf8', 3);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bae6fd';
  ctx.font = '14px sans-serif';
  const noteLines = (meta.studyNotesVi || '').split('\n');
  noteLines.forEach((line, idx) => {
    ctx.fillText(line, 160, 200 + idx * 28);
  });

  const unlockedSet = new Set(state.unlockedReactions);
  let rowY = 308;
  for (const rxn of prog.reactions) {
    const isDone = unlockedSet.has(rxn.id);
    drawPixelBox(
      ctx,
      140,
      rowY,
      1000,
      78,
      isDone ? '#0f172a' : '#1e293b',
      isDone ? '#10b981' : '#475569',
      3
    );

    ctx.textAlign = 'left';
    if (isDone) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`✓ ${rxn.equation}`, 162, rowY + 26);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '14px sans-serif';
      ctx.fillText(rxn.phenomenonVi, 162, rowY + 54);
    } else {
      const cA = CHEMICALS[rxn.reactants[0]];
      const cB = CHEMICALS[rxn.reactants[1]];
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(`? ${cA.formula} + ${cB.formula} → ???`, 162, rowY + 26);
      ctx.fillStyle = '#64748b';
      ctx.font = '14px sans-serif';
      ctx.fillText(`Gợi ý tìm: ${cA.environmentVi} & ${cB.environmentVi}`, 162, rowY + 54);
    }
    rowY += 86;
  }

  ctx.textAlign = 'center';
  const sb = UI_RECTS.switchLevelBtn;
  const canSwitch = canAdvanceToLevel(state.unlockedReactions, state.notebookTab);
  const isCurrent = state.level === state.notebookTab;
  drawPixelBox(
    ctx,
    sb.x,
    sb.y,
    sb.w,
    sb.h,
    isCurrent ? '#334155' : canSwitch ? '#10b981' : '#0f172a',
    canSwitch ? '#ecfdf5' : '#475569',
    4
  );
  ctx.fillStyle = canSwitch ? '#ffffff' : '#64748b';
  ctx.font = 'bold 18px sans-serif';
  const btnText = isCurrent
    ? `ĐANG CHƠI LEVEL ${state.notebookTab}`
    : canSwitch
      ? `CHUYỂN SANG LEVEL ${state.notebookTab}`
      : `HOÀN THÀNH LEVEL ${state.notebookTab - 1} ĐỂ MỞ KHÓA`;
  ctx.fillText(btnText, sb.x + sb.w / 2, sb.y + sb.h / 2);
}

function renderLabBenchModal(ctx, state, effects, sprites) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  const m = UI_RECTS.labBenchModal;
  drawPixelBox(ctx, m.x, m.y, m.w, m.h, '#0f172a', '#a855f7', 5);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('🔬 BÀN THÍ NGHIỆM CHUYÊN DỤNG (TỰ THIẾT LẬP DỤNG CỤ)', 580, 96);

  const cb = UI_RECTS.closeLabBtn;
  drawPixelBox(ctx, cb.x, cb.y, cb.w, cb.h, '#ef4444', '#fee2e2', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('ĐÓNG', cb.x + cb.w / 2, cb.y + cb.h / 2);

  // Left: Test Tube Rack showing the 2 selected reactants
  drawPixelBox(ctx, 140, 148, 280, 290, '#1e293b', '#38bdf8', 3);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('GIÁ ỐNG NGHIỆM (CHẤT)', 280, 174);
  for (let i = 0; i < 2; i++) {
    const sx = 175 + i * 120;
    const chemId = state.slots[i];
    drawPixelBox(ctx, sx, 206, 92, 190, '#0f172a', '#475569', 3);
    if (chemId && CHEMICALS[chemId]) {
      const chem = CHEMICALS[chemId];
      drawChemicalIcon(ctx, chem, sx + 46, 290, 74);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(chem.formula, sx + 46, 372);
    } else {
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('?', sx + 46, 295);
    }
  }

  // Center: Tripod Stand + Erlenmeyer Flask + Alcohol Lamp
  drawPixelBox(ctx, 450, 148, 380, 290, '#1e293b', '#a855f7', 3);
  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('BÌNH PHẢN ỨNG & ĐÈN CỒN', 640, 174);

  // Tripod iron ring & legs
  ctx.fillStyle = '#64748b';
  ctx.fillRect(570, 326, 140, 8);
  ctx.fillRect(576, 334, 8, 86);
  ctx.fillRect(696, 334, 8, 86);

  // Flask on tripod
  drawSprite(ctx, sprites, 'flask_sprite', 586, 212, 108, 114);
  if (state.flask?.timer > 0 && state.flask.liquidColor) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = state.flask.liquidColor;
    ctx.fillRect(606, 272, 68, 42);
    ctx.restore();
  }

  // Alcohol Lamp below tripod
  drawPixelBox(ctx, 610, 382, 60, 38, '#cbd5e1', '#0f172a', 3);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(616, 396, 48, 18);
  if (state.lampOn) {
    const flicker = Math.sin(state.time * 22) * 3;
    ctx.fillStyle = '#f97316';
    ctx.fillRect(630, 352 + flicker, 20, 30);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(635, 360 + flicker, 10, 18);
  }

  // Right: Status Readout
  drawPixelBox(ctx, 860, 148, 290, 290, '#1e293b', '#475569', 3);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TRẠNG THÁI THIẾT LẬP', 1005, 174);
  ctx.textAlign = 'left';
  ctx.fillStyle = state.lampOn ? '#fb923c' : '#94a3b8';
  ctx.font = '15px sans-serif';
  ctx.fillText(`• Đèn cồn: ${state.lampOn ? 'ĐANG ĐUN (t°)' : 'Tắt'}`, 880, 224);
  ctx.fillStyle = state.catalyst !== 'none' ? '#c084fc' : '#94a3b8';
  ctx.fillText(`• Xúc tác: ${state.catalyst === 'h2so4' ? 'H₂SO₄ đặc' : state.catalyst === 'nh3' ? 'Dung dịch NH₃' : 'Không'}`, 880, 260);
  ctx.fillStyle = state.stirred ? '#6ee7b7' : '#94a3b8';
  ctx.fillText(`• Khuấy đũa: ${state.stirred ? 'Đã khuấy đều' : 'Chưa khuấy'}`, 880, 296);

  ctx.textAlign = 'center';

  // Apparatus Control Buttons
  const lb = UI_RECTS.labLampBtn;
  drawPixelBox(ctx, lb.x, lb.y, lb.w, lb.h, state.lampOn ? '#ea580c' : '#334155', '#fed7aa', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(state.lampOn ? '🔥 TẮT ĐÈN CỒN' : '🔥 BẬT ĐÈN CỒN', lb.x + lb.w / 2, lb.y + lb.h / 2);

  const h2b = UI_RECTS.labCatH2SO4Btn;
  drawPixelBox(ctx, h2b.x, h2b.y, h2b.w, h2b.h, state.catalyst === 'h2so4' ? '#ca8a04' : '#334155', '#fef08a', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('💧 NHỎ H₂SO₄ ĐẶC', h2b.x + h2b.w / 2, h2b.y + h2b.h / 2);

  const nhb = UI_RECTS.labCatNH3Btn;
  drawPixelBox(ctx, nhb.x, nhb.y, nhb.w, nhb.h, state.catalyst === 'nh3' ? '#7c3aed' : '#334155', '#e9d5ff', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('💧 NHỎ DD NH₃', nhb.x + nhb.w / 2, nhb.y + nhb.h / 2);

  const stb = UI_RECTS.labStirBtn;
  drawPixelBox(ctx, stb.x, stb.y, stb.w, stb.h, state.stirred ? '#0284c7' : '#334155', '#bae6fd', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('🥄 KHUẤY ĐŨA', stb.x + stb.w / 2, stb.y + stb.h / 2);

  const rb = UI_RECTS.labRunBtn;
  const canRun = Boolean(state.slots[0] && state.slots[1]);
  drawPixelBox(ctx, rb.x, rb.y, rb.w, rb.h, canRun ? '#10b981' : '#334155', canRun ? '#ecfdf5' : '#475569', 4);
  ctx.fillStyle = canRun ? '#ffffff' : '#64748b';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('⚗️ BẮT ĐẦU THÍ NGHIỆM', rb.x + rb.w / 2, rb.y + rb.h / 2);
}

function renderVersusHud(ctx, state, uiState) {
  // Top Scoreboard: P1 vs Timer vs P2 (clear of THOÁT 2P at x=922)
  drawPixelBox(ctx, 160, 14, 740, 64, 'rgba(15, 23, 42, 0.92)', '#fde047', 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#5eead4';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`P1: ${state.score} điểm`, 310, 46);

  const secs = Math.ceil(state.versusTimer);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`⏱️ ${mm}:${ss}`, 530, 46);

  ctx.fillStyle = '#fb923c';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`P2: ${state.p2.score} điểm`, 750, 46);

  // Logout / Exit to Home button (top-right)
  const lo = UI_RECTS.logoutBtn;
  drawPixelBox(ctx, lo.x, 16, lo.w, lo.h, '#dc2626', '#fee2e2', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('THOÁT 2P', lo.x + lo.w / 2, 16 + lo.h / 2);

  if (state.banner) {
    drawPixelBox(ctx, 190, 88, 680, 74, 'rgba(15,23,42,0.9)', state.banner.color, 3);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(state.banner.equation, 530, 112);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(state.banner.phenomenonVi, 530, 142);
  }

  // P1 & P2 Bottom Versus Lab Docks
  drawVersusSlot(ctx, UI_RECTS.p1Slot0, state.slots[0]);
  drawVersusSlot(ctx, UI_RECTS.p1Slot1, state.slots[1]);
  const p1Cond = getConditionMeta(state.reactionCondition);
  drawPixelBox(ctx, UI_RECTS.p1CondBtn.x, UI_RECTS.p1CondBtn.y, UI_RECTS.p1CondBtn.w, UI_RECTS.p1CondBtn.h, '#0f172a', p1Cond.color, 3);
  ctx.fillStyle = p1Cond.color;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ĐIỀU KIỆN', UI_RECTS.p1CondBtn.x + 46, UI_RECTS.p1CondBtn.y + 28);
  ctx.fillText(p1Cond.labelVi, UI_RECTS.p1CondBtn.x + 46, UI_RECTS.p1CondBtn.y + 60);

  drawPixelBox(ctx, UI_RECTS.p1BagBtn.x, UI_RECTS.p1BagBtn.y, UI_RECTS.p1BagBtn.w, UI_RECTS.p1BagBtn.h, state.p1VersusBagOpen ? '#0284c7' : '#334155', '#bae6fd', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('P1 TÚI', UI_RECTS.p1BagBtn.x + 40, UI_RECTS.p1BagBtn.y + 48);

  const p1r = UI_RECTS.p1ReactBtn;
  drawPixelBox(ctx, p1r.x, p1r.y, p1r.w, p1r.h, '#0d9488', '#99f6e4', 3);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('P1 PHẢN ỨNG', p1r.x + p1r.w / 2, p1r.y + p1r.h / 2);

  const p1a = UI_RECTS.p1AtkBtn;
  drawPixelBox(ctx, p1a.x, p1a.y, p1a.w, p1a.h, '#0284c7', '#bae6fd', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P1 ĐÁNH', p1a.x + p1a.w / 2, p1a.y + p1a.h / 2);

  const p2a = UI_RECTS.p2AtkBtn;
  drawPixelBox(ctx, p2a.x, p2a.y, p2a.w, p2a.h, '#dc2626', '#fee2e2', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P2 ĐÁNH', p2a.x + p2a.w / 2, p2a.y + p2a.h / 2);

  const p2r = UI_RECTS.p2ReactBtn;
  drawPixelBox(ctx, p2r.x, p2r.y, p2r.w, p2r.h, '#ea580c', '#fed7aa', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P2 PHẢN ỨNG', p2r.x + p2r.w / 2, p2r.y + p2r.h / 2);

  drawPixelBox(ctx, UI_RECTS.p2BagBtn.x, UI_RECTS.p2BagBtn.y, UI_RECTS.p2BagBtn.w, UI_RECTS.p2BagBtn.h, state.p2.bagOpen ? '#ea580c' : '#334155', '#fed7aa', 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('P2 TÚI', UI_RECTS.p2BagBtn.x + 40, UI_RECTS.p2BagBtn.y + 48);

  const p2Cond = getConditionMeta(state.p2.condition);
  drawPixelBox(ctx, UI_RECTS.p2CondBtn.x, UI_RECTS.p2CondBtn.y, UI_RECTS.p2CondBtn.w, UI_RECTS.p2CondBtn.h, '#0f172a', p2Cond.color, 3);
  ctx.fillStyle = p2Cond.color;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('ĐIỀU KIỆN', UI_RECTS.p2CondBtn.x + 46, UI_RECTS.p2CondBtn.y + 28);
  ctx.fillText(p2Cond.labelVi, UI_RECTS.p2CondBtn.x + 46, UI_RECTS.p2CondBtn.y + 60);

  drawVersusSlot(ctx, UI_RECTS.p2Slot0, state.p2.slots[0]);
  drawVersusSlot(ctx, UI_RECTS.p2Slot1, state.p2.slots[1]);

  if (state.p1VersusBagOpen) {
    renderVersusBagDrawer(ctx, 1, state.inventory, state.slots);
  }
  if (state.p2.bagOpen) {
    renderVersusBagDrawer(ctx, 2, state.p2.inventory, state.p2.slots);
  }

  // Virtual joysticks for P1 & P2
  for (const j of [uiState.joystick, uiState.joystickP2]) {
    if (!j || !j.active) continue;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(j.originX, j.originY, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = j === uiState.joystickP2 ? '#fb923c' : '#14b8a6';
    ctx.beginPath();
    ctx.arc(j.currentX, j.currentY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawVersusSlot(ctx, rect, chemId) {
  if (!chemId || !CHEMICALS[chemId]) {
    drawPixelBox(ctx, rect.x, rect.y, rect.w, rect.h, '#0f172a', '#475569', 3);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('?', rect.x + rect.w / 2, rect.y + rect.h / 2);
    return;
  }
  const chem = CHEMICALS[chemId];
  drawPixelBox(ctx, rect.x, rect.y, rect.w, rect.h, '#1e293b', chem.color, 3);
  drawChemicalIcon(ctx, chem, rect.x + rect.w / 2, rect.y + 34, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(chem.formula, rect.x + rect.w / 2, rect.y + 76);
}

function renderVersusBagDrawer(ctx, playerNum, inventory, slots) {
  const bx = playerNum === 2 ? 718 : 8;
  drawPixelBox(ctx, bx, 186, 534, 404, 'rgba(15, 23, 42, 0.94)', playerNum === 2 ? '#f97316' : '#14b8a6', 4);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`TÚI HÓA CHẤT P${playerNum} (Chạm để đưa vào ô)`, bx + 267, 208);

  const items = getVersusBagRects(playerNum, inventory);
  for (const item of items) {
    const chem = CHEMICALS[item.chemId];
    const used = (slots[0] === item.chemId ? 1 : 0) + (slots[1] === item.chemId ? 1 : 0);
    const avail = (inventory[item.chemId] || 0) - used;
    drawPixelBox(ctx, item.x, item.y, item.w, item.h, avail > 0 ? '#334155' : '#0f172a', chem.color, 2);
    drawChemicalIcon(ctx, chem, item.x + item.w / 2, item.y + 26, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${chem.formula} (×${avail})`, item.x + item.w / 2, item.y + 62);
  }
}

function renderVersusOverModal(ctx, state) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawPixelBox(ctx, 290, 170, 700, 380, '#1e293b', '#fde047', 5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(state.versusWinner, 640, 250);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`P1: ${state.score} điểm   —   P2: ${state.p2.score} điểm`, 640, 325);

  const rb = UI_RECTS.versusReplayBtn;
  drawPixelBox(ctx, rb.x, rb.y, rb.w, rb.h, '#10b981', '#ecfdf5', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('CHƠI LẠI', rb.x + rb.w / 2, rb.y + rb.h / 2);

  const hb = UI_RECTS.versusHomeBtn;
  drawPixelBox(ctx, hb.x, hb.y, hb.w, hb.h, '#334155', '#94a3b8', 4);
  ctx.fillText('TRANG CHỦ', hb.x + hb.w / 2, hb.y + hb.h / 2);
}

function renderGameOverModal(ctx) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  drawPixelBox(ctx, 340, 190, 600, 350, '#1e293b', '#ef4444', 5);
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BẠN ĐÃ NGẤT XỈU!', 640, 275);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '22px sans-serif';
  ctx.fillText('Kho đồ hóa chất của bạn vẫn được giữ nguyên.', 640, 338);

  const btn = UI_RECTS.respawnBtn;
  drawPixelBox(ctx, btn.x, btn.y, btn.w, btn.h, '#10b981', '#ecfdf5', 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('HỒI SINH', btn.x + btn.w / 2, btn.y + btn.h / 2);
}

function drawEditSelection(ctx, x, y, radius) {
  ctx.save();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}
