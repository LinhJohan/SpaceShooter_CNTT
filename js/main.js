// File điều khiển vòng lặp chính và ghép các thành phần của game (Chặng 2)
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const pauseMenuBtn = document.getElementById("pauseMenuBtn");
const startSettingsBtn = document.getElementById("startSettingsBtn");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const mainMenuFromPauseBtn = document.getElementById("mainMenuFromPauseBtn");
const mainMenuFromGameOverBtn = document.getElementById("mainMenuFromGameOverBtn");
const volumeSlider = document.getElementById("volumeSlider");
const volumeValueText = document.getElementById("volumeValueText");
const musicVolumeSlider = document.getElementById("musicVolumeSlider");
const musicVolumeValueText = document.getElementById("musicVolumeValueText");
const sfxVolumeSlider = document.getElementById("sfxVolumeSlider");
const sfxVolumeValueText = document.getElementById("sfxVolumeValueText");
const settingsMuteBtn = document.getElementById("settingsMuteBtn");
const settingsAutoFireBtn = document.getElementById("settingsAutoFireBtn");
const settingsShakeBtn = document.getElementById("settingsShakeBtn");
const settingsDevModeBtn = document.getElementById("settingsDevModeBtn");
const settingsBackBtn = document.getElementById("settingsBackBtn");
const devToolbar = document.getElementById("devToolbar");
const devGodBtn = document.getElementById("devGodBtn");
const devBossBtn = document.getElementById("devBossBtn");
const devUpgradeBtn = document.getElementById("devUpgradeBtn");
const devScoreBtn = document.getElementById("devScoreBtn");
const saveScoreBtn = document.getElementById("saveScoreBtn");
const playerNameInput = document.getElementById("playerNameInput");

const ui = new GameUI();
const sound = new SoundManager();
const player = new Player();

let gameState = "start"; // "start" | "playing" | "paused" | "gameover"
let score = 0;
let highScore = ui.getTopScore();
let wave = 1;

let enemies = [];
let enemyBullets = [];
let powerUps = [];
let fireBombs = [];
let skillEffects = [];
let floatingTexts = [];
const fx = new NovaExplosionSystem();
const spaceBg = new SpaceBackground(GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);

let boss = null;
let bossCount = 0;
let bossesDefeated = 0;
let nextBossScore = GAME_CONFIG.BOSS.FIRST_BOSS_SCORE;
let bossWarningUntil = 0;
let pendingUpgradeAt = 0;
let currentUpgradeChoices = [];
let scoreSavedForCurrentRun = false;

let simTime = 0;
let hitStopUntil = 0;
let lastFrameTime = 0;
let lastEnemySpawnTime = 0;
let nextFormatWaveAt = 0;
let formatWavePatternIndex = 0;
let nextLightningAt = 0;
let nextFireBombAt = 0;
let nextSniperAt = 0;

let isPointerDown = false;
let activePointerId = null;
let lastPointerX = 0;
let lastPointerY = 0;
let settingsReturnState = "paused";

function loadDevModeSetting() {
  try {
    return localStorage.getItem(GAME_CONFIG.DEV_MODE_KEY) === "1";
  } catch {
    return false;
  }
}

let devModeEnabled = loadDevModeSetting();
let devGodMode = false;

// Tách riêng phím vật lý (e.code) và gói phím Unikey/IME (tự nhả sau 180ms để chống kẹt góc)
const pressedCodes = new Set();
const imeActionUntil = { left: 0, right: 0, up: 0, down: 0, shoot: 0 };

function clearKeyboardInputs() {
  pressedCodes.clear();
  imeActionUntil.left = 0;
  imeActionUntil.right = 0;
  imeActionUntil.up = 0;
  imeActionUntil.down = 0;
  imeActionUntil.shoot = 0;
}

function clearAllInputs() {
  clearKeyboardInputs();
  isPointerDown = false;
  activePointerId = null;
}

function resolveActionFromCode(code) {
  switch (code) {
    case "ArrowLeft":
    case "KeyA":
      return "left";
    case "ArrowRight":
    case "KeyD":
      return "right";
    case "ArrowUp":
    case "KeyW":
      return "up";
    case "ArrowDown":
    case "KeyS":
      return "down";
    case "Space":
      return "shoot";
    default:
      return null;
  }
}

// Fallback khi Windows Unikey/EVKey gửi phím dạng IME Packet (e.code rỗng)
function resolveActionFromImeKey(key) {
  const k = (key || "").toLowerCase();
  if (["a", "â", "ă", "á", "à", "ả", "ã", "ạ"].includes(k)) return "left";
  if (["d", "đ"].includes(k)) return "right";
  if (["w", "ư", "ứ", "ừ", "ử", "ữ", "ự"].includes(k)) return "up";
  if (k === "s") return "down";
  if (k === " ") return "shoot";
  return null;
}

function getInputState() {
  const now = performance.now();
  return {
    left: pressedCodes.has("ArrowLeft") || pressedCodes.has("KeyA") || imeActionUntil.left > now,
    right: pressedCodes.has("ArrowRight") || pressedCodes.has("KeyD") || imeActionUntil.right > now,
    up: pressedCodes.has("ArrowUp") || pressedCodes.has("KeyW") || imeActionUntil.up > now,
    down: pressedCodes.has("ArrowDown") || pressedCodes.has("KeyS") || imeActionUntil.down > now,
    shoot: pressedCodes.has("Space") || imeActionUntil.shoot > now || isPointerDown
  };
}

function syncDevToolbarUI() {
  if (devToolbar) {
    devToolbar.classList.toggle("visible", devModeEnabled && gameState === "playing");
  }
  if (devGodBtn) {
    devGodBtn.classList.toggle("active", devGodMode);
    devGodBtn.textContent = devGodMode ? "🛡️ Bất tử: ON" : "🛡️ Bất tử";
  }
}

