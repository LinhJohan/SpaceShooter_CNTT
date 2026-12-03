// Hệ thống hiệu ứng hình ảnh phong cách Nova Drift & kỹ năng chủ động (tách file cho gọn)
class NovaExplosionSystem {
  constructor() {
    this.reset();
  }

  reset() {
    this.fireballs = [];
    this.rings = [];
    this.sparks = [];
    this.pendingFireballs = [];
    this.screenFlashAlpha = 0;
  }

  spawnFireball(x, y, maxRadius = 28, durationMs = 220, color = "#f97316") {
    this.fireballs.push({
      x,
      y,
      maxRadius,
      durationMs,
      elapsed: 0,
      color
    });
  }

  spawnRing(x, y, maxRadius = 46, color = "#38bdf8", durationMs = 300, lineWidth = 2.6) {
    this.rings.push({
      x,
      y,
      maxRadius,
      color,
      durationMs,
      lineWidth,
      elapsed: 0
    });
  }

  spawnSparks(x, y, color = "#f97316", count = 14, speedMin = 1.8, speedMax = 6.2, drag = 4.6) {
    const palette = [color, "#fde047", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        length: 7 + Math.random() * 9,
        color: palette[i % palette.length],
        elapsed: 0,
        durationMs: 260 + Math.random() * 200,
        drag
      });
    }
  }

  spawnHitSpark(x, y, color = "#fde047", count = 5) {
    this.spawnSparks(x, y, color, count, 1.4, 3.8, 6.2);
  }

  spawnEnemyDeath(x, y, color = "#f97316", isBig = false) {
    this.spawnFireball(x, y, isBig ? 42 : 24, isBig ? 250 : 185, color);
    this.spawnRing(x, y, isBig ? 68 : 42, color, isBig ? 340 : 250, isBig ? 3 : 2.2);
    this.spawnSparks(x, y, color, isBig ? 22 : 12, 1.8, isBig ? 6.8 : 5.2, 4.5);
  }

  spawnAoEBlast(x, y, radius = 80, color = "#fb923c") {
    this.spawnFireball(x, y, radius * 0.72, 240, color);
    this.spawnRing(x, y, radius, "#fde047", 300, 3);
    this.spawnRing(x, y, radius * 0.65, color, 220, 2);
    this.spawnSparks(x, y, color, 18, 2.2, 6.6, 4.2);
  }

  spawnBossDeath(x, y) {
    this.screenFlashAlpha = 0.42;
    this.spawnFireball(x, y, 74, 320, "#f97316");
    this.spawnRing(x, y, 130, "#fde047", 440, 4);
    this.spawnRing(x, y, 92, "#f43f5e", 340, 3);
    this.spawnSparks(x, y, "#f97316", 34, 2.5, 8.8, 3.6);

    for (let i = 1; i <= 5; i++) {
      this.pendingFireballs.push({
        delayLeftMs: i * 95,
        x: x + (Math.random() - 0.5) * 76,
        y: y + (Math.random() - 0.5) * 48,
        maxRadius: 34 + Math.random() * 24,
        color: i % 2 === 0 ? "#fde047" : "#f97316"
      });
    }
  }

  update(dtMs, dtFactor) {
    const dtSec = dtMs / 1000;

    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dtSec * 1.65);
    }

    for (const pf of this.pendingFireballs) {
      pf.delayLeftMs -= dtMs;
      if (pf.delayLeftMs <= 0) {
        this.spawnFireball(pf.x, pf.y, pf.maxRadius, 210, pf.color);
        this.spawnRing(pf.x, pf.y, pf.maxRadius * 1.35, pf.color, 260, 2.2);
        this.spawnSparks(pf.x, pf.y, pf.color, 10, 1.5, 5.2, 4.5);
      }
    }
    this.pendingFireballs = this.pendingFireballs.filter((pf) => pf.delayLeftMs > 0);

    for (const fb of this.fireballs) fb.elapsed += dtMs;
    this.fireballs = this.fireballs.filter((fb) => fb.elapsed < fb.durationMs);

    for (const r of this.rings) r.elapsed += dtMs;
    this.rings = this.rings.filter((r) => r.elapsed < r.durationMs);

    for (const sp of this.sparks) {
      sp.elapsed += dtMs;
      const damp = Math.exp(-sp.drag * dtSec);
      sp.vx *= damp;
      sp.vy *= damp;
      sp.x += sp.vx * dtFactor;
      sp.y += sp.vy * dtFactor;
    }
    this.sparks = this.sparks.filter((sp) => sp.elapsed < sp.durationMs);
  }

  draw(ctx) {
    ctx.save();
    for (const fb of this.fireballs) {
      const t = Math.min(1, fb.elapsed / fb.durationMs);
      const r = fb.maxRadius * (0.3 + 0.7 * (1 - Math.pow(1 - t, 2)));
      const alpha = Math.max(0, 1 - t);
      const grad = ctx.createRadialGradient(fb.x, fb.y, 0, fb.x, fb.y, r);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(253, 224, 71, ${(0.78 * alpha).toFixed(3)})`);
      grad.addColorStop(1, "rgba(249, 115, 22, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ring of this.rings) {
      const t = Math.min(1, ring.elapsed / ring.durationMs);
      const ease = 1 - Math.pow(1 - t, 2);
      const r = 6 + (ring.maxRadius - 6) * ease;
      ctx.globalAlpha = Math.max(0, 0.85 * (1 - t));
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = Math.max(0.8, ring.lineWidth * (1 - t * 0.55));
      ctx.shadowColor = ring.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.shadowBlur = 0;
    for (const sp of this.sparks) {
      const t = Math.min(1, sp.elapsed / sp.durationMs);
      const ang = Math.atan2(sp.vy, sp.vx);
      const len = sp.length * (1 - t * 0.45);
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 2.2 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - Math.cos(ang) * len, sp.y - Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawScreenOverlay(ctx, playerHp, _playerMaxHp, simTime) {
    const W = GAME_CONFIG.CANVAS_WIDTH;
    const H = GAME_CONFIG.CANVAS_HEIGHT;

    if (playerHp === 1) {
      const pulse = 0.22 + 0.14 * Math.sin(simTime * 0.008);
      ctx.save();
      const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, H * 0.68);
      grad.addColorStop(0, "rgba(220, 38, 38, 0)");
      grad.addColorStop(1, `rgba(220, 38, 38, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    if (this.screenFlashAlpha > 0.005) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${this.screenFlashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
}

// Đạn cầu lửa nổ lan cho thẻ Bom Lửa
class FireBombProjectile {
  constructor(x, y, vx, vy, radius, damage) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.damage = damage;
    this.width = 16;
    this.height = 16;
    this.traveled = 0;
    this.maxTravel = 340;
    this.active = true;
  }

  update(dtFactor) {
    const dx = this.vx * dtFactor;
    const dy = this.vy * dtFactor;
    this.x += dx;
    this.y += dy;
    this.traveled += Math.hypot(dx, dy);

    if (
      this.traveled >= this.maxTravel ||
      this.y < -20 ||
      this.x < -20 ||
      this.x > GAME_CONFIG.CANVAS_WIDTH + 20
    ) {
      this.explodedByRange = true;
      this.active = false;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = "#fb923c";
    ctx.shadowColor = "#f97316";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(this.x, this.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Hiệu ứng tia sét răng cưa cho thẻ Sốc Điện
class LightningArcEffect {
  constructor(segments, durationMs = 220) {
    this.durationMs = durationMs;
    this.elapsed = 0;
    this.polylines = segments.map((seg) => this.buildJaggedPath(seg.x1, seg.y1, seg.x2, seg.y2));
  }

  buildJaggedPath(x1, y1, x2, y2) {
    const pts = [{ x: x1, y: y1 }];
    const steps = 6;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const jitter = (Math.random() - 0.5) * 18;
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  update(dtMs) {
    this.elapsed += dtMs;
  }

  isAlive() {
    return this.elapsed < this.durationMs;
  }

  draw(ctx) {
    const alpha = Math.max(0, 1 - this.elapsed / this.durationMs);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const pts of this.polylines) {
      if (pts.length < 2) continue;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#38bdf8";
      ctx.shadowColor = "#c084fc";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }
}

// Hiệu ứng tia bắn tỉa tức thì + vòng khóa mục tiêu
class SniperBeamEffect {
  constructor(x1, y1, x2, y2, durationMs = 240) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.durationMs = durationMs;
    this.elapsed = 0;
  }

  update(dtMs) {
    this.elapsed += dtMs;
  }

  isAlive() {
    return this.elapsed < this.durationMs;
  }

  draw(ctx) {
    const t = Math.min(1, this.elapsed / this.durationMs);
    const alpha = Math.max(0, 1 - t);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#f43f5e";
    ctx.shadowColor = "#fb7185";
    ctx.shadowBlur = 14;
    ctx.lineWidth = 4.5 * (1 - t * 0.5);
    ctx.beginPath();
    ctx.moveTo(this.x1, this.y1);
    ctx.lineTo(this.x2, this.y2);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6 * (1 - t * 0.5);
    ctx.stroke();

    const reticleR = 20 * (1 - t * 0.5);
    ctx.strokeStyle = "#fda4af";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(this.x2, this.y2, reticleR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
