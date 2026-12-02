// NOVA DRIFT — entry point. Fixed-step loop, screen state machine, input wiring,
// and the ?shot= staging hook used for reproducible screenshots.
import { ARENA, STEP, EVENT_OVER, EVENT_WAVE_CLEAR, EVENT_HIT } from './config.js';
import { createWorld } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');
let staged = shot !== null;

const world = createWorld(seed);
const input = new Input(canvas);
const sounds = new SoundBank();

let screen = SCREEN_TITLE;
let accumulator = 0;
let lastTime = performance.now();

// Read-only hook for automated playtests (screen + live state, no control).
window.__nova = {
  get screen() { return screen; },
  get state() { return world.state; },
};

function nearestFoeAim() {
  const p = world.state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of world.state.enemies) {
    const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best) return { x: best.x, y: best.y };
  return { x: p.x + Math.cos(p.angle) * 100, y: p.y + Math.sin(p.angle) * 100 };
}

function startGame() {
  world.reset();
  screen = SCREEN_PLAY;
  sounds.unlock();
  sounds.waveHorn();
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;

  if (staged) {
    // Staged screenshot mode: the scene is already built; just re-render it
    // (title blink, particles) without advancing the fight. Restarting from a
    // staged game over drops back into live play.
    if (screen === SCREEN_OVER && (input.wasPressed('r') || input.wasPressed('enter') || input.wasPressed('click'))) {
      staged = false;
      startGame();
    }
    render(ctx, world, screen);
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }

  // Global keys.
  if (input.wasPressed('m')) sounds.toggleMute();
  if (screen === SCREEN_TITLE) {
    if (input.wasPressed('enter') || input.wasPressed('click')) startGame();
  } else if (screen === SCREEN_PLAY) {
    if (input.wasPressed('p') || input.wasPressed('escape')) screen = SCREEN_PAUSE;
  } else if (screen === SCREEN_PAUSE) {
    if (input.wasPressed('p') || input.wasPressed('escape') || input.wasPressed('click')) screen = SCREEN_PLAY;
  } else if (screen === SCREEN_OVER) {
    if (input.wasPressed('r') || input.wasPressed('enter') || input.wasPressed('click')) startGame();
  }

  if (screen === SCREEN_PLAY) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const move = input.moveVector();
      // Space is the keyboard trigger: it auto-aims at the nearest foe, so the
      // game is fully playable without a mouse. The mouse aims when it is used.
      const aim = (input.keys.has(' ') && !input.mouseDown)
        ? nearestFoeAim()
        : input.usingMouse
          ? { x: input.mouseX, y: input.mouseY }
          : nearestFoeAim();
      const events = world.step(STEP, move, aim, input.firing);
      if (events & EVENT_HIT) sounds.hit();
      if (events & EVENT_WAVE_CLEAR) sounds.waveHorn();
      if (events & EVENT_OVER) {
        screen = SCREEN_OVER;
        sounds.gameOver();
      }
    }
    sounds.update(dt);
  } else if (screen === SCREEN_TITLE) {
    // Attract mode: the world drifts behind the title card. If the idle ship
    // is destroyed, quietly restart the drift so the title never shows 0 lives.
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      world.step(STEP, { x: 0, y: 0 }, { x: world.state.player.x, y: world.state.player.y - 100 }, false);
      if (world.state.over) world.reset();
    }
  }

  render(ctx, world, screen);
  input.endFrame();

  requestAnimationFrame(frame);
}

if (shot) {
  // Staged screenshot mode: build the scene deterministically, then render.
  const staged = stageShot(shot, world);
  screen = staged.screen;
  window.__shotReady = true;
  render(ctx, world, screen);
  // Keep animating (title blink, particles) without advancing the staged fight.
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