function syncSettingsUI() {
  const volPercent = sound.muted ? 0 : Math.round(sound.masterVolume * 100);
  const musicPercent = sound.muted ? 0 : Math.round(sound.musicVolumeMul * 100);
  const sfxPercent = sound.muted ? 0 : Math.round(sound.sfxVolume * 100);

  if (volumeSlider) {
    volumeSlider.value = String(volPercent);
    volumeSlider.disabled = sound.muted;
  }
  if (volumeValueText) volumeValueText.textContent = `${volPercent}%`;

  if (musicVolumeSlider) {
    musicVolumeSlider.value = String(musicPercent);
    musicVolumeSlider.disabled = sound.muted;
  }
  if (musicVolumeValueText) musicVolumeValueText.textContent = `${musicPercent}%`;

  if (sfxVolumeSlider) {
    sfxVolumeSlider.value = String(sfxPercent);
    sfxVolumeSlider.disabled = sound.muted;
  }
  if (sfxVolumeValueText) sfxVolumeValueText.textContent = `${sfxPercent}%`;

  if (settingsMuteBtn) {
    settingsMuteBtn.textContent = sound.muted ? "BẬT" : "TẮT";
    settingsMuteBtn.classList.toggle("active", sound.muted);
  }
  if (settingsAutoFireBtn) {
    settingsAutoFireBtn.textContent = player.autoFire ? "BẬT" : "TẮT";
    settingsAutoFireBtn.classList.toggle("active", player.autoFire);
  }
  if (settingsShakeBtn) {
    settingsShakeBtn.textContent = ui.shakeEnabled ? "BẬT" : "TẮT";
    settingsShakeBtn.classList.toggle("active", ui.shakeEnabled);
  }
  if (settingsDevModeBtn) {
    settingsDevModeBtn.textContent = devModeEnabled ? "BẬT" : "TẮT";
    settingsDevModeBtn.classList.toggle("active", devModeEnabled);
  }
  syncDevToolbarUI();
}

function toggleAutoFire() {
  player.autoFire = !player.autoFire;
  syncSettingsUI();
}

function toggleSound() {
  sound.toggleMute();
  syncSettingsUI();
}

function isColliding(a, b, padding = 4) {
  return (
    a.x + padding < b.x + b.width - padding &&
    a.x + a.width - padding > b.x + padding &&
    a.y + padding < b.y + b.height - padding &&
    a.y + a.height - padding > b.y + padding
  );
}

function spawnExplosion(x, y, color, count = 12) {
  fx.spawnSparks(x, y, color, count);
}

function addFloatingText(x, y, text, color = "#ffffff") {
  floatingTexts.push(new FloatingText(x, y, text, color));
}

function getEnemyColor(type) {
  if (type === "sniper") return "#2dd4bf";
  if (type === "diver") return "#f59e0b";
  if (type === "zigzag") return "#c084fc";
  return "#f97316";
}

function damageEnemy(enemy, damage, hitX, hitY) {
  if (!enemy || !enemy.active) return false;
  const destroyed = enemy.hit(damage);
  const ex = enemy.x + enemy.width / 2;
  const ey = enemy.y + enemy.height / 2;

  if (destroyed) {
    ui.achievements.notify("kill");
    score += enemy.scoreValue;
    updateHighScoreIfNeeded();
    fx.spawnEnemyDeath(ex, ey, getEnemyColor(enemy.type), false);
    sound.playExplosion(false);
    addFloatingText(ex, ey - 8, `+${enemy.scoreValue}`, "#fde047");
    maybeDropPowerUp(ex, ey);
  } else {
    fx.spawnHitSpark(hitX !== undefined ? hitX : ex, hitY !== undefined ? hitY : ey, "#fde047", 5);
    sound.playHit();
  }
  return destroyed;
}

function damageBoss(damage, currentTime, hitX, hitY) {
  if (!boss || !boss.active || boss.state !== "fighting") return false;
  const bossDied = boss.hit(currentTime, damage);
  const bx = boss.x + boss.width / 2;
  const by = boss.y + boss.height / 2;

  if (bossDied) {
    ui.achievements.notify("boss_kill");
    ui.shake(10, 520);
    hitStopUntil = performance.now() + 100;
    score += boss.scoreValue;
    updateHighScoreIfNeeded();
    bossesDefeated += 1;
    nextBossScore =
      score +
      GAME_CONFIG.BOSS.POINTS_BETWEEN_BOSSES +
      bossesDefeated * GAME_CONFIG.BOSS.EXTRA_POINTS_PER_TIER;
    pendingUpgradeAt = currentTime + 1200;

    fx.spawnBossDeath(bx, by);
    sound.playExplosion(true);
    addFloatingText(bx, by, `BOSS +${boss.scoreValue}`, "#facc15");
    addFloatingText(
      bx,
      by + 20,
      bossesDefeated === 1 ? "QUÁI TIẾN HÓA!" : `CẤP ĐỘ VÔ TẬN #${bossesDefeated + 1}`,
      "#f472b6"
    );

    // Thưởng 2 vật phẩm khi hạ Boss
    powerUps.push(new PowerUp(bx - 24, by, "heal"));
    powerUps.push(new PowerUp(bx + 24, by, Math.random() < 0.5 ? "weapon" : "shield"));
    boss = null;
    sound.setBossMusic(false);
  } else {
    fx.spawnHitSpark(hitX !== undefined ? hitX : bx, hitY !== undefined ? hitY : by, "#fde047", 4);
    sound.playHit();
  }
  return bossDied;
}

function updateHighScoreIfNeeded() {
  if (score > highScore) {
    highScore = score;
    ui.saveHighScore(highScore);
  }
}

function maybeDropPowerUp(x, y) {
  if (Math.random() > GAME_CONFIG.POWERUP.DROP_CHANCE) return;

  const roll = Math.random();
  let type = "weapon";
  if (player.hp < player.maxHp) {
    if (roll < 0.34) type = "heal";
    else if (roll < 0.67) type = "weapon";
    else type = "shield";
  } else {
    if (roll < 0.1) type = "heal";
    else if (roll < 0.55) type = "weapon";
    else type = "shield";
  }
  powerUps.push(new PowerUp(x, y, type));
}

