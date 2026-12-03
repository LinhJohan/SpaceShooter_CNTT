// Lớp Quái vật thường & tinh nhuệ (độ hiểm quỹ đạo tăng theo số Boss đã hạ)
class Enemy {
  constructor(type = "basic", wave = 1, bossTier = 0, spawnOverride = null) {
    this.type = type; // "basic" | "zigzag" | "diver" | "sniper"
    this.wave = wave;
    this.bossTier = bossTier;

    if (type === "zigzag") {
      this.width = 40;
      this.height = 38;
    } else if (type === "diver") {
      this.width = 38;
      this.height = 40;
    } else if (type === "sniper") {
      this.width = 42;
      this.height = 38;
    } else {
      this.width = 36;
      this.height = 34;
    }

    this.x = 16 + Math.random() * (GAME_CONFIG.CANVAS_WIDTH - this.width - 32);
    this.y = -this.height;

    const endlessCfg = GAME_CONFIG.ENDLESS;
    const speedBonus = Math.min(
      endlessCfg.MAX_SPEED_BONUS,
      (wave - 1) * endlessCfg.SPEED_PER_WAVE + bossTier * endlessCfg.SPEED_PER_TIER
    );
    const baseSpeed = type === "zigzag" ? 2.4 : type === "diver" ? 2.5 : type === "sniper" ? 2.1 : 2.75;
    this.speedY = baseSpeed + speedBonus;

    if (type === "sniper") {
      this.hp = 2 + (bossTier >= 3 ? 1 : 0);
      this.scoreValue = 30 + bossTier * 5;
    } else if (type === "diver") {
      this.hp = 2 + (bossTier >= 4 ? 1 : 0);
      this.scoreValue = 25 + bossTier * 5;
    } else if (type === "zigzag") {
      this.hp = 2 + (bossTier >= 3 ? 1 : 0);
      this.scoreValue = 20 + bossTier * 3;
    } else {
      this.hp = 1 + (bossTier >= 4 ? 1 : 0);
      this.scoreValue = GAME_CONFIG.ENEMY.SCORE_PER_KILL + bossTier * 2;
    }
    this.maxHp = this.hp;

    // Thông số bay lượn cho basic & zigzag
    this.baseX = this.x;
    this.driftX = (Math.random() - 0.5) * 0.9;
    this.angle = Math.random() * Math.PI * 2;
    this.zigAmp = 45 + Math.min(28, bossTier * 9);
    this.zigFreq = 0.06 + Math.min(0.03, bossTier * 0.008);

    // Trạng thái riêng cho diver (cảm tử khóa mục tiêu rồi lao chéo)
    this.diverState = "approach"; // "approach" | "aiming" | "diving"
    this.lockY = 85 + Math.random() * 65;
    this.aimUntil = 0;
    this.aimX = 0;
    this.aimY = 0;
    this.diveVx = 0;
    this.diveVy = 0;

    // Trạng thái riêng cho sniper (dừng bắn đạn nhắm rồi rút)
    this.sniperState = "enter"; // "enter" | "hover" | "leave"
    this.hoverY = 70 + Math.random() * 95;
    this.sniperDir = Math.random() < 0.5 ? -1 : 1;
    this.shotsLeft = 2 + (bossTier >= 2 ? 1 : 0);
    this.nextShotAt = 0;

    if (spawnOverride) {
      if (spawnOverride.x !== undefined) {
        this.x = spawnOverride.x;
        this.baseX = spawnOverride.x;
        this.clampX();
      }
      if (spawnOverride.y !== undefined) this.y = spawnOverride.y;
      if (spawnOverride.driftX !== undefined) this.driftX = spawnOverride.driftX;
      if (spawnOverride.zigAmp !== undefined) this.zigAmp = spawnOverride.zigAmp;
      if (spawnOverride.lockY !== undefined) this.lockY = spawnOverride.lockY;
    }

    this.active = true;
  }

