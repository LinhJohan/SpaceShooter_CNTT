// Lớp Đạn của người chơi (hỗ trợ bay thẳng, bay chéo, đạn xuyên & đạn cường hóa)
class PlayerBullet {
  constructor(x, y, vx = 0, vy = -GAME_CONFIG.BULLET.SPEED, color = "#38bdf8", opts = {}) {
    this.damage = opts.damage || 1;
    this.pierceLeft = opts.pierce || 0;
    this.hitTargets = new Set();
    this.isDrone = Boolean(opts.isDrone);

    this.width = this.isDrone ? 4 : GAME_CONFIG.BULLET.WIDTH + (this.damage > 1 ? 2 : 0);
    this.height = this.isDrone ? 13 : GAME_CONFIG.BULLET.HEIGHT + (this.pierceLeft > 0 ? 3 : 0);
    this.x = x - this.width / 2;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.active = true;
  }

  update(dtFactor) {
    this.x += this.vx * dtFactor;
    this.y += this.vy * dtFactor;

    if (
      this.y + this.height < 0 ||
      this.y > GAME_CONFIG.CANVAS_HEIGHT + 20 ||
      this.x + this.width < -20 ||
      this.x > GAME_CONFIG.CANVAS_WIDTH + 20
    ) {
      this.active = false;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.damage > 1 || this.pierceLeft > 0 ? 12 : 8;
    ctx.fillRect(this.x, this.y, this.width, this.height);

    ctx.fillStyle = this.pierceLeft > 0 ? "#fef08a" : "#ffffff";
    ctx.fillRect(this.x + 1, this.y + 2, Math.max(1, this.width - 2), Math.max(2, this.height - 4));
    ctx.restore();
  }
}

// Lớp Phi thuyền của người chơi
class Player {
  constructor() {
    this.width = GAME_CONFIG.PLAYER.WIDTH;
    this.height = GAME_CONFIG.PLAYER.HEIGHT;
    this.speed = GAME_CONFIG.PLAYER.SPEED;
    this.maxHp = GAME_CONFIG.PLAYER.MAX_HP;
    this.ship = SHIP_MODELS.phantom;
    this.shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS;
    this.autoFire = true; // Mặc định tự động bắn cho đỡ mỏi tay giữ Space
    this.weaponLevel = 1;
    this.weaponBoostUntil = 0;
    this.shieldUntil = 0;
    this.reset();
  }

  setBaseHp(hp) {
    this.maxHp = hp;
  }

  applyDifficulty(diffConfig) {
    this.setBaseHp(diffConfig.playerMaxHp);
  }

  // Áp dụng chỉ số mẫu phi thuyền (gọi SAU setBaseHp)
  applyShip(ship) {
    this.ship = ship;
    this.speed = GAME_CONFIG.PLAYER.SPEED * ship.speedMul;
    this.shootCooldown = GAME_CONFIG.PLAYER.SHOOT_COOLDOWN_MS * ship.cooldownMul;
    this.maxHp = Math.max(1, this.maxHp + ship.hpBonus);
  }

  reset() {
    this.x = (GAME_CONFIG.CANVAS_WIDTH - this.width) / 2;
    this.y = GAME_CONFIG.CANVAS_HEIGHT - this.height - 28;
    this.hp = this.maxHp;
    this.weaponLevel = 1;
    this.weaponBoostUntil = 0;
    this.shieldUntil = 0;
    this.lastShotTime = 0;
    this.invincibleUntil = 0;
    this.bullets = [];

    // Nâng cấp vĩnh viễn trong ván (Roguelite)
    this.upgrades = {};
    this.fireRateMul = 1;
    this.droneCount = 0;
    this.pierceBonus = 0;
    this.bulletDamage = 1;
    this.autoShieldCooldownMs = 0;
    this.nextAutoShieldAt = 0;
    this.magnetRadius = 0;
    this.powerupDurationBonusMs = 0;
    this.speedBonusMul = 1;
    this.hitboxShrink = 0;

    // Hiệu ứng nghiêng tàu & lóe nòng
    this.tiltRad = 0;
    this.muzzleFlashUntil = 0;
    this.dragVelX = 0;
  }

  getStatsSummary() {
    const effectiveCooldown = Math.max(60, this.shootCooldown * this.fireRateMul);
    const shotsPerSec = (1000 / effectiveCooldown).toFixed(1);
    const activeSpeed = (this.speed * this.speedBonusMul).toFixed(1);
    const shieldText =
      this.autoShieldCooldownMs > 0 ? `Mỗi ${Math.round(this.autoShieldCooldownMs / 1000)}s` : "Chưa có";
    return [
      { label: "Phi thuyền", value: this.ship ? this.ship.name : "Phantom" },
      { label: "Máu", value: `${this.hp}/${this.maxHp}` },
      { label: "Sát thương đạn", value: `${this.bulletDamage}` },
      { label: "Tốc độ bắn", value: `${shotsPerSec} phát/s` },
      { label: "Xuyên giáp", value: `+${this.pierceBonus}` },
      { label: "Vệ tinh", value: `${this.droneCount}` },
      { label: "Tốc độ bay", value: `${activeSpeed}` },
      { label: "Khiên tái tạo", value: shieldText }
    ];
  }