function handlePlayerHit(currentTime) {
  if (devGodMode) return false;
  const outcome = player.takeDamage(currentTime);
  if (outcome === "shield") {
    ui.achievements.notify("shield_block");
    ui.shake(3, 160);
    sound.playPlayerHit();
    spawnExplosion(player.x + player.width / 2, player.y + player.height / 2, "#22d3ee", 18);
    addFloatingText(player.x + player.width / 2, player.y - 10, "CHẮN ĐÒN!", "#22d3ee");
    return false;
  }
  if (outcome === "damaged") {
    ui.achievements.notify("hit");
    ui.shake(player.hp <= 0 ? 12 : 7, player.hp <= 0 ? 600 : 320);
    if (player.hp <= 0) {
      sound.playExplosion(true);
      sound.playGameOver();
      spawnExplosion(player.x + player.width / 2, player.y + player.height / 2, "#38bdf8", 28);
      triggerGameOver();
      return true;
    }
    sound.playPlayerHit();
    addFloatingText(player.x + player.width / 2, player.y - 10, "-1 MÁU", "#f87171");
  }
  return false;
}

function handleSaveLeaderboardScore() {
  if (scoreSavedForCurrentRun) return;
  scoreSavedForCurrentRun = true;

  const shipName = player.ship ? player.ship.name : "Phantom";
  ui.addLeaderboardEntry(playerNameInput.value, score, wave, shipName);
  highScore = ui.getTopScore();
  ui.updateHUD(score, highScore, wave, 0, player.maxHp);
  ui.renderLeaderboard(ui.gameOverLeaderboardList);
  ui.renderLeaderboard(ui.startLeaderboardList);

  saveScoreBtn.disabled = true;
  saveScoreBtn.textContent = "ĐÃ LƯU";
}

function startNewGame() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  clearAllInputs();

  sound.ensureContext();
  player.setBaseHp(GAME_CONFIG.ENDLESS.PLAYER_BASE_HP);
  player.applyShip(ui.getSelectedShip());
  player.reset();

  enemies = [];
  enemyBullets = [];
  powerUps = [];
  fireBombs = [];
  skillEffects = [];
  floatingTexts = [];
  fx.reset();
  spaceBg.reset();

  boss = null;
  bossCount = 0;
  bossesDefeated = 0;
  nextBossScore = GAME_CONFIG.BOSS.FIRST_BOSS_SCORE;
  bossWarningUntil = 0;
  pendingUpgradeAt = 0;
  currentUpgradeChoices = [];
  scoreSavedForCurrentRun = false;
  devGodMode = false;

  score = 0;
  wave = 1;
  highScore = ui.getTopScore();
  simTime = 0;
  hitStopUntil = 0;
  lastEnemySpawnTime = 0;
  nextFormatWaveAt = GAME_CONFIG.FORMAT_WAVE.FIRST_DELAY_MS;
  formatWavePatternIndex = 0;
  nextLightningAt = 0;
  nextFireBombAt = 0;
  nextSniperAt = 0;
  lastFrameTime = performance.now();
  gameState = "playing";

  ui.achievements.notify("run_start");
  ui.updateHUD(score, highScore, wave, player.hp, player.maxHp);
  ui.showScreen("playing");
  syncDevToolbarUI();
  const track = sound.startMusic(false);
  if (track && track.title) {
    const durationMs = (GAME_CONFIG.MUSIC && GAME_CONFIG.MUSIC.NOW_PLAYING_DURATION_MS) || 3000;
    ui.showNowPlaying(track.title, durationMs);
  }
}

function togglePause() {
  clearAllInputs();

  if (gameState === "playing") {
    gameState = "paused";
    sound.pauseMusic();
    ui.showScreen("paused", { player });
    syncDevToolbarUI();
  } else if (gameState === "paused") {
    gameState = "playing";
    lastFrameTime = performance.now();
    sound.resumeMusic();
    ui.showScreen("playing");
    syncDevToolbarUI();
  }
}

function returnToMainMenu() {
  clearAllInputs();
  pendingUpgradeAt = 0;
  currentUpgradeChoices = [];
  gameState = "start";
  sound.stopMusic();
  ui.hideNowPlaying();

  enemies = [];
  enemyBullets = [];
  powerUps = [];
  fireBombs = [];
  skillEffects = [];
  floatingTexts = [];
  fx.reset();
  boss = null;

  highScore = ui.getTopScore();
  ui.updateHUD(0, highScore, 1, player.maxHp, player.maxHp);
  ui.showScreen("start");
  syncDevToolbarUI();
}

function pickEndlessEnemyType(waveNum, tier) {
  if (tier === 0) {
    const zigzagChance = Math.min(0.42, 0.12 + (waveNum - 1) * 0.06);
    return Math.random() < zigzagChance ? "zigzag" : "basic";
  }

  const diverChance = Math.min(0.28, 0.16 + tier * 0.04);
  const sniperChance = Math.min(0.25, 0.12 + tier * 0.04);
  const zigzagChance = Math.min(0.28, 0.22 + tier * 0.02);

  const roll = Math.random();
  if (roll < diverChance) return "diver";
  if (roll < diverChance + sniperChance) return "sniper";
  if (roll < diverChance + sniperChance + zigzagChance) return "zigzag";
  return "basic";
}

function triggerGameOver() {
  gameState = "gameover";
  clearAllInputs();
  pendingUpgradeAt = 0;
  currentUpgradeChoices = [];
  sound.stopMusic();
  ui.hideNowPlaying();
  syncDevToolbarUI();

  updateHighScoreIfNeeded();
  ui.updateHUD(score, highScore, wave, 0, player.maxHp);
  ui.showScreen("gameover", {
    score,
    wave,
    bosses: bossesDefeated,
    shipName: player.ship ? player.ship.name : "Phantom",
    canSaveLeaderboard: ui.qualifiesForLeaderboard(score)
  });
}

