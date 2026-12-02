// Screenshot staging: ?shot=title|play|wave|over&seed=N plays the real rules
// forward from a fresh world with a simple autopilot, so each frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Nearest living enemy to the player, or null. */
function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

/**
 * Steer the ship: chase the nearest enemy until close, then keep a firing
 * distance; back off from anything about to ram. Returns {move, aim}.
 * `caution` is how far ahead it looks: a small value plays recklessly.
 */
function autopilot(state, caution) {
  const p = state.player;
  const foe = nearestEnemy(state);
  let move = { x: 0, y: 0 };
  let aim = { x: p.x, y: p.y - 100 };
  if (foe) {
    aim = { x: foe.x, y: foe.y };
    const dx = foe.x - p.x;
    const dy = foe.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const want = 190;
    let mx = 0;
    let my = 0;
    if (dist > want + 30) {
      mx = dx / dist;
      my = dy / dist;
    } else if (dist < want - 60) {
      mx = -dx / dist;
      my = -dy / dist;
    }
    // Dodge: if a foe is inside the caution ring, run from it.
    for (const e of state.enemies) {
      const ex = e.x - p.x;
      const ey = e.y - p.y;
      const ed = Math.hypot(ex, ey) || 1;
      if (ed < 90 + caution * 60) {
        mx -= (ex / ed) * 1.2;
        my -= (ey / ed) * 1.2;
      }
    }
    // Dodge enemy orbs too.
    for (const b of state.enemyBullets) {
      const bx = b.x - p.x;
      const by = b.y - p.y;
      const bd = Math.hypot(bx, by) || 1;
      if (bd < 110) {
        mx -= (bx / bd) * 0.8;
        my -= (by / bd) * 0.8;
      }
    }
    const len = Math.hypot(mx, my);
    if (len > 0.01) {
      move = { x: mx / len, y: my / len };
    }
  }
  return { move, aim };
}

function simulate(world, seconds, caution, stopAt, firing = true) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { move, aim } = autopilot(world.state, caution);
    const events = world.step(STEP, move, aim, firing);
    if (events & EVENT_OVER) return true;
    if (stopAt && stopAt(world.state)) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * title: attract mode drifting behind the title card.
 * play: a wave-2 fight with combo running.
 * wave: a dense wave-4 fight, banner just shown.
 * over: a reckless pilot's last stand, ending on the game over screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, 40, 1.0, (s) => s.wave >= 2 && s.enemies.length >= 8);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'wave') {
    simulate(world, 120, 1.0, (s) => s.wave >= 4 && s.enemies.length >= 9);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    simulate(world, 600, 0.15);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Title: drift only, no firing — the title card shows a clean SCORE 0.
  simulate(world, 4, 1.0, null, false);
  return { screen: SCREEN_TITLE };
}