  clampX() {
    if (this.x < 8) this.x = 8;
    if (this.x + this.width > GAME_CONFIG.CANVAS_WIDTH - 8) {
      this.x = GAME_CONFIG.CANVAS_WIDTH - this.width - 8;
    }
  }

  update(dtFactor, currentTime = 0, player = null, enemyBullets = null) {
    if (this.type === "diver") {
      this.updateDiver(dtFactor, currentTime, player);
    } else if (this.type === "sniper") {
      this.updateSniper(dtFactor, currentTime, player, enemyBullets);
    } else if (this.type === "zigzag") {
      this.y += this.speedY * dtFactor;
      this.angle += this.zigFreq * dtFactor;
      if (this.bossTier >= 1 && player && this.y < GAME_CONFIG.CANVAS_HEIGHT * 0.72) {
        const px = player.x + player.width / 2;
        const bx = this.baseX + this.width / 2;
        const trackStep = Math.min(1.5, 0.45 + this.bossTier * 0.25) * dtFactor;
        this.baseX += Math.sign(px - bx) * Math.min(Math.abs(px - bx), trackStep);
      }
      this.x = this.baseX + Math.sin(this.angle) * this.zigAmp;
      this.clampX();
    } else {
      // Quái cơ bản: trước Boss 1 bay nghiêng nhẹ; từ Boss 1+ biết lái ép theo hướng người chơi
      this.y += this.speedY * dtFactor;
      if (this.bossTier >= 1 && player && this.y < GAME_CONFIG.CANVAS_HEIGHT * 0.68) {
        const px = player.x + player.width / 2;
        const ex = this.x + this.width / 2;
        const steer = Math.min(2.1, 0.7 + this.bossTier * 0.35) * dtFactor;
        this.x += Math.sign(px - ex) * Math.min(Math.abs(px - ex), steer);
      } else {
        this.x += this.driftX * dtFactor;
      }
      this.clampX();
    }

    if (this.y > GAME_CONFIG.CANVAS_HEIGHT + 30 || this.x + this.width < -30 || this.x > GAME_CONFIG.CANVAS_WIDTH + 30) {
      this.active = false;
    }
  }

  updateDiver(dtFactor, currentTime, player) {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    if (this.diverState === "approach") {
      this.y += this.speedY * dtFactor;
      if (this.y >= this.lockY) {
        this.y = this.lockY;
        this.diverState = "aiming";
        this.aimUntil = currentTime + Math.max(360, 550 - this.bossTier * 35);
        if (player) {
          this.aimX = player.x + player.width / 2;
          this.aimY = player.y + player.height / 2;
        } else {
          this.aimX = cx;
          this.aimY = GAME_CONFIG.CANVAS_HEIGHT;
        }
      }
    } else if (this.diverState === "aiming") {
      if (player) {
        this.aimX = player.x + player.width / 2;
        this.aimY = player.y + player.height / 2;
      }
      if (currentTime >= this.aimUntil) {
        const dx = this.aimX - cx;
        const dy = Math.max(40, this.aimY - cy);
        const dist = Math.hypot(dx, dy) || 1;
        const diveSpeed = Math.min(8.6, 5.4 + this.bossTier * 0.55);
        this.diveVx = (dx / dist) * diveSpeed;
        this.diveVy = (dy / dist) * diveSpeed;
        this.diverState = "diving";
      }
    } else {
      this.x += this.diveVx * dtFactor;
      this.y += this.diveVy * dtFactor;
    }
  }

