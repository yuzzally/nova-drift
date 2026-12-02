// NOVA DRIFT's simulation: the player ship, enemy kinds, waves, bullets,
// power-ups, combos and scoring. Pure state in, events out; rendering lives in render.js.
import { ARENA, PLAYER, COMBO, WAVES, ENEMIES, POWERUPS, EVENT_OVER, EVENT_WAVE_CLEAR, EVENT_HIT } from './config.js';
import { makeRandom, randomPick } from './random.js';

export { EVENT_OVER, EVENT_WAVE_CLEAR, EVENT_HIT };

const TAU = Math.PI * 2;

function edgeSpawn(random, radius) {
  const side = Math.floor(random() * 4);
  const m = radius + 8;
  if (side === 0) return { x: -m, y: random() * ARENA.height };
  if (side === 1) return { x: ARENA.width + m, y: random() * ARENA.height };
  if (side === 2) return { x: random() * ARENA.width, y: -m };
  return { x: random() * ARENA.width, y: ARENA.height + m };
}

function unlockedKinds(wave) {
  return Object.keys(ENEMIES).filter((k) => k !== 'mini' && ENEMIES[k].unlockWave <= wave);
}

export function createWorld(seed) {
  const random = makeRandom(seed);
  const state = {
    time: 0,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    mult: 1,
    lives: PLAYER.startLives,
    wave: 1,
    kills: 0,
    player: freshPlayer(),
    bullets: [],
    enemyBullets: [],
    enemies: [],
    particles: [],
    popups: [],
    powerups: [],
    spawnQueue: [],
    spawnTimer: 0,
    waveState: 'fight',
    bannerTimer: 0,
    bannerText: '',
    shake: 0,
    over: false,
    stars: [],
    flash: 0,
  };
  for (let i = 0; i < 110; i += 1) {
    state.stars.push({ x: random() * ARENA.width, y: random() * ARENA.height, size: 0.6 + random() * 1.8, tw: random() * TAU });
  }

  function freshPlayer() {
    return {
      x: ARENA.width / 2, y: ARENA.height / 2, vx: 0, vy: 0,
      angle: -Math.PI / 2, radius: PLAYER.radius,
      fireTimer: 0, invuln: 0, shield: false,
      spreadTimer: 0, rapidTimer: 0, alive: true,
    };
  }

  function startWave(n) {
    state.wave = n;
    state.waveState = 'fight';
    const kinds = unlockedKinds(n);
    const count = Math.min(40, WAVES.baseCount + WAVES.perWave * n);
    state.spawnQueue = [];
    for (let i = 0; i < count; i += 1) {
      let kind = randomPick(random, kinds);
      // Keep the first wave gentle: chasers only for the first few spawns.
      if (n === 1 && i < 4) kind = 'chaser';
      state.spawnQueue.push(kind);
    }
    state.spawnTimer = 0.4;
    state.bannerText = `WAVE ${n}`;
    state.bannerTimer = 1.6;
  }

  function spawnEnemy(kind) {
    const def = ENEMIES[kind];
    const pos = edgeSpawn(random, def.radius);
    const speed = def.speed * (1 + (state.wave - 1) * 0.05);
    state.enemies.push({
      kind, x: pos.x, y: pos.y, vx: 0, vy: 0,
      hp: def.hp, radius: def.radius, speed,
      score: def.score, color: def.color,
      phase: random() * TAU, fireTimer: 1.5 + random() * 1.5,
      hitFlash: 0,
    });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = speed * (0.3 + random() * 0.7);
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + random() * 0.4, max: 0.8, color, size: 2 + random() * 3 });
    }
  }

  function popup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.0 });
  }

  function addScore(base, x, y) {
    const gained = base * state.mult;
    state.score += gained;
    state.combo += 1;
    state.comboTimer = COMBO.windowSeconds;
    const next = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perStep));
    if (next !== state.mult) {
      state.mult = next;
      popup(x, y - 18, `COMBO x${next}`, '#ffe14d');
    }
    popup(x, y, `+${gained}`, '#ffffff');
  }

  function dropPowerup(x, y) {
    const roll = random();
    if (roll > POWERUPS.dropChance) return;
    const kind = random() < POWERUPS.lifeChance ? 'life' : randomPick(random, ['spread', 'rapid', 'shield']);
    state.powerups.push({ x, y, kind, life: 9, bob: random() * TAU });
  }

  function killEnemy(index, award) {
    const e = state.enemies[index];
    state.enemies.splice(index, 1);
    burst(e.x, e.y, e.color, e.kind === 'splitter' ? 26 : 14, 260);
    if (award) {
      addScore(e.score, e.x, e.y);
      state.kills += 1;
      dropPowerup(e.x, e.y);
    }
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const a = random() * TAU;
        state.enemies.push({
          kind: 'mini', x: e.x + Math.cos(a) * 18, y: e.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, hp: 1,
          radius: ENEMIES.mini.radius, speed: ENEMIES.mini.speed,
          score: ENEMIES.mini.score, color: ENEMIES.mini.color,
          phase: random() * TAU, fireTimer: 0, hitFlash: 0,
        });
      }
    }
  }

  function hurtPlayer() {
    const p = state.player;
    if (p.invuln > 0 || state.over) return EVENT_HIT;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.2;
      burst(p.x, p.y, '#6ee7ff', 20, 300);
      return EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.mult = 1;
    state.comboTimer = 0;
    state.shake = 14;
    state.flash = 0.35;
    burst(p.x, p.y, '#ff4d6d', 30, 320);
    if (state.lives <= 0) {
      p.alive = false;
      state.over = true;
      state.bannerTimer = 0; // keep the wave banner off the game over screen
      state.best = Math.max(state.best, state.score);
      return EVENT_OVER;
    }
    p.invuln = PLAYER.invulnSeconds;
    p.x = ARENA.width / 2;
    p.y = ARENA.height / 2;
    p.vx = 0;
    p.vy = 0;
    return EVENT_HIT;
  }

  function fireBullet(angle) {
    const p = state.player;
    const shots = p.spreadTimer > 0 ? [-0.16, 0, 0.16] : [0];
    for (const off of shots) {
      const a = angle + off;
      state.bullets.push({
        x: p.x + Math.cos(a) * (p.radius + 6),
        y: p.y + Math.sin(a) * (p.radius + 6),
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius, life: 1.1,
      });
    }
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.mult = 1;
    state.lives = PLAYER.startLives;
    state.kills = 0;
    state.player = freshPlayer();
    state.bullets = [];
    state.enemyBullets = [];
    state.enemies = [];
    state.particles = [];
    state.popups = [];
    state.powerups = [];
    state.shake = 0;
    state.flash = 0;
    state.over = false;
    startWave(1);
  }

  /**
   * Advance the world one fixed step. `move` is a normalised vector, `aim` the
   * aim point in arena coordinates, `firing` whether the trigger is held.
   * Returns a bitmask of EVENT_* flags.
   */
  function step(dt, move, aim, firing) {
    let events = 0;
    state.time += dt;
    const p = state.player;

    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.mult = 1;
      }
    }

    // Spawning.
    if (state.waveState === 'fight' && state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy(state.spawnQueue.shift());
        const interval = Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - state.wave * 0.05);
        state.spawnTimer = interval;
      }
    }

    // Player movement + aim.
    if (p.alive && !state.over) {
      p.vx += move.x * PLAYER.accel * dt;
      p.vy += move.y * PLAYER.accel * dt;
      p.vx *= Math.pow(PLAYER.drag, dt * 60);
      p.vy *= Math.pow(PLAYER.drag, dt * 60);
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
      p.x = Math.min(ARENA.width - p.radius, Math.max(p.radius, p.x + p.vx * dt));
      p.y = Math.min(ARENA.height - p.radius, Math.max(p.radius, p.y + p.vy * dt));
      p.angle = Math.atan2(aim.y - p.y, aim.x - p.x);
      if (p.invuln > 0) p.invuln -= dt;
      if (p.spreadTimer > 0) p.spreadTimer -= dt;
      if (p.rapidTimer > 0) p.rapidTimer -= dt;
      p.fireTimer -= dt;
      if (firing && p.fireTimer <= 0) {
        fireBullet(p.angle);
        p.fireTimer = p.rapidTimer > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      }
    }

    // Enemies.
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (e.kind === 'chaser' || e.kind === 'mini') {
        e.vx = (dx / dist) * e.speed;
        e.vy = (dy / dist) * e.speed;
      } else if (e.kind === 'weaver') {
        const nx = -dy / dist;
        const ny = dx / dist;
        const wob = Math.sin(state.time * 3 + e.phase) * 130;
        e.vx = (dx / dist) * e.speed * 0.7 + nx * wob;
        e.vy = (dy / dist) * e.speed * 0.7 + ny * wob;
      } else if (e.kind === 'shooter') {
        const want = 260;
        const toward = dist > want + 40 ? 1 : dist < want - 40 ? -1 : 0;
        e.vx = (dx / dist) * e.speed * toward;
        e.vy = (dy / dist) * e.speed * toward;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && p.alive && !state.over && dist < 520) {
          state.enemyBullets.push({
            x: e.x, y: e.y,
            vx: (dx / dist) * 240, vy: (dy / dist) * 240,
            radius: 7, life: 4,
          });
          e.fireTimer = 2.1 + random() * 0.6;
        }
      } else if (e.kind === 'splitter') {
        e.vx = (dx / dist) * e.speed;
        e.vy = (dy / dist) * e.speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = Math.min(ARENA.width + 60, Math.max(-60, e.x));
      e.y = Math.min(ARENA.height + 60, Math.max(-60, e.y));
    }

    // Bullets.
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
        state.bullets.splice(i, 1);
      }
    }
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = state.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > ARENA.width + 20 || b.y < -20 || b.y > ARENA.height + 20) {
        state.enemyBullets.splice(i, 1);
      }
    }

    // Player bullets vs enemies.
    for (let bi = state.bullets.length - 1; bi >= 0; bi -= 1) {
      const b = state.bullets[bi];
      let spent = false;
      for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
        const e = state.enemies[ei];
        const rr = b.radius + e.radius;
        if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < rr * rr) {
          e.hp -= 1;
          e.hitFlash = 0.12;
          burst(b.x, b.y, e.color, 4, 140);
          if (e.hp <= 0) killEnemy(ei, true);
          spent = true;
          break;
        }
      }
      if (spent) state.bullets.splice(bi, 1);
    }

    // Enemies vs player.
    if (p.alive && !state.over && p.invuln <= 0) {
      for (let ei = state.enemies.length - 1; ei >= 0; ei -= 1) {
        const e = state.enemies[ei];
        const rr = p.radius + e.radius - 3;
        if ((p.x - e.x) ** 2 + (p.y - e.y) ** 2 < rr * rr) {
          events |= hurtPlayer();
          killEnemy(ei, false);
          break;
        }
      }
      if (!state.over) {
        for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
          const b = state.enemyBullets[i];
          const rr = p.radius + b.radius - 2;
          if ((p.x - b.x) ** 2 + (p.y - b.y) ** 2 < rr * rr) {
            state.enemyBullets.splice(i, 1);
            events |= hurtPlayer();
            break;
          }
        }
      }
    }

    // Power-ups drift and get collected.
    for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
      const u = state.powerups[i];
      u.life -= dt;
      u.bob += dt * 3;
      if (u.life <= 0) {
        state.powerups.splice(i, 1);
        continue;
      }
      if (p.alive && !state.over) {
        const rr = p.radius + 16;
        if ((p.x - u.x) ** 2 + (p.y - u.y) ** 2 < rr * rr) {
          if (u.kind === 'spread') p.spreadTimer = POWERUPS.spreadSeconds;
          if (u.kind === 'rapid') p.rapidTimer = POWERUPS.rapidSeconds;
          if (u.kind === 'shield') p.shield = true;
          if (u.kind === 'life') state.lives += 1;
          popup(p.x, p.y - 24, u.kind === 'life' ? '+1 LIFE' : u.kind.toUpperCase() + '!', '#6ee7ff');
          burst(u.x, u.y, '#6ee7ff', 12, 200);
          state.powerups.splice(i, 1);
        }
      }
    }

    // Particles and popups age.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const pu = state.popups[i];
      pu.y -= 34 * dt;
      pu.life -= dt;
      if (pu.life <= 0) state.popups.splice(i, 1);
    }

    // Wave cleared: no queue, no enemies, not already over.
    if (!state.over && state.waveState === 'fight' && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      const bonus = WAVES.clearBonus * state.wave;
      state.score += bonus;
      popup(ARENA.width / 2, ARENA.height / 2 - 60, `WAVE BONUS +${bonus}`, '#ffe14d');
      state.waveState = 'banner';
      state.bannerTimer = 2.0;
      events |= EVENT_WAVE_CLEAR;
    }
    if (state.waveState === 'banner' && state.bannerTimer <= 0) {
      startWave(state.wave + 1);
    }

    return events;
  }

  reset();
  return { state, reset, step, startWave, hurtPlayer };
}