  applyPermanentUpgrade(upgradeId, currentTime) {
    this.upgrades[upgradeId] = (this.upgrades[upgradeId] || 0) + 1;
    const level = this.upgrades[upgradeId];

    if (upgradeId === "rapid_core") {
      this.fireRateMul *= 0.85;
    } else if (upgradeId === "wing_drone") {
      this.droneCount = Math.min(2, level);
    } else if (upgradeId === "piercing") {
      this.pierceBonus += 1;
    } else if (upgradeId === "power_core") {
      this.bulletDamage += 1;
    } else if (upgradeId === "hull_armor") {
      this.maxHp += 1;
      this.hp = Math.min(this.maxHp, this.hp + 2);
    } else if (upgradeId === "auto_shield") {
      this.autoShieldCooldownMs = level >= 2 ? 12000 : 18000;
      if (!this.hasShield(currentTime)) {
        this.activateShield(currentTime);
      }
      this.nextAutoShieldAt = currentTime + this.autoShieldCooldownMs;
    } else if (upgradeId === "magnet_core") {
      this.magnetRadius = level >= 2 ? 240 : 145;
      this.powerupDurationBonusMs += 3000;
    } else if (upgradeId === "thruster") {
      this.speedBonusMul *= 1.15;
      this.hitboxShrink = Math.min(4, level * 2);
    }
    return level;
  }

  clampPosition() {
    if (this.x < 8) this.x = 8;
    if (this.x + this.width > GAME_CONFIG.CANVAS_WIDTH - 8) {
      this.x = GAME_CONFIG.CANVAS_WIDTH - this.width - 8;
    }
    if (this.y < 12) this.y = 12;
    if (this.y + this.height > GAME_CONFIG.CANVAS_HEIGHT - 10) {
      this.y = GAME_CONFIG.CANVAS_HEIGHT - this.height - 10;
    }
  }

  moveTo(canvasX, canvasY) {
    this.x = canvasX - this.width / 2;
    this.y = canvasY - this.height / 2;
    this.clampPosition();
  }

  moveBy(dx, dy) {
    this.x += dx;
    this.y += dy;
    this.clampPosition();
    this.dragVelX = Math.max(-1, Math.min(1, dx / 7));
  }

  upgradeWeapon(currentTime) {
    this.weaponLevel = Math.min(3, this.weaponLevel + 1);
    this.weaponBoostUntil = currentTime + GAME_CONFIG.POWERUP.WEAPON_DURATION_MS + this.powerupDurationBonusMs;
    return this.weaponLevel;
  }

  activateShield(currentTime) {
    this.shieldUntil = currentTime + GAME_CONFIG.POWERUP.SHIELD_DURATION_MS + this.powerupDurationBonusMs;
  }

  heal(amount = 1) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    return this.hp > before;
  }

  hasShield(currentTime) {
    return currentTime < this.shieldUntil;
  }

  spawnBullets() {
    const cx = this.x + this.width / 2;
    const topY = this.y - 6;
    const speed = GAME_CONFIG.BULLET.SPEED;
    const opts = { damage: this.bulletDamage, pierce: this.pierceBonus };

    if (this.weaponLevel === 1) {
      const col = this.bulletDamage > 1 ? "#f97316" : "#38bdf8";
      this.bullets.push(new PlayerBullet(cx, topY, 0, -speed, col, opts));
    } else if (this.weaponLevel === 2) {
      this.bullets.push(new PlayerBullet(cx - 11, topY + 4, 0, -speed, "#facc15", opts));
      this.bullets.push(new PlayerBullet(cx + 11, topY + 4, 0, -speed, "#facc15", opts));
    } else {
      this.bullets.push(new PlayerBullet(cx, topY, 0, -speed, "#f472b6", opts));
      this.bullets.push(new PlayerBullet(cx - 10, topY + 6, -1.7, -speed * 0.96, "#f472b6", opts));
      this.bullets.push(new PlayerBullet(cx + 10, topY + 6, 1.7, -speed * 0.96, "#f472b6", opts));
    }

    // Đạn phụ từ Vệ Tinh Hộ Vệ
    if (this.droneCount > 0) {
      const droneOpts = {
        damage: Math.max(1, Math.ceil(this.bulletDamage * 0.7)),
        pierce: this.pierceBonus,
        isDrone: true
      };
      this.bullets.push(new PlayerBullet(this.x - 12, this.y + 12, 0, -speed * 1.05, "#2dd4bf", droneOpts));
      if (this.droneCount >= 2) {
        this.bullets.push(
          new PlayerBullet(this.x + this.width + 12, this.y + 12, 0, -speed * 1.05, "#2dd4bf", droneOpts)
        );
      }
    }
  }

