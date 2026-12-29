import { PASTEL_PALETTE, applyStorybookStroke } from './palette.js';

/**
 * 장애물, 보너스 주머니, 경량 파티클 시스템
 * - 입체 불고리 (사자가 고리 '사이'를 통과하도록 뒷고리/앞고리 레이어 분리 + 일렁이는 불꽃)
 * - 작은 불고리 중앙 반짝이는 황금 보너스 주머니
 * - 장식 무늬가 들어간 테라코타 파스텔 불항아리 + 살아 움직이는 불길
 * - 착지 먼지 & 통과 스파클 파티클
 */

/**
 * 불고리 뒷쪽 반원 + 천장 줄 + (소형 고리일 경우) 중앙 황금 보너스 주머니를 그립니다.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   screenX: number,
 *   centerY: number,
 *   radiusX: number,
 *   radiusY: number,
 *   rimThickness: number,
 *   hasMoneyBag?: boolean,
 *   moneyBagCollected?: boolean,
 *   ceilingY?: number,
 * }} ring
 * @param {number} time
 */
export function drawFlamingHoopBack(ctx, ring, time) {
  const { screenX: sx, centerY, radiusX, radiusY, ceilingY = 44 } = ring;

  ctx.save();
  // 천장 연결 줄 + 황금 고리 걸쇠
  applyStorybookStroke(ctx, 2.2, PASTEL_PALETTE.INK_SOFT);
  ctx.beginPath();
  ctx.moveTo(sx, ceilingY);
  ctx.lineTo(sx, centerY - radiusY - 6);
  ctx.stroke();

  ctx.fillStyle = PASTEL_PALETTE.HOOP_METAL;
  ctx.beginPath();
  ctx.arc(sx, centerY - radiusY - 6, 4.5, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 1.8);
  ctx.stroke();

  // 뒷쪽 반원 (PI/2 -> 3PI/2)
  drawHoopArcWithFlames(ctx, ring, time, Math.PI * 0.5, Math.PI * 1.5, 'back');

  // 작은 불고리 중앙 황금 보너스 주머니
  if (ring.hasMoneyBag && !ring.moneyBagCollected) {
    drawBonusPouch(ctx, sx, centerY - 4, time);
  }
  ctx.restore();
}

/**
 * 불고리 앞쪽 반원을 캐릭터 위에 겹쳐 그려 입체 통과감을 만듭니다.
 */
export function drawFlamingHoopFront(ctx, ring, time) {
  ctx.save();
  drawHoopArcWithFlames(ctx, ring, time, -Math.PI * 0.5, Math.PI * 0.5, 'front');
  ctx.restore();
}