function applyUpgradeChoice(upgrade) {
  if (gameState !== "upgrade" || !upgrade) return;
  const lv = player.applyPermanentUpgrade(upgrade.id, simTime);
  player.invincibleUntil = Math.max(player.invincibleUntil, simTime + 1500);
  currentUpgradeChoices = [];

  sound.playPowerUp("weapon");
  addFloatingText(
    player.x + player.width / 2,
    player.y - 16,
    `${upgrade.icon} ${upgrade.name} (Lv.${lv})`,
    "#fde047"
  );
  ui.updateHUD(score, highScore, wave, player.hp, player.maxHp);

  gameState = "playing";
  lastFrameTime = performance.now();
  lastEnemySpawnTime = simTime;
  sound.resumeMusic();
  ui.showScreen("playing");
  syncDevToolbarUI();
}

function openUpgradeModal() {
  pendingUpgradeAt = 0;
  clearAllInputs();
  currentUpgradeChoices = rollUpgradeChoices(player.upgrades, 3);
  gameState = "upgrade";
  sound.pauseMusic();
  syncDevToolbarUI();
  ui.showScreen("upgrade", {
    choices: currentUpgradeChoices,
    owned: player.upgrades,
    bossNumber: Math.max(1, bossesDefeated),
    onPick: applyUpgradeChoice
  });
}

function spawnBossNow(currentTime) {
  bossCount += 1;
  boss = new Boss(wave, bossCount);
  bossWarningUntil = currentTime + 2200;
  ui.shake(4, 500);
  sound.playBossWarning();
  sound.setBossMusic(true);
}

function spawnFormatWave() {
  const pattern = formatWavePatternIndex % 2;
  formatWavePatternIndex += 1;
  if (pattern === 0) {
    // Đội hình chữ V 5 quái bay thẳng
    const centerX = GAME_CONFIG.CANVAS_WIDTH / 2;
    for (let i = 0; i < 5; i++) {
      const offset = i - 2;
      enemies.push(
        new Enemy("basic", wave, bossesDefeated, {
          x: centerX + offset * 52 - 18,
          y: -40 - Math.abs(offset) * 32,
          driftX: 0
        })
      );
    }
  } else {
    // Đội hình chéo 4 quái zíc-zắc
    const fromLeft = Math.random() < 0.5;
    for (let i = 0; i < 4; i++) {
      const x = fromLeft ? 70 + i * 82 : GAME_CONFIG.CANVAS_WIDTH - 110 - i * 82;
      enemies.push(
        new Enemy("zigzag", wave, bossesDefeated, {
          x,
          y: -40 - i * 36,
          zigAmp: 32
        })
      );
    }
  }
}

function applyEnemySeparation(dtFactor) {
  const minDist = 38;
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!a.active) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!b.active) continue;
      const ax = a.x + a.width / 2;
      const ay = a.y + a.height / 2;
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;
      const dx = bx - ax;
      const dy = by - ay;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.1 && dist < minDist) {
        const push = (minDist - dist) * 0.08 * dtFactor;
        const nx = dx / dist;
        a.x -= nx * push;
        b.x += nx * push;
        a.clampX();
        b.clampX();
      }
    }
  }
}

function detonateFireBomb(bomb, currentTime) {
  fx.spawnAoEBlast(bomb.x, bomb.y, bomb.radius, "#fb923c");
  sound.playExplosion(false);
  ui.shake(3, 140);

  for (const enemy of enemies) {
    if (!enemy.active) continue;
    const ex = enemy.x + enemy.width / 2;
    const ey = enemy.y + enemy.height / 2;
    if (Math.hypot(ex - bomb.x, ey - bomb.y) <= bomb.radius + enemy.width * 0.4) {
      damageEnemy(enemy, bomb.damage, ex, ey);
    }
  }

  if (boss && boss.active && boss.state === "fighting") {
    const bx = boss.x + boss.width / 2;
    const by = boss.y + boss.height / 2;
    if (Math.hypot(bx - bomb.x, by - bomb.y) <= bomb.radius + boss.width * 0.45) {
      damageBoss(bomb.damage, currentTime, bomb.x, bomb.y);
    }
  }
}

