// File điều khiển vòng lặp chính và ghép các thành phần của game (Chặng 2)
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const pauseMenuBtn = document.getElementById("pauseMenuBtn");
const openSettingsBtn = document.getElementById("openSettingsBtn");
const mainMenuFromPauseBtn = document.getElementById("mainMenuFromPauseBtn");
const mainMenuFromGameOverBtn = document.getElementById("mainMenuFromGameOverBtn");
const volumeSlider = document.getElementById("volumeSlider");
const volumeValueText = document.getElementById("volumeValueText");
const settingsMuteBtn = document.getElementById("settingsMuteBtn");
const settingsAutoFireBtn = document.getElementById("settingsAutoFireBtn");
const settingsBackBtn = document.getElementById("settingsBackBtn");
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
let particles = [];
let floatingTexts = [];
const spaceBg = new SpaceBackground(GAME_CONFIG.CANVAS_WIDTH, GAME_CONFIG.CANVAS_HEIGHT);

let boss = null;
let bossCount = 0;
let bossesDefeated = 0;
let nextBossScore = GAME_CONFIG.BOSS.FIRST_BOSS_SCORE;
let bossWarningUntil = 0;
let pendingUpgradeAt = 0;
let currentUpgradeChoices = [];
let scoreSavedForCurrentRun = false;

let lastFrameTime = 0;
let lastEnemySpawnTime = 0;
let isPointerDown = false;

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

function syncSettingsUI() {
  const volPercent = sound.muted ? 0 : Math.round(sound.masterVolume * 100);
  if (volumeSlider) {
    volumeSlider.value = String(volPercent);
    volumeSlider.disabled = sound.muted;
  }
  if (volumeValueText) volumeValueText.textContent = `${volPercent}%`;
  if (settingsMuteBtn) {
    settingsMuteBtn.textContent = sound.muted ? "BẬT" : "TẮT";
    settingsMuteBtn.classList.toggle("active", sound.muted);
  }
  if (settingsAutoFireBtn) {
    settingsAutoFireBtn.textContent = player.autoFire ? "BẬT" : "TẮT";
    settingsAutoFireBtn.classList.toggle("active", player.autoFire);
  }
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
  for (let i = 0; i < count; i++) {
    particles.push(new ExplosionParticle(x, y, color));
  }
}

function addFloatingText(x, y, text, color = "#ffffff") {
  floatingTexts.push(new FloatingText(x, y, text, color));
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
  particles = [];
  floatingTexts = [];
  spaceBg.reset();

  boss = null;
  bossCount = 0;
  bossesDefeated = 0;
  nextBossScore = GAME_CONFIG.BOSS.FIRST_BOSS_SCORE;
  bossWarningUntil = 0;
  pendingUpgradeAt = 0;
  currentUpgradeChoices = [];
  scoreSavedForCurrentRun = false;

  score = 0;
  wave = 1;
  highScore = ui.getTopScore();
  lastEnemySpawnTime = performance.now();
  lastFrameTime = lastEnemySpawnTime;
  gameState = "playing";

  ui.achievements.notify("run_start");
  ui.updateHUD(score, highScore, wave, player.hp, player.maxHp);
  ui.showScreen("playing");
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
    ui.showScreen("paused");
  } else if (gameState === "paused") {
    gameState = "playing";
    lastFrameTime = performance.now();
    sound.resumeMusic();
    ui.showScreen("playing");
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
  particles = [];
  floatingTexts = [];
  boss = null;

  highScore = ui.getTopScore();
  ui.updateHUD(0, highScore, 1, player.maxHp, player.maxHp);
  ui.showScreen("start");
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
  const now = performance.now();
  const lv = player.applyPermanentUpgrade(upgrade.id, now);
  player.invincibleUntil = Math.max(player.invincibleUntil, now + 1500);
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
  lastFrameTime = now;
  lastEnemySpawnTime = now;
  sound.resumeMusic();
  ui.showScreen("playing");
}

function openUpgradeModal() {
  pendingUpgradeAt = 0;
  clearAllInputs();
  currentUpgradeChoices = rollUpgradeChoices(player.upgrades, 3);
  gameState = "upgrade";
  sound.pauseMusic();
  ui.showScreen("upgrade", {
    choices: currentUpgradeChoices,
    owned: player.upgrades,
    bossNumber: bossesDefeated,
    onPick: applyUpgradeChoice
  });
}