function drawHoopArcWithFlames(ctx, ring, time, startAngle, endAngle, side) {
  const { screenX: sx, centerY, radiusX, radiusY, rimThickness } = ring;
  const pulse = Math.sin(time * 14 + sx * 0.03) * 1.4;

  // 부드러운 따뜻한 광채
  ctx.strokeStyle = PASTEL_PALETTE.FIRE_GLOW;
  ctx.lineWidth = rimThickness + 12 + pulse;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(sx, centerY, radiusX, radiusY, 0, startAngle, endAngle);
  ctx.stroke();

  // 불고리 금속 뼈대 외곽선
  applyStorybookStroke(ctx, rimThickness + 4.5, PASTEL_PALETTE.INK);
  ctx.beginPath();
  ctx.ellipse(sx, centerY, radiusX, radiusY, 0, startAngle, endAngle);
  ctx.stroke();

  // 일렁이는 불꽃 혀 (바깥쪽 둘레 따라 배치)
  const flameCount = side === 'front' ? 11 : 10;
  for (let i = 0; i <= flameCount; i += 1) {
    const t = i / flameCount;
    const angle = startAngle + (endAngle - startAngle) * t;
    const fx = sx + Math.cos(angle) * radiusX;
    const fy = centerY + Math.sin(angle) * radiusY;
    const flicker = Math.sin(time * 16 + i * 1.7 + sx * 0.05) * 4;
    const flameH = 11 + (i % 3) * 3.2 + flicker;
    const leanX = Math.cos(angle) * 4 + Math.sin(time * 10 + i) * 2;

    // 바깥 코랄-오렌지 불꽃
    ctx.fillStyle = PASTEL_PALETTE.FIRE_OUTER;
    ctx.beginPath();
    ctx.moveTo(fx - 5.5, fy + 2);
    ctx.quadraticCurveTo(fx - 4, fy - flameH * 0.6, fx + leanX, fy - flameH);
    ctx.quadraticCurveTo(fx + 5, fy - flameH * 0.5, fx + 5.5, fy + 2);
    ctx.closePath();
    ctx.fill();

    // 안쪽 골드 불꽃
    ctx.fillStyle = PASTEL_PALETTE.FIRE_MID;
    ctx.beginPath();
    ctx.moveTo(fx - 3.2, fy + 1);
    ctx.quadraticCurveTo(fx, fy - flameH * 0.65, fx + leanX * 0.6, fy - flameH * 0.72);
    ctx.quadraticCurveTo(fx + 2.8, fy - flameH * 0.35, fx + 3.2, fy + 1);
    ctx.closePath();
    ctx.fill();
  }

  // 주 불꽃 링 (외곽 → 중간 → 밝은 코어)
  ctx.strokeStyle = PASTEL_PALETTE.FIRE_OUTER;
  ctx.lineWidth = rimThickness + 0.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(sx, centerY, radiusX, radiusY, 0, startAngle, endAngle);
  ctx.stroke();

  ctx.strokeStyle = PASTEL_PALETTE.FIRE_MID;
  ctx.lineWidth = rimThickness * 0.66;
  ctx.beginPath();
  ctx.ellipse(sx, centerY, radiusX, radiusY, 0, startAngle, endAngle);
  ctx.stroke();

  ctx.strokeStyle = PASTEL_PALETTE.FIRE_CORE;
  ctx.lineWidth = Math.max(2.6, rimThickness * 0.28);
  ctx.beginPath();
  ctx.ellipse(sx, centerY, radiusX, radiusY, 0, startAngle, endAngle);
  ctx.stroke();
}

/**
 * 작은 불고리 중앙 반짝이는 황금 보너스 주머니
 */
export function drawBonusPouch(ctx, cx, cy, time) {
  const bob = Math.sin(time * 5.2) * 3;
  const y = cy + bob;

  ctx.save();

  // 매달림 리본 끈
  applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK_SOFT);
  ctx.beginPath();
  ctx.moveTo(cx, y - 24);
  ctx.lineTo(cx, y - 12);
  ctx.stroke();

  // 부드러운 황금 후광
  ctx.fillStyle = 'rgba(255, 224, 120, 0.32)';
  ctx.beginPath();
  ctx.arc(cx, y + 3, 21 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
  ctx.fill();

  // 주머니 윗부분 프릴 입구
  ctx.fillStyle = PASTEL_PALETTE.POUCH_GOLD;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y - 15);
  ctx.lineTo(cx + 7, y - 15);
  ctx.lineTo(cx + 4.5, y - 7);
  ctx.lineTo(cx - 4.5, y - 7);
  ctx.closePath();
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();

  // 볼록한 황금 주머니 몸통
  const pouchGrad = ctx.createRadialGradient(cx - 4, y - 1, 2, cx, y + 4, 16);
  pouchGrad.addColorStop(0, '#FFF8CC');
  pouchGrad.addColorStop(0.55, PASTEL_PALETTE.POUCH_GOLD);
  pouchGrad.addColorStop(1, PASTEL_PALETTE.POUCH_GOLD_DEEP);
  ctx.fillStyle = pouchGrad;
  ctx.beginPath();
  ctx.ellipse(cx, y + 4, 14.5, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 2.2);
  ctx.stroke();

  // 주머니 허리 코랄 리본 매듭
  ctx.fillStyle = PASTEL_PALETTE.POUCH_RIBBON;
  ctx.beginPath();
  ctx.roundRect(cx - 6.5, y - 9.5, 13, 4.2, 2);
  ctx.fill();
  applyStorybookStroke(ctx, 1.5);
  ctx.stroke();

  // 중앙 반짝이는 별 엠블럼 (영문 '$' 대신 동화풍 별 문양)
  drawSparkleStar(ctx, cx, y + 4.5, 6.2, '#FFFDF4', PASTEL_PALETTE.INK);

  // 주위 반짝임 별 2개
  const twinkle1 = 0.55 + 0.45 * Math.sin(time * 8);
  const twinkle2 = 0.55 + 0.45 * Math.cos(time * 7 + 1.4);
  drawSparkleDiamond(ctx, cx - 16, y - 6, 4.2 * twinkle1, '#FFFDF4');
  drawSparkleDiamond(ctx, cx + 16, y + 10, 3.8 * twinkle2, '#FFF6B3');

  ctx.restore();
}

