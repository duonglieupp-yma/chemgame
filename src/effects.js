/**
 * Chem Survival Academy — Reaction Particle & Visual Effects Engine
 *
 * Pure ES module for deterministic particle simulation:
 * - gas_fire: rising white smoke puffs + bright orange/yellow sparks
 * - steam_heat: warm reddish glow + billowing white vapor clouds
 * - precipitate: heavy vivid-blue Cu(OH)₂ droplets settling downward + shimmer
 * - pickup: quick burst of pixel squares when gathering a chemical
 * - fizz_fail: tiny muted gray puffs when two chemicals do not react
 */

export function createEffectsState() {
  return {
    particles: [],
    rings: [],
  };
}

/**
 * Spawns particles for a chemical reaction at (x, y).
 * Optional `rng` parameter allows deterministic testing.
 */
export function spawnReactionEffect(effects, x, y, reaction, rng = Math.random, space = 'world') {
  const type = reaction ? reaction.effectType : 'fizz_fail';

  if (type === 'gas_fire') {
    effects.rings.push({
      x,
      y,
      radius: 12,
      maxRadius: 115,
      color: reaction.primaryColor || '#fb923c',
      life: 0.55,
      maxLife: 0.55,
      space,
    });
    // Rising smoke clouds
    for (let i = 0; i < 18; i++) {
      const angle = -Math.PI / 2 + (rng() - 0.5) * 1.4;
      const speed = 35 + rng() * 65;
      effects.particles.push({
        x: x + (rng() - 0.5) * 26,
        y: y + (rng() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 10 + rng() * 14,
        color: i % 3 === 0 ? '#cbd5e1' : '#f1f5f9',
        life: 0.9 + rng() * 0.6,
        maxLife: 1.5,
        gravity: -22,
        shape: 'square',
        space,
      });
    }
    // Bright fire sparks
    for (let i = 0; i < 20; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 70 + rng() * 130;
      effects.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 6 + rng() * 6,
        color: i % 2 === 0 ? '#fb923c' : '#fde047',
        life: 0.45 + rng() * 0.35,
        maxLife: 0.8,
        gravity: 120,
        shape: 'square',
        space,
      });
    }
    return;
  }

  if (type === 'steam_heat' || type === 'brown_gas') {
    const isBrown = type === 'brown_gas';
    effects.rings.push({
      x,
      y,
      radius: 14,
      maxRadius: 96,
      color: isBrown ? '#ea580c' : '#fca5a5',
      life: 0.65,
      maxLife: 0.65,
      space,
    });
    for (let i = 0; i < 24; i++) {
      effects.particles.push({
        x: x + (rng() - 0.5) * 38,
        y: y + (rng() - 0.5) * 20,
        vx: (rng() - 0.5) * 34,
        vy: -55 - rng() * 65,
        size: 12 + rng() * 12,
        color: isBrown
          ? (i % 3 === 0 ? '#9a3412' : '#ea580c')
          : (i % 4 === 0 ? '#fecaca' : '#f8fafc'),
        life: 0.9 + rng() * 0.6,
        maxLife: 1.5,
        gravity: -18,
        shape: 'square',
        space,
      });
    }
    return;
  }

  if (type === 'precipitate' || type === 'silver_mirror') {
    const isMirror = type === 'silver_mirror';
    effects.rings.push({
      x,
      y,
      radius: 14,
      maxRadius: 105,
      color: isMirror ? '#fde047' : '#38bdf8',
      life: 0.65,
      maxLife: 0.65,
      space,
    });
    // Heavy vivid-blue precipitate or shimmering silver mirror particles
    for (let i = 0; i < 28; i++) {
      const angle = rng() * Math.PI * 2;
      const speed = 28 + rng() * 68;
      effects.particles.push({
        x: x + (rng() - 0.5) * 24,
        y: y - 10 + (rng() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.6 - 20,
        size: 7 + rng() * 7,
        color: isMirror
          ? (i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#e2e8f0' : '#fde047')
          : (i % 3 === 0 ? '#0284c7' : i % 3 === 1 ? '#38bdf8' : '#bae6fd'),
        life: 1.0 + rng() * 0.5,
        maxLife: 1.5,
        gravity: isMirror ? 45 : 95,
        shape: 'square',
        space,
      });
    }
    return;
  }

  // fizz_fail (no reaction)
  for (let i = 0; i < 8; i++) {
    effects.particles.push({
      x: x + (rng() - 0.5) * 18,
      y: y + (rng() - 0.5) * 12,
      vx: (rng() - 0.5) * 40,
      vy: -25 - rng() * 35,
      size: 6 + rng() * 4,
      color: '#94a3b8',
      life: 0.45 + rng() * 0.25,
      maxLife: 0.7,
      gravity: -10,
      shape: 'square',
      space,
    });
  }
}

/**
 * Spawns a crisp pixel pickup burst when gathering a chemical node.
 */
export function spawnPickupEffect(effects, x, y, color, rng = Math.random) {
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + (rng() - 0.5) * 0.3;
    const speed = 50 + rng() * 60;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + rng() * 4,
      color,
      life: 0.35 + rng() * 0.2,
      maxLife: 0.55,
      gravity: 40,
      shape: 'square',
    });
  }
}

/**
 * Advances all active particles and shockwave rings by dt seconds.
 */
export function stepEffects(effects, dt) {
  const clampedDt = Math.min(Math.max(dt, 0), 0.11);

  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const p = effects.particles[i];
    p.life -= clampedDt;
    if (p.life <= 0) {
      effects.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * clampedDt;
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
  }

  for (let i = effects.rings.length - 1; i >= 0; i--) {
    const r = effects.rings[i];
    r.life -= clampedDt;
    if (r.life <= 0) {
      effects.rings.splice(i, 1);
      continue;
    }
    const progress = 1 - r.life / r.maxLife;
    r.radius = 12 + (r.maxRadius - 12) * progress;
  }
}