function updateGame(currentTime, dtFactor) {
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
    bossCount += 1;
    boss = new Boss(wave, bossCount);
    bossWarningUntil = currentTime + 2200;
    ui.shake(4, 500);
    sound.playBossWarning();
    sound.setBossMusic(true);
  }

  // Chỉ sinh quái thường khi chưa có Boss và không đang chờ mở bảng chọn thẻ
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
  }

  for (const enemy of enemies) {
    enemy.update(dtFactor, currentTime, player, enemyBullets);
  }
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

        const destroyed = enemy.hit(bullet.damage);
        const ex = enemy.x + enemy.width / 2;
        const ey = enemy.y + enemy.height / 2;

        if (destroyed) {
          ui.achievements.notify("kill");
          score += enemy.scoreValue;
          updateHighScoreIfNeeded();
          const color =
            enemy.type === "sniper"
              ? "#2dd4bf"
              : enemy.type === "diver"
              ? "#f59e0b"
              : enemy.type === "zigzag"
              ? "#c084fc"
              : "#f97316";
          spawnExplosion(ex, ey, color, 14);
          sound.playExplosion(false);
          addFloatingText(ex, ey - 8, `+${enemy.scoreValue}`, "#fde047");
          maybeDropPowerUp(ex, ey);
        } else {
          spawnExplosion(bullet.x, bullet.y, "#fde047", 5);
          sound.playHit();
        }
        if (!bullet.active) break;
      }
    }

    if (bullet.active && boss && boss.active && boss.state === "fighting") {
      if (isColliding(bullet, boss, 4)) {
        bullet.active = false;
        const bossDied = boss.hit(currentTime, bullet.damage);
        if (bossDied) {
          const bx = boss.x + boss.width / 2;
          const by = boss.y + boss.height / 2;
          ui.achievements.notify("boss_kill");
          ui.shake(9, 500);
          score += boss.scoreValue;
          updateHighScoreIfNeeded();
          bossesDefeated += 1;
          nextBossScore =
            score +
            GAME_CONFIG.BOSS.POINTS_BETWEEN_BOSSES +
            bossesDefeated * GAME_CONFIG.BOSS.EXTRA_POINTS_PER_TIER;
          pendingUpgradeAt = currentTime + 1200;

          spawnExplosion(bx, by, "#f97316", 36);
          spawnExplosion(bx, by, "#fde047", 24);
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
          spawnExplosion(bullet.x, bullet.y, "#fde047", 4);
          sound.playHit();
        }
      }
    }
  }

  // Va chạm quái thường với phi thuyền
  for (const enemy of enemies) {
    if (!enemy.active) continue;
    if (isColliding(player, enemy, 6 + player.hitboxShrink)) {
      enemy.active = false;
      spawnExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#ef4444", 16);
      if (handlePlayerHit(currentTime)) return;
    }
  }

  // Va chạm đạn địch với phi thuyền
  for (const eb of enemyBullets) {
    if (!eb.active) continue;
    if (isColliding(player, eb, 4 + player.hitboxShrink)) {
      eb.active = false;
      spawnExplosion(eb.x + eb.radius, eb.y + eb.radius, eb.color, 8);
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

  for (const pt of particles) {
    pt.update(dtFactor);
  }
  particles = particles.filter((pt) => pt.alpha > 0);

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

  spaceBg.updateAndDraw(ctx, dtFactor, gameState === "playing");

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
    player.draw(ctx, currentTime);
    for (const pt of particles) {
      pt.draw(ctx);
    }
    for (const ft of floatingTexts) {
      ft.draw(ctx);
    }

    drawActivePowerUpIndicators(currentTime);
    drawOwnedUpgradeBadges();
    drawBossWarning(currentTime);
  }
}

function gameLoop(currentTime) {
  if (!lastFrameTime) lastFrameTime = currentTime;
  const deltaMs = Math.min(50, currentTime - lastFrameTime);
  lastFrameTime = currentTime;

  const dtFactor = deltaMs / 16.67;

  if (gameState === "playing") {
    updateGame(currentTime, dtFactor);
  }
  drawGame(currentTime, dtFactor);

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
  const pos = getCanvasCoordinates(e.clientX, e.clientY);
  player.moveTo(pos.x, pos.y);
});

canvas.addEventListener("pointermove", (e) => {
  if (gameState !== "playing" || !isPointerDown) return;
  if (e.pointerType === "mouse" && (e.buttons & 1) === 0) {
    isPointerDown = false;
    return;
  }
  const pos = getCanvasCoordinates(e.clientX, e.clientY);
  player.moveTo(pos.x, pos.y);
});

window.addEventListener("pointerup", () => {
  isPointerDown = false;
});

// Gắn sự kiện nút bấm UI
pauseMenuBtn.addEventListener("click", () => {
  if (gameState === "playing" || gameState === "paused") {
    togglePause();
  }
  pauseMenuBtn.blur();
});
openSettingsBtn.addEventListener("click", () => {
  syncSettingsUI();
  ui.showScreen("settings");
  openSettingsBtn.blur();
});
settingsBackBtn.addEventListener("click", () => {
  ui.showScreen("paused");
  settingsBackBtn.blur();
});
volumeSlider.addEventListener("input", () => {
  if (sound.muted) {
    volumeSlider.value = "0";
    if (volumeValueText) volumeValueText.textContent = "0%";
    return;
  }
  const val = Number(volumeSlider.value) / 100;
  sound.setMasterVolume(val);
  if (volumeValueText) volumeValueText.textContent = `${Math.round(val * 100)}%`;
});
settingsMuteBtn.addEventListener("click", () => {
  toggleSound();
  settingsMuteBtn.blur();
});
settingsAutoFireBtn.addEventListener("click", () => {
  toggleAutoFire();
  settingsAutoFireBtn.blur();
});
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