function updateActiveSkills(currentTime, dtMs, dtFactor) {
  const px = player.x + player.width / 2;
  const py = player.y + player.height / 2;

  // 1. Sốc Điện: phóng tia sét răng cưa giật lan 2-4 mục tiêu
  const lightningLv = player.upgrades.chain_lightning || 0;
  if (lightningLv > 0 && currentTime >= nextLightningAt) {
    const cfg = GAME_CONFIG.SKILLS.LIGHTNING;
    const candidates = [];
    for (const enemy of enemies) {
      if (!enemy.active || enemy.y + enemy.height < 0) continue;
      candidates.push({ kind: "enemy", obj: enemy, x: enemy.x + enemy.width / 2, y: enemy.y + enemy.height / 2 });
    }
    if (boss && boss.active && boss.state === "fighting") {
      candidates.push({ kind: "boss", obj: boss, x: boss.x + boss.width / 2, y: boss.y + boss.height / 2 });
    }

    let firstIdx = -1;
    let bestDist = cfg.RANGE;
    for (let i = 0; i < candidates.length; i++) {
      const d = Math.hypot(candidates[i].x - px, candidates[i].y - py);
      if (d <= bestDist) {
        bestDist = d;
        firstIdx = i;
      }
    }

    if (firstIdx >= 0) {
      const picked = [candidates.splice(firstIdx, 1)[0]];
      const maxTargets = 1 + lightningLv;
      while (picked.length < maxTargets && candidates.length > 0) {
        const prev = picked[picked.length - 1];
        let nextIdx = -1;
        let nextDist = cfg.CHAIN_RANGE;
        for (let i = 0; i < candidates.length; i++) {
          const d = Math.hypot(candidates[i].x - prev.x, candidates[i].y - prev.y);
          if (d <= nextDist) {
            nextDist = d;
            nextIdx = i;
          }
        }
        if (nextIdx < 0) break;
        picked.push(candidates.splice(nextIdx, 1)[0]);
      }

      const dmg = Math.max(2, player.bulletDamage + lightningLv);
      const segments = [];
      let prevX = px;
      let prevY = player.y;
      for (const target of picked) {
        segments.push({ x1: prevX, y1: prevY, x2: target.x, y2: target.y });
        prevX = target.x;
        prevY = target.y;
        if (target.kind === "enemy") {
          damageEnemy(target.obj, dmg, target.x, target.y);
        } else {
          damageBoss(dmg, currentTime, target.x, target.y);
        }
      }
      skillEffects.push(new LightningArcEffect(segments, 220));
      sound.playLightning();
      nextLightningAt = currentTime + Math.max(1100, cfg.BASE_COOLDOWN_MS - (lightningLv - 1) * cfg.COOLDOWN_STEP_MS);
    }
  }

  // 2. Bom Lửa: phóng cầu plasma nổ lan diện rộng
  const fireBombLv = player.upgrades.fire_bomb || 0;
  if (fireBombLv > 0 && currentTime >= nextFireBombAt) {
    const cfg = GAME_CONFIG.SKILLS.FIRE_BOMB;
    const radius = cfg.BASE_RADIUS + (fireBombLv - 1) * cfg.RADIUS_STEP;
    const dmg = Math.max(2, player.bulletDamage + fireBombLv);
    const frontTargets = enemies.filter((e) => e.active && e.y > 0 && e.y < player.y);
    let baseAngle = -Math.PI / 2;
    if (boss && boss.active && boss.state === "fighting") {
      baseAngle = Math.atan2(boss.y + boss.height / 2 - player.y, boss.x + boss.width / 2 - px);
    } else if (frontTargets.length > 0) {
      const t = frontTargets[Math.floor(Math.random() * frontTargets.length)];
      baseAngle = Math.atan2(t.y + t.height / 2 - player.y, t.x + t.width / 2 - px);
    }

    const angles = fireBombLv >= 3 ? [baseAngle - 0.2, baseAngle + 0.2] : [baseAngle];
    for (const ang of angles) {
      fireBombs.push(
        new FireBombProjectile(
          px,
          player.y - 6,
          Math.cos(ang) * cfg.SPEED,
          Math.sin(ang) * cfg.SPEED,
          radius,
          dmg
        )
      );
    }
    sound.playFireBomb();
    nextFireBombAt = currentTime + Math.max(1400, cfg.BASE_COOLDOWN_MS - (fireBombLv - 1) * cfg.COOLDOWN_STEP_MS);
  }

  for (const bomb of fireBombs) {
    bomb.update(dtFactor);
    if (!bomb.active) {
      detonateFireBomb(bomb, currentTime);
      continue;
    }
    let hit = false;
    for (const enemy of enemies) {
      if (!enemy.active) continue;
      if (isColliding({ x: bomb.x - 8, y: bomb.y - 8, width: 16, height: 16 }, enemy, 0)) {
        hit = true;
        break;
      }
    }
    if (!hit && boss && boss.active && boss.state === "fighting") {
      if (isColliding({ x: bomb.x - 8, y: bomb.y - 8, width: 16, height: 16 }, boss, 2)) {
        hit = true;
      }
    }
    if (hit) {
      bomb.active = false;
      detonateFireBomb(bomb, currentTime);
    }
  }
  fireBombs = fireBombs.filter((b) => b.active);

  // 3. Bắn Tỉa: khóa mục tiêu nhiều máu nhất & bắn tia laser tức thì
  const sniperLv = player.upgrades.sniper_beam || 0;
  if (sniperLv > 0 && currentTime >= nextSniperAt) {
    const cfg = GAME_CONFIG.SKILLS.SNIPER;
    const pool = [];
    for (const enemy of enemies) {
      if (!enemy.active || enemy.y + enemy.height < 0) continue;
      pool.push({
        kind: "enemy",
        obj: enemy,
        hp: enemy.hp,
        x: enemy.x + enemy.width / 2,
        y: enemy.y + enemy.height / 2
      });
    }
    if (boss && boss.active && boss.state === "fighting") {
      pool.push({
        kind: "boss",
        obj: boss,
        hp: boss.hp + 999,
        x: boss.x + boss.width / 2,
        y: boss.y + boss.height / 2
      });
    }

    if (pool.length > 0) {
      pool.sort((a, b) => b.hp - a.hp);
      const shots = sniperLv >= 3 ? Math.min(2, pool.length) : 1;
      const dmg = Math.max(3, player.bulletDamage * 2 + sniperLv);
      for (let i = 0; i < shots; i++) {
        const target = pool[i];
        skillEffects.push(new SniperBeamEffect(px, player.y, target.x, target.y, 240));
        if (target.kind === "enemy") {
          damageEnemy(target.obj, dmg, target.x, target.y);
        } else {
          damageBoss(dmg, currentTime, target.x, target.y);
        }
      }
      sound.playSniper();
      nextSniperAt = currentTime + Math.max(1200, cfg.BASE_COOLDOWN_MS - (sniperLv - 1) * cfg.COOLDOWN_STEP_MS);
    }
  }

  for (const eff of skillEffects) eff.update(dtMs);
  skillEffects = skillEffects.filter((eff) => eff.isAlive());
}