  updateSniper(dtFactor, currentTime, player, enemyBullets) {
    if (this.sniperState === "enter") {
      this.y += this.speedY * dtFactor;
      if (this.y >= this.hoverY) {
        this.y = this.hoverY;
        this.sniperState = "hover";
        this.nextShotAt = currentTime + 260;
      }
      return;
    }

    if (this.sniperState === "hover") {
      this.x += this.sniperDir * (1.25 + this.bossTier * 0.15) * dtFactor;
      if (this.x <= 16) {
        this.x = 16;
        this.sniperDir = 1;
      } else if (this.x + this.width >= GAME_CONFIG.CANVAS_WIDTH - 16) {
        this.x = GAME_CONFIG.CANVAS_WIDTH - this.width - 16;
        this.sniperDir = -1;
      }

      if (currentTime >= this.nextShotAt && enemyBullets && player) {
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height;
        const px = player.x + player.width / 2;
        const py = player.y + player.height / 2;
        const baseAngle = Math.atan2(py - cy, px - cx);
        const bSpeed = Math.min(5.6, 3.8 + this.bossTier * 0.35);
        const offsets = this.bossTier >= 2 ? [-0.14, 0.14] : [0];

        for (const off of offsets) {
          const ang = baseAngle + off;
          enemyBullets.push(
            new EnemyBullet(cx, cy, Math.cos(ang) * bSpeed, Math.sin(ang) * bSpeed, "#2dd4bf", 4.5)
          );
        }

        this.shotsLeft -= 1;
        if (this.shotsLeft <= 0) {
          this.sniperState = "leave";
        } else {
          this.nextShotAt = currentTime + Math.max(680, 1050 - this.bossTier * 80);
        }
      }
      return;
    }

    this.y += (this.speedY * 1.25) * dtFactor;
  }

  hit(damage = 1) {
    this.hp -= damage;
    if (this.hp <= 0) {
      this.active = false;
      return true;
    }
    return false;
  }

