// NOVA DRIFT — arena shooter tuning. One file, every number the game plays by.
export const ARENA = { width: 1280, height: 720 };

export const PLAYER = {
  radius: 14,
  accel: 1500,
  maxSpeed: 340,
  drag: 0.86,
  fireInterval: 0.16,
  rapidInterval: 0.07,
  bulletSpeed: 640,
  bulletRadius: 5,
  invulnSeconds: 2.0,
  startLives: 3,
};

export const COMBO = { windowSeconds: 2.5, perStep: 5, maxMult: 8 };

export const WAVES = {
  baseCount: 8,
  perWave: 3,
  spawnInterval: 0.55,
  minSpawnInterval: 0.2,
  clearBonus: 500,
};

// Enemy kinds: chaser hunts, weaver strafes in a sine, shooter keeps range and fires,
// splitter is tough and bursts into two minis. Scores pay for risk.
export const ENEMIES = {
  chaser:   { hp: 1, speed: 105, radius: 15, score: 100, color: '#ff4d6d', unlockWave: 1 },
  weaver:   { hp: 1, speed: 150, radius: 13, score: 150, color: '#ffb020', unlockWave: 2 },
  shooter:  { hp: 2, speed: 80,  radius: 16, score: 250, color: '#c26bff', unlockWave: 3 },
  splitter: { hp: 3, speed: 55,  radius: 22, score: 300, color: '#39e75f', unlockWave: 4 },
  mini:     { hp: 1, speed: 210, radius: 9,  score: 50,  color: '#7dff5e', unlockWave: 1 },
};

export const POWERUPS = {
  dropChance: 0.12,
  lifeChance: 0.02,
  spreadSeconds: 12,
  rapidSeconds: 10,
};

export const STEP = 1 / 60;

export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;
export const EVENT_HIT = 4;