function updateGame(currentTime, dtMs, dtFactor) {
  const { didShoot, autoShieldTriggered } = player.update(getInputState(), currentTime, dtFactor);
  if (didShoot) {
    sound.playShoot(player.weaponLevel);
  }
  if (autoShieldTriggered) {
    sound.playPowerUp("shield");
    addFloatingText(player.x + player.width / 2, player.y - 12, "KHIÊN TÁI TẠO!", "#22d3ee");
  }

  // Mở màn hình chọn nâng cấp sau khi hạ Boss 1.2 giây
  if (pendingUpgradeAt > 0 && currentTime >= pendingUpgradeAt) {
    openUpgradeModal();
    return;
  }

  // Tăng wave theo mốc điểm hiệp phụ
  wave = Math.floor(score / GAME_CONFIG.ENDLESS.POINTS_PER_WAVE) + 1;

  // Triệu hồi Boss theo mốc điểm hiệp phụ (sau khi đã chọn xong thẻ nâng cấp trước đó)
  if (score >= nextBossScore && !boss && pendingUpgradeAt === 0) {
    spawnBossNow(currentTime);
  }

  // Sinh quái thường & Format Wave định kỳ khi chưa có Boss
  if (!boss && pendingUpgradeAt === 0) {
    const endlessCfg = GAME_CONFIG.ENDLESS;
    const spawnInterval = Math.max(
      endlessCfg.MIN_SPAWN_MS,
      GAME_CONFIG.ENEMY.BASE_SPAWN_MS -
        (wave - 1) * endlessCfg.SPAWN_DECAY_PER_WAVE_MS -
        bossesDefeated * endlessCfg.SPAWN_DECAY_PER_TIER_MS
    );

    if (currentTime - lastEnemySpawnTime >= spawnInterval) {
      const type = pickEndlessEnemyType(wave, bossesDefeated);
      enemies.push(new Enemy(type, wave, bossesDefeated));
      lastEnemySpawnTime = currentTime;
    }

    if (currentTime >= nextFormatWaveAt) {
      spawnFormatWave();
      nextFormatWaveAt = currentTime + GAME_CONFIG.FORMAT_WAVE.INTERVAL_MS;
    }
  }

  for (const enemy of enemies) {
    enemy.update(dtFactor, currentTime, player, enemyBullets);
  }
  applyEnemySeparation(dtFactor);

  if (boss) {
    boss.update(currentTime, dtFactor, player, enemyBullets);
  }
  for (const eb of enemyBullets) {
    eb.update(dtFactor, currentTime, player);
  }
  for (const p of powerUps) {
    p.update(dtFactor, player);
  }

  // Va chạm đạn người chơi với quái thường và Boss
  for (const bullet of player.bullets) {
    if (!bullet.active) continue;

    for (const enemy of enemies) {
      if (!enemy.active || bullet.hitTargets.has(enemy)) continue;
      if (isColliding(bullet, enemy, 2)) {
        bullet.hitTargets.add(enemy);
        if (bullet.pierceLeft > 0) {
          bullet.pierceLeft -= 1;
        } else {
          bullet.active = false;
        }
        damageEnemy(enemy, bullet.damage, bullet.x, bullet.y);
        if (!bullet.active) break;
      }
    }

    if (bullet.active && boss && boss.active && boss.state === "fighting") {
      if (isColliding(bullet, boss, 4)) {
        bullet.active = false;
        damageBoss(bullet.damage, currentTime, bullet.x, bullet.y);
      }
    }
  }

  // Cập nhật kỹ năng chủ động từ thẻ Roguelite
  updateActiveSkills(currentTime, dtMs, dtFactor);

  // Va chạm quái thường với phi thuyền
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    if (isColliding(player, enemy, 6 + player.hitboxShrink)) {
      enemy.active = false;
      fx.spawnEnemyDeath(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#ef4444", false);
      if (handlePlayerHit(currentTime)) return;
    }
  }

  // Va chạm đạn địch với phi thuyền
  for (const eb of enemyBullets) {
    if (!eb.active) continue;
    if (isColliding(player, eb, 4 + player.hitboxShrink)) {
      eb.active = false;
      fx.spawnHitSpark(eb.x + eb.radius, eb.y + eb.radius, eb.color, 8);
      if (handlePlayerHit(currentTime)) return;
    }
  }

  // Va chạm trực tiếp với Boss
  if (boss && boss.active && isColliding(player, boss, 8)) {
    if (handlePlayerHit(currentTime)) return;
  }

  // Nhặt vật phẩm Power-up
  for (const item of powerUps) {
    if (!item.active) continue;
    if (isColliding(player, item, 2)) {
      item.active = false;
      const ix = item.x + item.width / 2;
      const iy = item.y + item.height / 2;
      sound.playPowerUp(item.type);
      ui.achievements.notify("powerup");

      if (item.type === "heal") {
        const healed = player.heal(1);
        addFloatingText(ix, iy, healed ? "+1 MÁU" : "ĐẦY MÁU", "#4ade80");
      } else if (item.type === "weapon") {
        const lv = player.upgradeWeapon(currentTime);
        addFloatingText(ix, iy, `ĐẠN ${lv} TIA`, "#facc15");
      } else if (item.type === "shield") {
        player.activateShield(currentTime);
        addFloatingText(ix, iy, "KHIÊN BẢO VỆ", "#22d3ee");
      }
    }
  }

  enemies = enemies.filter((e) => e.active);
  enemyBullets = enemyBullets.filter((b) => b.active);
  powerUps = powerUps.filter((p) => p.active);

  fx.update(dtMs, dtFactor);

  for (const ft of floatingTexts) {
    ft.update(dtFactor);
  }
  floatingTexts = floatingTexts.filter((ft) => ft.alpha > 0);

  ui.updateHUD(score, highScore, wave, player.hp, player.maxHp);
}

function drawActivePowerUpIndicators(currentTime) {
  const badges = [];
  if (player.weaponLevel > 1 && currentTime < player.weaponBoostUntil) {
    const sec = Math.ceil((player.weaponBoostUntil - currentTime) / 1000);
    badges.push({ text: `Đạn ${player.weaponLevel} tia: ${sec}s`, color: "#facc15" });
  }
  if (player.hasShield(currentTime)) {
    const sec = Math.ceil((player.shieldUntil - currentTime) / 1000);
    badges.push({ text: `Khiên: ${sec}s`, color: "#22d3ee" });
  }
  if (badges.length === 0) return;

  ctx.save();
  ctx.font = "bold 11px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  let y = GAME_CONFIG.CANVAS_HEIGHT - 14;
  for (let i = badges.length - 1; i >= 0; i--) {
    const b = badges[i];
    const textW = ctx.measureText(b.text).width;
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(10, y - 13, textW + 14, 18);
    ctx.fillStyle = b.color;
    ctx.fillText(b.text, 17, y);
    y -= 22;
  }
  ctx.restore();
}