  draw(ctx, currentTime = 0) {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;

    ctx.save();
    if (this.type === "diver") {
      // Tia ngắm & vòng báo hiệu trước khi lao cảm tử
      if (this.diverState === "aiming") {
        ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(this.aimX, this.aimY);
        ctx.stroke();
        ctx.setLineDash([]);

        const pulseR = 22 + Math.sin(currentTime * 0.025) * 4;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 1.8;
        ctx.shadowColor = "#f59e0b";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      const blink = this.diverState === "aiming" && Math.floor(currentTime / 80) % 2 === 0;
      ctx.fillStyle = blink ? "#fef08a" : this.hp < this.maxHp ? "#fbbf24" : "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(cx, this.y + this.height);
      ctx.lineTo(this.x + this.width, this.y + 8);
      ctx.lineTo(cx, this.y);
      ctx.lineTo(this.x, this.y + 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#7c2d12";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === "sniper") {
      // Quái bắn tỉa xanh ngọc + vòng tụ năng lượng trước khi bắn
      const charging = this.sniperState === "hover" && this.nextShotAt > currentTime && this.nextShotAt - currentTime <= 340;
      if (charging) {
        const chargeRatio = Math.max(0, (this.nextShotAt - currentTime) / 340);
        ctx.strokeStyle = "#5eead4";
        ctx.lineWidth = 1.8;
        ctx.shadowColor = "#2dd4bf";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 10 + chargeRatio * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = charging ? "#99f6e4" : this.hp < this.maxHp ? "#5eead4" : "#14b8a6";
      ctx.beginPath();
      ctx.moveTo(cx, this.y + this.height);
      ctx.lineTo(this.x + this.width, this.y + 12);
      ctx.lineTo(cx + 10, this.y);
      ctx.lineTo(cx - 10, this.y);
      ctx.lineTo(this.x, this.y + 12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === "zigzag") {
      // Quái tím (hình thoi có cánh)
      ctx.fillStyle = this.hp < this.maxHp ? "#f472b6" : "#a855f7";
      ctx.beginPath();
      ctx.moveTo(cx, this.y + this.height);
      ctx.lineTo(this.x + this.width, cy);
      ctx.lineTo(cx, this.y);
      ctx.lineTo(this.x, cy);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Quái thường màu đỏ cam
      ctx.fillStyle = this.hp < this.maxHp ? "#fb923c" : "#ef4444";
      ctx.beginPath();
      ctx.moveTo(cx, this.y + this.height);
      ctx.lineTo(this.x + this.width, this.y + 6);
      ctx.lineTo(cx, this.y + 14);
      ctx.lineTo(this.x, this.y + 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#fca5a5";
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Đạn của Boss / kẻ địch (hỗ trợ đạn thẳng, đạn cong và đạn bẻ lái đuổi mục tiêu)
class EnemyBullet {
  constructor(x, y, vx, vy, color = "#fb7185", radius = 5, opts = {}) {
    this.radius = radius;
    this.width = radius * 2;
    this.height = radius * 2;
    this.x = x - radius;
    this.y = y - radius;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.homingStrength = opts.homingStrength || 0;
    this.homingUntil = opts.homingUntil || 0;
    this.turnRate = opts.turnRate || 0;
    this.active = true;
  }

  update(dtFactor, currentTime = 0, player = null) {
    if (this.homingStrength > 0 && currentTime < this.homingUntil && player) {
      const cx = this.x + this.radius;
      const cy = this.y + this.radius;
      const px = player.x + player.width / 2;
      const py = player.y + player.height / 2;
      const speed = Math.hypot(this.vx, this.vy) || 1;
      const currentAngle = Math.atan2(this.vy, this.vx);
      const targetAngle = Math.atan2(py - cy, px - cx);
      let diff = targetAngle - currentAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = this.homingStrength * dtFactor;
      const nextAngle = currentAngle + Math.max(-maxTurn, Math.min(maxTurn, diff));
      this.vx = Math.cos(nextAngle) * speed;
      this.vy = Math.sin(nextAngle) * speed;
    } else if (this.turnRate !== 0) {
      const speed = Math.hypot(this.vx, this.vy) || 1;
      const nextAngle = Math.atan2(this.vy, this.vx) + this.turnRate * dtFactor;
      this.vx = Math.cos(nextAngle) * speed;
      this.vy = Math.sin(nextAngle) * speed;
    }

    this.x += this.vx * dtFactor;
    this.y += this.vy * dtFactor;

    if (
      this.y > GAME_CONFIG.CANVAS_HEIGHT + 24 ||
      this.y + this.height < -24 ||
      this.x + this.width < -24 ||
      this.x > GAME_CONFIG.CANVAS_WIDTH + 24
    ) {
      this.active = false;
    }
  }

  draw(ctx) {
    const cx = this.x + this.radius;
    const cy = this.y + this.radius;
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = this.homingStrength > 0 ? 14 : 10;
    ctx.beginPath();
    ctx.arc(cx, cy, this.radius, 0, Math.PI * 2);
    ctx.fill();

    if (this.homingStrength > 0) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, this.radius + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "#fff1f2";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, this.radius * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Chiến hạm Boss xuất hiện mỗi 5 đợt (càng về sau đạn càng hiểm)
class Boss {
  constructor(wave, bossIndex) {
    this.wave = wave;
    this.bossIndex = bossIndex;
    this.width = GAME_CONFIG.BOSS.WIDTH;
    this.height = GAME_CONFIG.BOSS.HEIGHT;
    this.x = (GAME_CONFIG.CANVAS_WIDTH - this.width) / 2;
    this.y = -this.height - 10;
    this.targetY = 62;

    this.state = "entering"; // "entering" | "fighting"
    this.dirX = Math.random() < 0.5 ? -1 : 1;
    this.speedX = GAME_CONFIG.BOSS.SPEED_X + Math.min(1.6, (bossIndex - 1) * 0.35);
    this.hoverPhase = 0;

    this.maxHp = GAME_CONFIG.BOSS.BASE_HP + (bossIndex - 1) * GAME_CONFIG.BOSS.HP_PER_APPEARANCE;
    this.hp = this.maxHp;

    this.scoreValue = GAME_CONFIG.BOSS.SCORE_REWARD + (bossIndex - 1) * GAME_CONFIG.BOSS.SCORE_BONUS_PER_BOSS;
    this.lastShotTime = 0;
    this.shotCounter = 0;
    this.spiralOffset = 0;
    this.hitFlashUntil = 0;
    this.active = true;
  }

  isEnraged() {
    return this.hp <= this.maxHp * 0.5;
  }

  update(currentTime, dtFactor, player, enemyBullets) {
    if (this.state === "entering") {
      this.y += 2.2 * dtFactor;
      if (this.y >= this.targetY) {
        this.y = this.targetY;
        this.state = "fighting";
        this.lastShotTime = currentTime - 300;
      }
      return;
    }

    // Di chuyển ngang dội 2 biên kết hợp lượn nhẹ
    const speedFactor = this.isEnraged() ? 1.25 : 1;
    this.x += this.dirX * this.speedX * speedFactor * dtFactor;
    if (this.x <= 14) {
      this.x = 14;
      this.dirX = 1;
    } else if (this.x + this.width >= GAME_CONFIG.CANVAS_WIDTH - 14) {
      this.x = GAME_CONFIG.CANVAS_WIDTH - this.width - 14;
      this.dirX = -1;
    }

    this.hoverPhase += 0.05 * dtFactor;
    this.y = this.targetY + Math.sin(this.hoverPhase) * 8;

    const baseInterval = Math.max(
      GAME_CONFIG.BOSS.MIN_SHOOT_INTERVAL_MS,
      GAME_CONFIG.BOSS.SHOOT_INTERVAL_MS - (this.bossIndex - 1) * 110
    );
    const shootInterval = this.isEnraged()
      ? Math.max(GAME_CONFIG.BOSS.MIN_SHOOT_INTERVAL_MS, baseInterval * 0.78)
      : baseInterval;

    if (currentTime - this.lastShotTime >= shootInterval) {
      this.firePattern(currentTime, player, enemyBullets);
      this.lastShotTime = currentTime;
    }
  }

  fireAimedSpread(cx, muzzleY, player, enemyBullets, count, spreadStep, speed, color, radius = 5) {
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    const baseAngle = Math.atan2(py - muzzleY, px - cx);
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (i - half) * spreadStep;
      enemyBullets.push(
        new EnemyBullet(cx, muzzleY, Math.cos(angle) * speed, Math.sin(angle) * speed, color, radius)
      );
    }
  }

  fireHomingWingShots(currentTime, muzzleY, player, enemyBullets, speed, homingStrength, durationMs) {
    const wingXs = [this.x + 22, this.x + this.width - 22];
    const px = player.x + player.width / 2;
    const py = player.y + player.height / 2;
    for (const wx of wingXs) {
      const ang = Math.atan2(py - muzzleY, px - wx);
      enemyBullets.push(
        new EnemyBullet(wx, muzzleY - 4, Math.cos(ang) * speed, Math.sin(ang) * speed, "#c084fc", 6, {
          homingStrength,
          homingUntil: currentTime + durationMs
        })
      );
    }
  }

  firePattern(currentTime, player, enemyBullets) {
    this.shotCounter += 1;
    const cx = this.x + this.width / 2;
    const muzzleY = this.y + this.height - 6;
    const bulletSpeed = GAME_CONFIG.BOSS.BULLET_SPEED + Math.min(1.4, (this.bossIndex - 1) * 0.25);

    // Boss 1: giữ nhịp cơ bản để làm quen
    if (this.bossIndex === 1) {
      if (this.isEnraged() && this.shotCounter % 2 === 0) {
        const angles = [-0.46, -0.23, 0, 0.23, 0.46];
        for (const a of angles) {
          enemyBullets.push(
            new EnemyBullet(cx, muzzleY, Math.sin(a) * bulletSpeed, Math.cos(a) * bulletSpeed, "#f97316", 6)
          );
        }
        return;
      }
      if (this.shotCounter % 2 === 1) {
        this.fireAimedSpread(cx, muzzleY, player, enemyBullets, 3, 0.18, bulletSpeed, "#fb7185", 5);
      } else {
        enemyBullets.push(new EnemyBullet(this.x + 22, muzzleY - 4, 0, bulletSpeed * 1.05, "#fb7185", 5));
        enemyBullets.push(
          new EnemyBullet(this.x + this.width - 22, muzzleY - 4, 0, bulletSpeed * 1.05, "#fb7185", 5)
        );
      }
      return;
    }

    // Boss 2: thêm đạn bẻ lái đuổi mục tiêu + chùm nhắm dày hơn
    if (this.bossIndex === 2) {
      if (this.isEnraged() && this.shotCounter % 3 === 0) {
        const angles = [-0.5, -0.25, 0, 0.25, 0.5];
        for (const a of angles) {
          enemyBullets.push(
            new EnemyBullet(cx, muzzleY, Math.sin(a) * bulletSpeed, Math.cos(a) * bulletSpeed, "#f97316", 6, {
              turnRate: a * -0.008
            })
          );
        }
        this.fireAimedSpread(cx, muzzleY, player, enemyBullets, 1, 0, bulletSpeed * 1.12, "#fde047", 5);
        return;
      }
      if (this.shotCounter % 2 === 1) {
        const spreadCount = this.isEnraged() ? 5 : 3;
        this.fireAimedSpread(cx, muzzleY, player, enemyBullets, spreadCount, 0.16, bulletSpeed, "#fb7185", 5);
      } else {
        this.fireHomingWingShots(currentTime, muzzleY, player, enemyBullets, bulletSpeed * 0.9, 0.032, 1000);
      }
      return;
    }

    // Boss 3+: xoay vòng 3 kiểu đạn hiểm (chùm 5 tia nhanh, đạn bẻ lái + 3 tia kẹp, quạt 7 tia lệch góc)
    const phase = this.shotCounter % 3;
    if (phase === 1) {
      this.fireAimedSpread(cx, muzzleY, player, enemyBullets, 5, 0.15, bulletSpeed * 1.06, "#fb7185", 5);
    } else if (phase === 2) {
      this.fireHomingWingShots(
        currentTime,
        muzzleY,
        player,
        enemyBullets,
        bulletSpeed * 0.92,
        Math.min(0.048, 0.032 + (this.bossIndex - 2) * 0.005),
        1150
      );
      this.fireAimedSpread(cx, muzzleY, player, enemyBullets, 3, 0.2, bulletSpeed, "#f97316", 5);
    } else {
      this.spiralOffset = (this.spiralOffset + 0.12) % 0.36;
      const angles = [-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6];
      for (const a of angles) {
        const ang = a + (this.spiralOffset - 0.18);
        enemyBullets.push(
          new EnemyBullet(cx, muzzleY, Math.sin(ang) * bulletSpeed, Math.cos(ang) * bulletSpeed, "#f97316", 5.5)
        );
      }
    }
  }

  hit(currentTime, damage = 1) {
    this.hp -= damage;
    this.hitFlashUntil = currentTime + 70;
    if (this.hp <= 0) {
      this.active = false;
      return true;
    }
    return false;
  }

  draw(ctx, currentTime) {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const isFlashing = currentTime < this.hitFlashUntil;
    const enraged = this.isEnraged();

    ctx.save();

    // Cánh kép chiến hạm Boss
    ctx.fillStyle = isFlashing ? "#fde047" : enraged ? "#991b1b" : "#7e22ce";
    ctx.beginPath();
    ctx.moveTo(this.x, this.y + 18);
    ctx.lineTo(this.x + this.width, this.y + 18);
    ctx.lineTo(this.x + this.width - 14, this.y + this.height - 12);
    ctx.lineTo(cx, this.y + this.height);
    ctx.lineTo(this.x + 14, this.y + this.height - 12);
    ctx.closePath();
    ctx.fill();

    // Giáp thân giữa
    ctx.fillStyle = isFlashing ? "#ffffff" : enraged ? "#ef4444" : "#a855f7";
    ctx.beginPath();
    ctx.moveTo(cx - 26, this.y + 6);
    ctx.lineTo(cx + 26, this.y + 6);
    ctx.lineTo(cx + 34, this.y + this.height - 16);
    ctx.lineTo(cx, this.y + this.height - 2);
    ctx.lineTo(cx - 34, this.y + this.height - 16);
    ctx.closePath();
    ctx.fill();

    // Hai nòng pháo bên cánh
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(this.x + 18, this.y + this.height - 20, 8, 16);
    ctx.fillRect(this.x + this.width - 26, this.y + this.height - 20, 8, 16);

    // Lõi năng lượng ở tâm Boss
    ctx.fillStyle = enraged ? "#fde047" : "#38bdf8";
    ctx.shadowColor = enraged ? "#f97316" : "#38bdf8";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Thanh máu Boss cố định trên đỉnh khung game
    this.drawHealthBar(ctx);
  }

  drawHealthBar(ctx) {
    const barW = 300;
    const barH = 12;
    const barX = (GAME_CONFIG.CANVAS_WIDTH - barW) / 2;
    const barY = 14;
    const ratio = Math.max(0, this.hp / this.maxHp);

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 22);

    ctx.fillStyle = "#fca5a5";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`BOSS #${this.bossIndex} — ĐỢT ${this.wave} (${this.hp}/${this.maxHp})`, GAME_CONFIG.CANVAS_WIDTH / 2, barY + 7);

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY + 11, barW, barH - 4);

    ctx.fillStyle = this.isEnraged() ? "#ef4444" : "#f97316";
    ctx.fillRect(barX, barY + 11, barW * ratio, barH - 4);
    ctx.restore();
  }
}

// Vật phẩm rơi (Power-up): Hồi máu, Nâng cấp đạn, Khiên bảo vệ
class PowerUp {
  constructor(x, y, type) {
    this.width = GAME_CONFIG.POWERUP.SIZE;
    this.height = GAME_CONFIG.POWERUP.SIZE;
    this.x = Math.max(10, Math.min(GAME_CONFIG.CANVAS_WIDTH - this.width - 10, x - this.width / 2));
    this.y = y - this.height / 2;
    this.type = type; // "heal" | "weapon" | "shield"
    this.speedY = GAME_CONFIG.POWERUP.SPEED_Y;
    this.pulse = 0;
    this.active = true;
  }

  update(dtFactor, player = null) {
    this.y += this.speedY * dtFactor;
    this.pulse += 0.1 * dtFactor;

    if (player && player.magnetRadius > 0) {
      const px = player.x + player.width / 2;
      const py = player.y + player.height / 2;
      const cx = this.x + this.width / 2;
      const cy = this.y + this.height / 2;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist <= player.magnetRadius) {
        const pull = 5.5 * dtFactor;
        this.x += (dx / dist) * pull;
        this.y += (dy / dist) * pull;
      }
    }

    if (this.y > GAME_CONFIG.CANVAS_HEIGHT + 24) {
      this.active = false;
    }
  }

  draw(ctx) {
    const cx = this.x + this.width / 2;
    const cy = this.y + this.height / 2;
    const radius = this.width / 2 + Math.sin(this.pulse) * 1.5;

    let color = "#22c55e";
    let label = "+";
    if (this.type === "weapon") {
      color = "#facc15";
      label = "W";
    } else if (this.type === "shield") {
      color = "#22d3ee";
      label = "S";
    }

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, cy + 1);
    ctx.restore();
  }
}

// Chữ nổi phản hồi ngắn (ví dụ: +10, +1 MÁU, ĐẠN 3 TIA)
class FloatingText {
  constructor(x, y, text, color = "#ffffff") {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.alpha = 1;
  }

  update(dtFactor) {
    this.y -= 0.9 * dtFactor;
    this.alpha -= 0.022 * dtFactor;
  }

  draw(ctx) {
    if (this.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    ctx.font = "bold 13px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

// Hạt hiệu ứng nổ khi bắn trúng quái
class ExplosionParticle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 3.5;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = 2 + Math.random() * 3;
    this.alpha = 1;
    this.color = color;
  }

  update(dtFactor) {
    this.x += this.vx * dtFactor;
    this.y += this.vy * dtFactor;
    this.alpha -= 0.03 * dtFactor;
  }

  draw(ctx) {
    if (this.alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