/**
 * 장식 무늬가 들어간 테라코타 파스텔 불항아리와 살아 움직이는 불길
 */
export function drawFirePot(ctx, cx, baseY, time, seed = 0) {
  ctx.save();

  // 바닥 그림자
  ctx.fillStyle = PASTEL_PALETTE.SHADOW_SOFT;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 3, 25, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 살아 움직이는 다층 불길
  const swayA = Math.sin(time * 13 + seed) * 3.5;
  const swayB = Math.cos(time * 17 + seed * 1.3) * 3;
  const hMain = 33 + Math.sin(time * 15 + seed) * 4.5;

  // 따뜻한 불꽃 후광
  ctx.fillStyle = PASTEL_PALETTE.FIRE_GLOW;
  ctx.beginPath();
  ctx.arc(cx, baseY - 38, 25 + Math.sin(time * 10 + seed) * 2, 0, Math.PI * 2);
  ctx.fill();

  // 좌우 보조 불꽃
  drawFlameTongue(ctx, cx - 10, baseY - 26, 9, hMain * 0.68, swayB - 3, PASTEL_PALETTE.FIRE_OUTER);
  drawFlameTongue(ctx, cx + 10, baseY - 26, 9, hMain * 0.72, swayA + 3, PASTEL_PALETTE.FIRE_OUTER);

  // 메인 3단 불꽃
  drawFlameTongue(ctx, cx, baseY - 25, 16, hMain, swayA, PASTEL_PALETTE.FIRE_OUTER, true);
  drawFlameTongue(ctx, cx, baseY - 25, 11, hMain * 0.76, swayA * 0.7, PASTEL_PALETTE.FIRE_MID);
  drawFlameTongue(ctx, cx, baseY - 25, 5.8, hMain * 0.48, swayB * 0.4, PASTEL_PALETTE.FIRE_CORE);

  // 항아리 양옆 손잡이 고리
  applyStorybookStroke(ctx, 3.4, PASTEL_PALETTE.POT_TERRACOTTA_SHADE);
  ctx.beginPath();
  ctx.arc(cx - 18, baseY - 17, 5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 18, baseY - 17, 5, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // 테라코타 항아리 본체 (둥글고 입체적인 도자기 실루엣)
  const potGrad = ctx.createLinearGradient(cx - 20, baseY - 28, cx + 20, baseY);
  potGrad.addColorStop(0, '#F3A486');
  potGrad.addColorStop(0.55, PASTEL_PALETTE.POT_TERRACOTTA);
  potGrad.addColorStop(1, PASTEL_PALETTE.POT_TERRACOTTA_SHADE);

  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY - 26);
  ctx.bezierCurveTo(cx - 23, baseY - 14, cx - 18, baseY - 2, cx - 13, baseY);
  ctx.lineTo(cx + 13, baseY);
  ctx.bezierCurveTo(cx + 18, baseY - 2, cx + 23, baseY - 14, cx + 18, baseY - 26);
  ctx.closePath();
  ctx.fill();

  // 파스텔 민트 장식 띠 + 크림 지그재그 도트 무늬
  ctx.fillStyle = PASTEL_PALETTE.POT_MINT;
  ctx.fillRect(cx - 17, baseY - 17, 34, 7.5);

  ctx.fillStyle = PASTEL_PALETTE.POT_CREAM;
  for (let dx = -12; dx <= 12; dx += 8) {
    ctx.beginPath();
    ctx.arc(cx + dx, baseY - 13.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 도자기 하이라이트 광택
  ctx.fillStyle = 'rgba(255, 250, 238, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 9, baseY - 12, 3.2, 8.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // 항아리 외곽선
  applyStorybookStroke(ctx, 2.2);
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY - 26);
  ctx.bezierCurveTo(cx - 23, baseY - 14, cx - 18, baseY - 2, cx - 13, baseY);
  ctx.lineTo(cx + 13, baseY);
  ctx.bezierCurveTo(cx + 18, baseY - 2, cx + 23, baseY - 14, cx + 18, baseY - 26);
  ctx.closePath();
  ctx.stroke();

  // 상단 크림·골드 테두리 림
  ctx.fillStyle = PASTEL_PALETTE.POT_GOLD;
  ctx.beginPath();
  ctx.roundRect(cx - 21, baseY - 30, 42, 6.5, 3.5);
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();

  ctx.restore();
}

function drawFlameTongue(ctx, cx, baseY, halfW, h, sway, fill, stroke = false) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.bezierCurveTo(cx - halfW * 0.9, baseY - h * 0.45, cx - halfW * 0.25 + sway * 0.5, baseY - h * 0.78, cx + sway, baseY - h);
  ctx.bezierCurveTo(cx + halfW * 0.25 + sway * 0.5, baseY - h * 0.78, cx + halfW * 0.9, baseY - h * 0.45, cx + halfW, baseY);
  ctx.closePath();
  ctx.fill();

  if (stroke) {
    applyStorybookStroke(ctx, 1.8, PASTEL_PALETTE.INK_SOFT);
    ctx.stroke();
  }
}