function drawBossWarning(currentTime) {
  if (currentTime >= bossWarningUntil) return;
  if (Math.floor(currentTime / 180) % 2 === 0) return;

  ctx.save();
  ctx.fillStyle = "rgba(127, 29, 29, 0.8)";
  ctx.fillRect(40, GAME_CONFIG.CANVAS_HEIGHT * 0.28, GAME_CONFIG.CANVAS_WIDTH - 80, 44);
  ctx.strokeStyle = "#f87171";
  ctx.lineWidth = 2;
  ctx.strokeRect(40, GAME_CONFIG.CANVAS_HEIGHT * 0.28, GAME_CONFIG.CANVAS_WIDTH - 80, 44);

  ctx.fillStyle = "#fef08a";
  ctx.font = "bold 16px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CẢNH BÁO: BOSS SẮP XUẤT HIỆN!", GAME_CONFIG.CANVAS_WIDTH / 2, GAME_CONFIG.CANVAS_HEIGHT * 0.28 + 22);
  ctx.restore();
}

function drawOwnedUpgradeBadges() {
  const entries = UPGRADE_POOL.filter((u) => (player.upgrades[u.id] || 0) > 0);
  if (entries.length === 0) return;

  ctx.save();
  ctx.font = "bold 11px Segoe UI, sans-serif";
  ctx.textAlign = "right";
  const text = entries
    .map((u) => {
      const lv = player.upgrades[u.id];
      return lv > 1 ? `${u.icon}x${lv}` : u.icon;
    })
    .join(" ");
  const textW = ctx.measureText(text).width;
  const x = GAME_CONFIG.CANVAS_WIDTH - 12;
  const y = GAME_CONFIG.CANVAS_HEIGHT - 14;
  ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
  ctx.fillRect(x - textW - 12, y - 13, textW + 16, 18);
  ctx.fillStyle = "#e2e8f0";
  ctx.fillText(text, x - 4, y);
  ctx.restore();
}

function drawGame(currentTime, dtFactor) {
  ctx.clearRect(0, 0, GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);

  spaceBg.updateAndDraw(ctx, dtFactor, gameState === "playing" && performance.now() >= hitStopUntil);

  if (gameState === "playing" || gameState === "paused" || gameState === "upgrade") {
    for (const item of powerUps) {
      item.draw(ctx);
    }
    for (const enemy of enemies) {
      enemy.draw(ctx, currentTime);
    }
    if (boss) {
      boss.draw(ctx, currentTime);
    }
    for (const eb of enemyBullets) {
      eb.draw(ctx);
    }
    for (const bomb of fireBombs) {
      bomb.draw(ctx);
    }
    player.draw(ctx, currentTime);
    for (const eff of skillEffects) {
      eff.draw(ctx);
    }
    fx.draw(ctx);
    for (const ft of floatingTexts) {
      ft.draw(ctx);
    }

    drawActivePowerUpIndicators(currentTime);
    drawOwnedUpgradeBadges();
    drawBossWarning(currentTime);
    fx.drawScreenOverlay(ctx, player.hp, player.maxHp, currentTime);
  }
}

function gameLoop(now) {
  if (!lastFrameTime) lastFrameTime = now;
  const deltaMs = Math.min(50, Math.max(0, now - lastFrameTime));
  lastFrameTime = now;

  const isHitStopped = now < hitStopUntil;
  const dtFactor = deltaMs / 16.67;

  if (gameState === "playing" && !isHitStopped) {
    simTime += deltaMs;
    updateGame(simTime, deltaMs, dtFactor);
  } else if (isHitStopped) {
    // Trong lúc hit-stop 100ms khi Boss nổ: giữ mượt hiệu ứng chớp & tàn lửa
    fx.update(deltaMs * 0.35, dtFactor * 0.35);
  }
  drawGame(simTime, dtFactor);

  requestAnimationFrame(gameLoop);
}

// Lắng nghe bàn phím trên window (bỏ qua khi đang gõ tên trong ô input)
window.addEventListener(
  "keydown",
  (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      return;
    }

    if (gameState === "upgrade") {
      let pickIdx = -1;
      if (e.code === "Digit1" || e.code === "Numpad1") pickIdx = 0;
      else if (e.code === "Digit2" || e.code === "Numpad2") pickIdx = 1;
      else if (e.code === "Digit3" || e.code === "Numpad3") pickIdx = 2;
      if (pickIdx >= 0 && currentUpgradeChoices[pickIdx]) {
        e.preventDefault();
        applyUpgradeChoice(currentUpgradeChoices[pickIdx]);
      }
      return;
    }

    const codeAction = resolveActionFromCode(e.code);
    if (codeAction) {
      e.preventDefault();
      pressedCodes.add(e.code);
    } else if (!e.code) {
      const imeAction = resolveActionFromImeKey(e.key);
      if (imeAction) {
        e.preventDefault();
        imeActionUntil[imeAction] = performance.now() + 180;
      }
    }

    if (e.code === "KeyF" || (e.key || "").toLowerCase() === "f") {
      toggleAutoFire();
    }

    if (e.code === "KeyM" || (e.key || "").toLowerCase() === "m") {
      toggleSound();
    }

    if (e.code === "KeyP" || e.code === "Escape") {
      if (gameState === "playing" || gameState === "paused") {
        togglePause();
      }
    }
  },
  { capture: true }
);

window.addEventListener(
  "keyup",
  (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      return;
    }

    if (e.code) {
      pressedCodes.delete(e.code);
    }

    const action = resolveActionFromCode(e.code) || resolveActionFromImeKey(e.key);
    if (action) {
      imeActionUntil[action] = 0;
    }
  },
  { capture: true }
);

