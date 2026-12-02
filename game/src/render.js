// All canvas drawing: the arena, the ships, the HUD and the screens.
// HUD rule of the bounty, always on one screen: SCORE top-centre, lives
// top-left, WAVE top-right, game over with the final score.
import { ARENA } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function shipPath(ctx, x, y, angle, radius) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * radius * 1.4, y + Math.sin(angle) * radius * 1.4);
  ctx.lineTo(x + Math.cos(angle + 2.5) * radius, y + Math.sin(angle + 2.5) * radius);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * radius * 0.6, y + Math.sin(angle + Math.PI) * radius * 0.6);
  ctx.lineTo(x + Math.cos(angle - 2.5) * radius, y + Math.sin(angle - 2.5) * radius);
  ctx.closePath();
}

function polygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * TAU;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  g.addColorStop(0, '#070b1e');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#12082e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  // Two soft nebula blobs, fixed in place.
  const neb = (x, y, r, color) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  neb(240, 150, 320, 'rgba(64, 40, 160, 0.35)');
  neb(1060, 580, 360, 'rgba(160, 30, 90, 0.28)');
  neb(980, 120, 240, 'rgba(20, 120, 140, 0.22)');
  // Twinkling stars.
  for (const s of state.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.5 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#cfe6ff';
    ctx.fillRect(s.x, s.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // Arena rim.
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, ARENA.width - 12, ARENA.height - 12);
}

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.hitFlash > 0;
  ctx.fillStyle = flash ? '#ffffff' : e.color;
  ctx.strokeStyle = flash ? '#ffffff' : e.color;
  ctx.lineWidth = 2;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 14;
  if (e.kind === 'chaser') {
    ctx.rotate(Math.atan2(e.vy, e.vx));
    polygon(ctx, 0, 0, e.radius, 3, 0);
    ctx.fill();
  } else if (e.kind === 'weaver') {
    ctx.rotate(e.phase + e.x * 0.01);
    polygon(ctx, 0, 0, e.radius, 4, 0);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a1030';
    polygon(ctx, 0, 0, e.radius * 0.45, 4, 0);
    ctx.fill();
  } else if (e.kind === 'shooter') {
    polygon(ctx, 0, 0, e.radius, 5, e.phase);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a1030';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.18, 0, TAU);
    ctx.fill();
  } else if (e.kind === 'splitter') {
    polygon(ctx, 0, 0, e.radius, 6, e.phase * 0.5);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#0a1030';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-e.radius * 0.6, 0);
    ctx.lineTo(e.radius * 0.6, 0);
    ctx.stroke();
  } else {
    // mini
    ctx.rotate(e.phase * 2);
    polygon(ctx, 0, 0, e.radius, 3, 0);
    ctx.fill();
  }
  // Shooter HP pips.
  if (e.kind === 'shooter' || e.kind === 'splitter') {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    const maxHp = e.kind === 'splitter' ? 3 : 2;
    for (let i = 0; i < maxHp; i += 1) {
      ctx.globalAlpha = i < e.hp ? 0.9 : 0.25;
      ctx.fillRect(-14 + i * 10, -e.radius - 12, 7, 4);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  if (!p.alive) return;
  if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while invulnerable
  ctx.save();
  ctx.translate(p.x, p.y);
  // Engine flame.
  const flame = 10 + Math.sin(time * 30) * 4;
  ctx.fillStyle = '#ffb020';
  ctx.shadowColor = '#ff7a00';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(Math.cos(p.angle + Math.PI) * p.radius * 0.6, Math.sin(p.angle + Math.PI) * p.radius * 0.6);
  ctx.lineTo(Math.cos(p.angle + Math.PI + 0.35) * (p.radius + flame), Math.sin(p.angle + Math.PI + 0.35) * (p.radius + flame));
  ctx.lineTo(Math.cos(p.angle + Math.PI - 0.35) * (p.radius + flame), Math.sin(p.angle + Math.PI - 0.35) * (p.radius + flame));
  ctx.closePath();
  ctx.fill();
  // Hull.
  ctx.rotate(p.angle);
  ctx.fillStyle = '#eaf6ff';
  ctx.strokeStyle = '#6ee7ff';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#6ee7ff';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(p.radius * 1.4, 0);
  ctx.lineTo(-p.radius * 0.8, p.radius * 0.9);
  ctx.lineTo(-p.radius * 0.4, 0);
  ctx.lineTo(-p.radius * 0.8, -p.radius * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.arc(p.radius * 0.3, 0, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Shield ring.
  if (p.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#6ee7ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10 + Math.sin(time * 4) * 2, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Score, top centre, large.
  ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, ARENA.width / 2 + 2, 16);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, ARENA.width / 2, 14);
  // Combo meter under the score.
  if (state.mult > 1) {
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(`COMBO x${state.mult}`, ARENA.width / 2, 54);
    const w = 120;
    ctx.fillStyle = 'rgba(255, 225, 77, 0.25)';
    ctx.fillRect(ARENA.width / 2 - w / 2, 80, w, 5);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(ARENA.width / 2 - w / 2, 80, w * (state.comboTimer / 2.5), 5);
  }
  // Lives, top left, as little ships.
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('LIVES', 20, 16);
  for (let i = 0; i < Math.max(0, state.lives); i += 1) {
    ctx.save();
    ctx.translate(24 + i * 30, 52);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#eaf6ff';
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-7, 7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (state.player.shield) {
    ctx.fillStyle = '#6ee7ff';
    ctx.fillText('SHIELD', 20, 70);
  }
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`WAVE ${state.wave}`, ARENA.width - 20, 14);
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`${state.enemies.length + state.spawnQueue.length} HOSTILES LEFT`, ARENA.width - 20, 54);
  // Active power-up timers, bottom left.
  ctx.textAlign = 'left';
  ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
  let py = ARENA.height - 28;
  if (state.player.spreadTimer > 0) {
    ctx.fillStyle = '#ffb020';
    ctx.fillText(`SPREAD ${Math.ceil(state.player.spreadTimer)}s`, 20, py);
    py -= 22;
  }
  if (state.player.rapidTimer > 0) {
    ctx.fillStyle = '#c26bff';
    ctx.fillText(`RAPID ${Math.ceil(state.player.rapidTimer)}s`, 20, py);
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  if (state.bannerTimer <= 0) return;
  const alpha = Math.min(1, state.bannerTimer * 2);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#6ee7ff';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.bannerText, ARENA.width / 2, ARENA.height / 2 - 40);
  ctx.restore();
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 6, 18, ${alpha})`;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
}

function drawTitle(ctx, state) {
  dim(ctx, 0.55);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#6ee7ff';
  ctx.shadowBlur = 34;
  ctx.font = '800 92px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NOVA DRIFT', ARENA.width / 2, 190);
  ctx.shadowBlur = 0;
  ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#6ee7ff';
  ctx.fillText('A NEON ARENA SHOOTER', ARENA.width / 2, 258);
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('Blast the swarm. Chain kills to raise your combo. Grab power-ups. Survive the waves.', ARENA.width / 2, 316);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', ARENA.width / 2, 380);
  ctx.font = '18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(223, 233, 255, 0.85)';
  ctx.fillText('WASD / ARROWS move   ·   MOUSE aims   ·   HOLD CLICK or SPACE to fire', ARENA.width / 2, 440);
  ctx.fillText('P pause   ·   M mute   ·   R restart', ARENA.width / 2, 470);
  ctx.fillStyle = '#ffb020';
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Chasers hunt you · Weavers strafe · Shooters fire back · Splitters burst into minis', ARENA.width / 2, 520);
  if (state.best > 0) {
    ctx.fillStyle = '#ffe14d';
    ctx.fillText(`BEST ${state.best.toLocaleString('en-US')}`, ARENA.width / 2, 566);
  }
  ctx.restore();
}

function drawPause(ctx, state) {
  dim(ctx, 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 56px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 30);
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('Press P or click to resume', ARENA.width / 2, ARENA.height / 2 + 30);
  ctx.restore();
}

function drawGameOver(ctx, state) {
  dim(ctx, 0.62);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff4d6d';
  ctx.shadowBlur = 30;
  ctx.font = '800 72px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ff4d6d';
  ctx.fillText('GAME OVER', ARENA.width / 2, 220);
  ctx.shadowBlur = 0;
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`FINAL SCORE  ${state.score.toLocaleString('en-US')}`, ARENA.width / 2, 310);
  ctx.font = '22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText(`WAVE ${state.wave}  ·  ${state.kills} KILLS  ·  BEST ${state.best.toLocaleString('en-US')}`, ARENA.width / 2, 360);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('The drift claims another pilot.', ARENA.width / 2, 410);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', ARENA.width / 2, 470);
  ctx.restore();
}

/** Draw one frame. `screen` is one of SCREEN_TITLE / PLAY / PAUSE / OVER. */
export function render(ctx, world, screen) {
  const state = world.state;
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, state);
  // Power-ups.
  for (const u of state.powerups) {
    const bobY = u.y + Math.sin(u.bob) * 4;
    ctx.save();
    ctx.translate(u.x, bobY);
    ctx.shadowBlur = 16;
    const colors = { spread: '#ffb020', rapid: '#c26bff', shield: '#6ee7ff', life: '#ff4d6d' };
    const labels = { spread: 'S', rapid: 'R', shield: 'H', life: '+' };
    ctx.shadowColor = colors[u.kind];
    ctx.fillStyle = 'rgba(7, 11, 30, 0.9)';
    ctx.strokeStyle = colors[u.kind];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = colors[u.kind];
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[u.kind], 0, 1);
    ctx.restore();
  }
  // Enemy bullets (bright orbs).
  for (const b of state.enemyBullets) {
    ctx.save();
    ctx.fillStyle = '#ff9df5';
    ctx.shadowColor = '#ff4df0';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // Player bullets.
  for (const b of state.bullets) {
    ctx.save();
    ctx.fillStyle = '#aef3ff';
    ctx.shadowColor = '#6ee7ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  for (const e of state.enemies) drawEnemy(ctx, e);
  drawPlayer(ctx, state.player, state.time);
  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // Score popups.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  for (const pu of state.popups) {
    ctx.globalAlpha = Math.min(1, pu.life * 2);
    ctx.fillStyle = pu.color;
    ctx.fillText(pu.text, pu.x, pu.y);
  }
  ctx.restore();
  ctx.restore();

  // Red flash on taking a hit.
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 80, ${state.flash * 0.5})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }

  // The HUD stays off the title card so the title reads clean; every play
  // and game-over frame shows score top-centre, lives top-left, wave top-right.
  if (screen !== SCREEN_TITLE) drawHud(ctx, state);
  if (screen !== SCREEN_TITLE) drawBanner(ctx, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (screen === SCREEN_PAUSE) drawPause(ctx, state);
  else if (screen === SCREEN_OVER) drawGameOver(ctx, state);
}