function drawSparkleStar(ctx, cx, cy, r, fill, strokeColor) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.44;
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (strokeColor) {
    applyStorybookStroke(ctx, 1.3, strokeColor);
    ctx.stroke();
  }
}

function drawSparkleDiamond(ctx, cx, cy, r, fill) {
  if (r <= 0.4) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
}

/**
 * 경량 60fps 파티클 시스템 (착지 먼지 구름 + 고리 통과/보너스 스파클 별)
 */
export class ParticleSystem {
  constructor(maxParticles = 90) {
    this._max = maxParticles;
    this._items = [];
  }

  clear() {
    this._items.length = 0;
  }

  /**
   * 착지·도약 시 발밑 부드러운 모래 먼지 구름 생성
   */
  emitLandingDust(worldX, y, count = 6) {
    for (let i = 0; i < count; i += 1) {
      const spread = (i / Math.max(1, count - 1)) - 0.5;
      this._push({
        type: 'dust',
        worldX: worldX + spread * 34,
        y: y - 2,
        vx: spread * 110 + (Math.sin(i * 11) * 16),
        vy: -28 - (i % 3) * 14,
        radius: 5.5 + (i % 3) * 2.2,
        life: 0.42 + (i % 2) * 0.12,
        maxLife: 0.54,
        color: i % 2 === 0 ? PASTEL_PALETTE.DUST_CREAM : PASTEL_PALETTE.SAND_TOP,
      });
    }
  }

  /**
   * 불고리 통과·보너스 주머니 획득 시 파스텔 스파클 별 폭죽
   */
  emitSparkles(worldX, y, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + 0.2;
      const speed = 55 + (i % 3) * 38;
      this._push({
        type: 'sparkle',
        worldX,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        radius: 4.5 + (i % 3) * 1.6,
        life: 0.52 + (i % 3) * 0.1,
        maxLife: 0.72,
        color: PASTEL_PALETTE.SPARKLE_COLORS[i % PASTEL_PALETTE.SPARKLE_COLORS.length],
        spin: (i % 2 === 0 ? 1 : -1) * 5,
        angle: i * 0.6,
      });
    }
  }

  _push(particle) {
    if (this._items.length >= this._max) {
      this._items.shift();
    }
    this._items.push(particle);
  }

  update(dt) {
    for (let i = this._items.length - 1; i >= 0; i -= 1) {
      const p = this._items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._items.splice(i, 1);
        continue;
      }
      p.worldX += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'dust') {
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.radius += dt * 10;
      } else {
        p.vy += 120 * dt;
        p.angle += p.spin * dt;
      }
    }
  }

  render(ctx, cameraX = 0) {
    if (this._items.length === 0) return;

    ctx.save();
    for (const p of this._items) {
      const sx = p.worldX - cameraX;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;

      if (p.type === 'dust') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(sx, p.y);
        ctx.rotate(p.angle);
        drawSparkleStar(ctx, 0, 0, p.radius, p.color, PASTEL_PALETTE.INK_SOFT);
        ctx.restore();
      }
    }
    ctx.restore();
  }
}