window.addEventListener("blur", clearAllInputs);
window.addEventListener("pointercancel", clearAllInputs);
window.addEventListener("contextmenu", clearAllInputs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    clearAllInputs();
  }
});

function getCanvasCoordinates(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = GAME_CONFIG.CANVAS_WIDTH / rect.width;
  const scaleY = GAME_CONFIG.CANVAS_HEIGHT / rect.height;
  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY
  };
}

canvas.addEventListener("pointerdown", (e) => {
  if (gameState !== "playing") return;
  sound.ensureContext();
  clearKeyboardInputs();
  isPointerDown = true;
  activePointerId = e.pointerId;
  const pos = getCanvasCoordinates(e.clientX, e.clientY);
  lastPointerX = pos.x;
  lastPointerY = pos.y;
});

canvas.addEventListener("pointermove", (e) => {
  if (gameState !== "playing" || !isPointerDown) return;
  if (activePointerId !== null && e.pointerId !== activePointerId) return;
  if (e.pointerType === "mouse" && (e.buttons & 1) === 0) {
    isPointerDown = false;
    activePointerId = null;
    return;
  }
  const pos = getCanvasCoordinates(e.clientX, e.clientY);
  player.moveBy(pos.x - lastPointerX, pos.y - lastPointerY);
  lastPointerX = pos.x;
  lastPointerY = pos.y;
});

window.addEventListener("pointerup", (e) => {
  if (activePointerId === null || e.pointerId === activePointerId) {
    isPointerDown = false;
    activePointerId = null;
  }
});

function bindVolumeSlider(sliderEl, valueEl, setterFn) {
  if (!sliderEl) return;
  sliderEl.addEventListener("input", () => {
    if (sound.muted) {
      sliderEl.value = "0";
      if (valueEl) valueEl.textContent = "0%";
      return;
    }
    const val = Number(sliderEl.value) / 100;
    setterFn(val);
    if (valueEl) valueEl.textContent = `${Math.round(val * 100)}%`;
  });
}

// Gắn sự kiện nút bấm UI
pauseMenuBtn.addEventListener("click", () => {
  if (gameState === "playing" || gameState === "paused") {
    togglePause();
  }
  pauseMenuBtn.blur();
});
if (startSettingsBtn) {
  startSettingsBtn.addEventListener("click", () => {
    settingsReturnState = "start";
    syncSettingsUI();
    ui.showScreen("settings");
    startSettingsBtn.blur();
  });
}
openSettingsBtn.addEventListener("click", () => {
  settingsReturnState = "paused";
  syncSettingsUI();
  ui.showScreen("settings");
  openSettingsBtn.blur();
});
settingsBackBtn.addEventListener("click", () => {
  ui.showScreen(settingsReturnState, settingsReturnState === "paused" ? { player } : {});
  settingsBackBtn.blur();
});
bindVolumeSlider(volumeSlider, volumeValueText, (v) => sound.setMasterVolume(v));
bindVolumeSlider(musicVolumeSlider, musicVolumeValueText, (v) => sound.setMusicVolume(v));
bindVolumeSlider(sfxVolumeSlider, sfxVolumeValueText, (v) => sound.setSfxVolume(v));
settingsMuteBtn.addEventListener("click", () => {
  toggleSound();
  settingsMuteBtn.blur();
});
settingsAutoFireBtn.addEventListener("click", () => {
  toggleAutoFire();
  settingsAutoFireBtn.blur();
});
if (settingsShakeBtn) {
  settingsShakeBtn.addEventListener("click", () => {
    ui.toggleShake();
    syncSettingsUI();
    settingsShakeBtn.blur();
  });
}
if (settingsDevModeBtn) {
  settingsDevModeBtn.addEventListener("click", () => {
    devModeEnabled = !devModeEnabled;
    if (!devModeEnabled) devGodMode = false;
    try {
      localStorage.setItem(GAME_CONFIG.DEV_MODE_KEY, devModeEnabled ? "1" : "0");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    syncSettingsUI();
    settingsDevModeBtn.blur();
  });
}
if (devGodBtn) {
  devGodBtn.addEventListener("click", () => {
    if (!devModeEnabled) return;
    devGodMode = !devGodMode;
    syncDevToolbarUI();
    devGodBtn.blur();
  });
}
if (devBossBtn) {
  devBossBtn.addEventListener("click", () => {
    if (!devModeEnabled || gameState !== "playing" || boss || pendingUpgradeAt > 0) return;
    spawnBossNow(simTime);
    devBossBtn.blur();
  });
}
if (devUpgradeBtn) {
  devUpgradeBtn.addEventListener("click", () => {
    if (!devModeEnabled || gameState !== "playing") return;
    openUpgradeModal();
    devUpgradeBtn.blur();
  });
}
if (devScoreBtn) {
  devScoreBtn.addEventListener("click", () => {
    if (!devModeEnabled || gameState !== "playing") return;
    score += 500;
    updateHighScoreIfNeeded();
    ui.updateHUD(score, highScore, wave, player.hp, player.maxHp);
    devScoreBtn.blur();
  });
}
mainMenuFromPauseBtn.addEventListener("click", returnToMainMenu);
mainMenuFromGameOverBtn.addEventListener("click", returnToMainMenu);
saveScoreBtn.addEventListener("click", handleSaveLeaderboardScore);
playerNameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    handleSaveLeaderboardScore();
  }
});

document.getElementById("startBtn").addEventListener("click", startNewGame);
document.getElementById("resumeBtn").addEventListener("click", togglePause);
document.getElementById("restartBtn").addEventListener("click", startNewGame);

// Khởi tạo giao diện ban đầu
syncSettingsUI();
ui.updateHUD(0, highScore, 1, player.maxHp, player.maxHp);
ui.playIntroSplash(2000);
requestAnimationFrame(gameLoop);