  update(inputState, currentTime, dtFactor) {
    if (this.weaponLevel > 1 && currentTime >= this.weaponBoostUntil) {
      this.weaponLevel = 1;
    }

    // Tự tái tạo khiên bảo vệ nếu có Lõi Khiên Tái Tạo
    let autoShieldTriggered = false;
    if (this.autoShieldCooldownMs > 0 && !this.hasShield(currentTime) && currentTime >= this.nextAutoShieldAt) {
      this.activateShield(currentTime);
      this.nextAutoShieldAt = currentTime + this.autoShieldCooldownMs;
      autoShieldTriggered = true;
    }

    let moveX = 0;
    let moveY = 0;

    if (inputState.left) moveX -= 1;
    if (inputState.right) moveX += 1;
    if (inputState.up) moveY -= 1;
    if (inputState.down) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const invSqrt2 = 0.7071;
      moveX *= invSqrt2;
      moveY *= invSqrt2;
    }

    const activeSpeed = this.speed * this.speedBonusMul;
    this.x += moveX * activeSpeed * dtFactor;
    this.y += moveY * activeSpeed * dtFactor;
    this.clampPosition();

    const steerInput = moveX !== 0 ? moveX : this.dragVelX;
    const targetTilt = steerInput * 0.2;
    const tiltLerp = Math.min(1, 0.22 * dtFactor);
    this.tiltRad += (targetTilt - this.tiltRad) * tiltLerp;
    this.dragVelX *= Math.pow(0.75, dtFactor);
    if (Math.abs(this.dragVelX) < 0.01) this.dragVelX = 0;

    const effectiveCooldown = Math.max(60, this.shootCooldown * this.fireRateMul);
    let didShoot = false;
    if (this.autoFire || inputState.shoot) {
      if (currentTime - this.lastShotTime >= effectiveCooldown) {
        this.spawnBullets();
        this.lastShotTime = currentTime;
        this.muzzleFlashUntil = currentTime + 65;
        didShoot = true;
      }
    }

    for (const bullet of this.bullets) {
      bullet.update(dtFactor);
    }
    this.bullets = this.bullets.filter((b) => b.active);

    return { didShoot, autoShieldTriggered };
  }

  takeDamage(currentTime) {
    if (currentTime < this.invincibleUntil) {
      return "ignored";
    }
    if (this.hasShield(currentTime)) {
      this.shieldUntil = 0;
      this.invincibleUntil = currentTime + 650;
      if (this.autoShieldCooldownMs > 0) {
        this.nextAutoShieldAt = currentTime + this.autoShieldCooldownMs;
      }
      return "shield";
    }
    this.hp = Math.max(0, this.hp - 1);
    this.invincibleUntil = currentTime + GAME_CONFIG.PLAYER.INVINCIBLE_MS;
    if (this.autoShieldCooldownMs > 0) {
      this.nextAutoShieldAt = currentTime + this.autoShieldCooldownMs;
    }
    return "damaged";
  }

  drawDrone(ctx, dx, dy) {
    ctx.save();
    ctx.fillStyle = "#14b8a6";
    ctx.shadowColor = "#2dd4bf";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 8);
    ctx.lineTo(dx + 7, dy + 6);
    ctx.lineTo(dx, dy + 3);
    ctx.lineTo(dx - 7, dy + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ccfbf1";
    ctx.beginPath();
    ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  draw(ctx, currentTime) {
    for (const bullet of this.bullets) {
      bullet.draw(ctx);
    }

    if (currentTime < this.invincibleUntil && Math.floor(currentTime / 90) % 2 === 0) {
      return;
    }

    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.tiltRad);
    ctx.translate(-cx, -cy);

    const wingColor = this.weaponLevel === 3 ? "#db2777" : this.weaponLevel === 2 ? "#ca8a04" : this.ship.wing;
    const bodyColor = this.weaponLevel === 3 ? "#f472b6" : this.weaponLevel === 2 ? "#facc15" : this.ship.body;
    drawShipShape(ctx, this.ship, this.x, this.y, this.width, this.height, { wing: wingColor, body: bodyColor });

    // Lóe sáng đầu nòng khi bắn
    if (currentTime < this.muzzleFlashUntil) {
      ctx.save();
      ctx.fillStyle = "#fef08a";
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(cx, this.y - 3, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Vẽ Vệ Tinh Hộ Vệ bên cánh
    if (this.droneCount > 0) {
      const bob = Math.sin(currentTime / 180) * 3;
      this.drawDrone(ctx, this.x - 12, this.y + 22 + bob);
      if (this.droneCount >= 2) {
        this.drawDrone(ctx, this.x + this.width + 12, this.y + 22 - bob);
      }
    }

    // Vòng khiên bảo vệ nếu đang bật
    if (this.hasShield(currentTime)) {
      const remaining = this.shieldUntil - currentTime;
      const shouldDrawShield = remaining > 2000 || Math.floor(currentTime / 110) % 2 === 0;
      if (shouldDrawShield) {
        ctx.strokeStyle = "#22d3ee";
        ctx.fillStyle = "rgba(34, 211, 238, 0.14)";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "#22d3ee";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(this.width, this.height) * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
