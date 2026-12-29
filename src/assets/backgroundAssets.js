import { PASTEL_PALETTE, applyStorybookStroke } from './palette.js';

/**
 * 3단 패럴랙스 파스텔 서커스 무대 배경 렌더러
 * - 원경: 맑은 파스텔 하늘, 뭉게구름, 원거리 서커스 텐트, 크림·코랄 천막 캐노피, 삼각 깃발 가랜드
 * - 중경: 아치형 밝은 관중석과 손을 흔드는 파스텔 관중들
 * - 근경: 장식 펜스, 따뜻한 모래 링, 10m 단위 나무·파스텔 거리 표지판, 100m 도착 시상대
 */

const CLOUDS = Object.freeze([
  { x: 110, y: 116, scale: 1.0 },
  { x: 380, y: 98, scale: 0.85 },
  { x: 670, y: 122, scale: 1.1 },
  { x: 910, y: 104, scale: 0.78 },
]);

/**
 * 전체 3단 패럴랙스 배경을 그립니다.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   width: number,
 *   height: number,
 *   groundY: number,
 *   cameraX: number,
 *   time: number,
 *   celebrating?: boolean,
 *   pixelsPerMeter?: number,
 *   totalMeters?: number,
 *   markerStepMeters?: number,
 *   podiumWidth?: number,
 *   podiumHeight?: number,
 *   showMarkers?: boolean,
 *   showPodium?: boolean,
 * }} opts
 */
export function drawCircusBackground(ctx, opts) {
  const {
    width,
    height,
    groundY,
    cameraX,
    time,
    celebrating = false,
    pixelsPerMeter = 64,
    totalMeters = 100,
    markerStepMeters = 10,
    podiumWidth = 116,
    podiumHeight = 46,
    showMarkers = true,
    showPodium = true,
  } = opts;

  ctx.save();
  drawFarSkyAndTents(ctx, width, groundY, cameraX, time);
  drawMidAudienceStands(ctx, width, groundY, cameraX, time, celebrating);
  drawNearFenceAndArena(ctx, width, height, groundY, cameraX);
  drawTopCanopyAndGarland(ctx, width, cameraX, time);

  if (showMarkers) {
    drawDistanceMarkers(ctx, width, groundY, cameraX, pixelsPerMeter, totalMeters, markerStepMeters);
  }
  if (showPodium) {
    drawFinishPodium(ctx, width, groundY, cameraX, totalMeters * pixelsPerMeter, podiumWidth, podiumHeight, time);
  }
  ctx.restore();
}

/**
 * 원경: 파스텔 하늘 + 구름 + 멀리 보이는 파스텔 서커스 천막 실루엣
 */
export function drawFarSkyAndTents(ctx, width, groundY, cameraX, time) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  skyGrad.addColorStop(0, PASTEL_PALETTE.SKY_TOP);
  skyGrad.addColorStop(0.55, PASTEL_PALETTE.SKY_MID);
  skyGrad.addColorStop(1, PASTEL_PALETTE.SKY_HORIZON);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, groundY);

  // 부드러운 햇살 빛기둥 (따뜻한 낮 서커스 축제 분위기)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 251, 234, 0.28)';
  const swayA = Math.sin(time * 0.45) * 45;
  const swayB = Math.cos(time * 0.38) * 52;
  drawSunbeam(ctx, width * 0.22, 0, width * 0.28 + swayA, groundY, 130);
  drawSunbeam(ctx, width * 0.78, 0, width * 0.71 + swayB, groundY, 145);
  ctx.restore();

  // 뭉게구름 (0.08x 패럴랙스)
  const cloudWrap = width + 220;
  for (const c of CLOUDS) {
    const rawX = (c.x - cameraX * 0.08 - time * 5) % cloudWrap;
    const x = rawX < -120 ? rawX + cloudWrap : rawX;
    drawCloud(ctx, x, c.y, c.scale);
  }

  // 원거리 파스텔 빅탑 천막들 (0.14x 패럴랙스)
  const tentStep = 280;
  const startTent = Math.floor((cameraX * 0.14) / tentStep) * tentStep - tentStep;
  const tentColors = [
    PASTEL_PALETTE.FAR_TENT_PINK,
    PASTEL_PALETTE.FAR_TENT_SKY,
    PASTEL_PALETTE.FAR_TENT_LAVENDER,
  ];
  for (let wx = startTent; wx < cameraX * 0.14 + width + tentStep; wx += tentStep) {
    const idx = Math.abs(Math.round(wx / tentStep));
    const sx = wx - cameraX * 0.14;
    const baseY = groundY - 148;
    const peakH = 68 + (idx % 2) * 18;
    drawDistantBigTop(ctx, sx, baseY, 170, peakH, tentColors[idx % tentColors.length], time + idx);
  }
}

function drawSunbeam(ctx, topX, topY, bottomX, bottomY, spread) {
  ctx.beginPath();
  ctx.moveTo(topX - 24, topY);
  ctx.lineTo(topX + 24, topY);
  ctx.lineTo(bottomX + spread, bottomY);
  ctx.lineTo(bottomX - spread, bottomY);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 부드러운 그림자 하단
  ctx.fillStyle = PASTEL_PALETTE.CLOUD_SHADE;
  ctx.beginPath();
  ctx.ellipse(0, 8, 46, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // 몽글몽글 구름 몸통
  ctx.fillStyle = PASTEL_PALETTE.CLOUD_FILL;
  ctx.beginPath();
  ctx.arc(-24, 2, 18, 0, Math.PI * 2);
  ctx.arc(-4, -8, 24, 0, Math.PI * 2);
  ctx.arc(21, -2, 19, 0, Math.PI * 2);
  ctx.arc(34, 6, 12, 0, Math.PI * 2);
  ctx.arc(-36, 7, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDistantBigTop(ctx, cx, baseY, w, h, color, phase) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, baseY);
  ctx.quadraticCurveTo(cx - w * 0.18, baseY - h * 0.35, cx, baseY - h);
  ctx.quadraticCurveTo(cx + w * 0.18, baseY - h * 0.35, cx + w * 0.5, baseY);
  ctx.closePath();
  ctx.fill();

  // 줄무늬 톤
  ctx.fillStyle = 'rgba(255, 253, 246, 0.55)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.16, baseY);
  ctx.lineTo(cx, baseY - h);
  ctx.lineTo(cx + w * 0.16, baseY);
  ctx.closePath();
  ctx.fill();

  // 꼭대기 깃발
  const wave = Math.sin(phase * 3.5) * 3;
  ctx.strokeStyle = 'rgba(130, 96, 76, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.lineTo(cx, baseY - h - 18);
  ctx.stroke();

  ctx.fillStyle = PASTEL_PALETTE.TENT_CORAL;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h - 18);
  ctx.lineTo(cx + 16, baseY - h - 13 + wave);
  ctx.lineTo(cx, baseY - h - 8);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * 상단 크림·코랄 줄무늬 천막 캐노피 + 파스텔 삼각 깃발 가랜드
 */
export function drawTopCanopyAndGarland(ctx, width, cameraX, time) {
  const stripeW = 60;
  const offset = -(cameraX * 0.22) % (stripeW * 2);

  // 캐노피 줄무늬와 부채꼴 드레이프
  for (let x = offset - stripeW * 2; x < width + stripeW * 2; x += stripeW) {
    const idx = Math.round((x - offset) / stripeW);
    const isCoral = Math.abs(idx) % 2 === 0;
    const fill = isCoral ? PASTEL_PALETTE.TENT_CORAL : PASTEL_PALETTE.TENT_CREAM;
    const shade = isCoral ? PASTEL_PALETTE.TENT_CORAL_SHADE : PASTEL_PALETTE.TENT_CREAM_SHADE;

    const grad = ctx.createLinearGradient(x, 0, x, 58);
    grad.addColorStop(0, fill);
    grad.addColorStop(1, shade);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + stripeW, 0);
    ctx.lineTo(x + stripeW, 42);
    ctx.arc(x + stripeW * 0.5, 42, stripeW * 0.5, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();

    // 스캘럽 따뜻한 테두리
    applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK_SOFT);
    ctx.beginPath();
    ctx.arc(x + stripeW * 0.5, 42, stripeW * 0.5, 0, Math.PI, false);
    ctx.stroke();

    // 작은 골드 술(태슬) 포인트
    ctx.fillStyle = PASTEL_PALETTE.TENT_GOLD;
    ctx.beginPath();
    ctx.arc(x + stripeW * 0.5, 42 + stripeW * 0.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // 상단 골드 리본 밴드
  ctx.fillStyle = PASTEL_PALETTE.TENT_GOLD;
  ctx.fillRect(0, 34, width, 6);
  ctx.fillStyle = PASTEL_PALETTE.HIGHLIGHT_CREAM;
  ctx.fillRect(0, 34, width, 2);

  // 파스텔 삼각 깃발 가랜드 (스웨그 곡선 2단)
  const swagSpan = 240;
  const swagOffset = -(cameraX * 0.28) % swagSpan;
  for (let startX = swagOffset - swagSpan; startX < width + swagSpan; startX += swagSpan) {
    drawBuntingSwag(ctx, startX, 56, startX + swagSpan, 56, 30, time);
  }
}

function drawBuntingSwag(ctx, x0, y0, x1, y1, sag, time) {
  const mx = (x0 + x1) * 0.5;
  const my = y0 + sag + Math.sin(time * 2.2 + x0 * 0.01) * 2.5;

  // 가랜드 줄
  applyStorybookStroke(ctx, 1.8, PASTEL_PALETTE.INK_SOFT);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx, my, x1, y1);
  ctx.stroke();

  // 삼각 깃발 7개
  const flags = 7;
  for (let i = 0; i < flags; i += 1) {
    const t0 = (i + 0.14) / flags;
    const t1 = (i + 0.86) / flags;
    const tm = (t0 + t1) * 0.5;

    const p0 = quadPoint(x0, y0, mx, my, x1, y1, t0);
    const p1 = quadPoint(x0, y0, mx, my, x1, y1, t1);
    const pm = quadPoint(x0, y0, mx, my, x1, y1, tm);

    const flutter = Math.sin(time * 4.5 + i * 0.9 + x0 * 0.02) * 2.2;
    const tipX = pm.x + flutter;
    const tipY = pm.y + 18;

    ctx.fillStyle = PASTEL_PALETTE.BUNTING_COLORS[i % PASTEL_PALETTE.BUNTING_COLORS.length];
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(tipX, tipY);
    ctx.closePath();
    ctx.fill();

    applyStorybookStroke(ctx, 1.4, PASTEL_PALETTE.INK_SOFT);
    ctx.stroke();
  }
}

function quadPoint(x0, y0, cx, cy, x1, y1, t) {
  const inv = 1 - t;
  return {
    x: inv * inv * x0 + 2 * inv * t * cx + t * t * x1,
    y: inv * inv * y0 + 2 * inv * t * cy + t * t * y1,
  };
}

/**
 * 중경: 밝은 아치형 관중석과 손 흔드는 파스텔 관중들 (0.35x 패럴랙스)
 */
export function drawMidAudienceStands(ctx, width, groundY, cameraX, time, celebrating) {
  const standTop = groundY - 150;
  const standBottom = groundY - 52;
  const standHeight = standBottom - standTop;

  // 밝은 크림 배경벽
  const wallGrad = ctx.createLinearGradient(0, standTop, 0, standBottom);
  wallGrad.addColorStop(0, PASTEL_PALETTE.STAND_WALL);
  wallGrad.addColorStop(1, PASTEL_PALETTE.STAND_TIER_1);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, standTop, width, standHeight);

  // 상단 민트 & 코랄 장식 난간
  ctx.fillStyle = PASTEL_PALETTE.STAND_TRIM_MINT;
  ctx.fillRect(0, standTop - 8, width, 10);
  applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK_SOFT);
  ctx.beginPath();
  ctx.moveTo(0, standTop - 8);
  ctx.lineTo(width, standTop - 8);
  ctx.moveTo(0, standTop + 2);
  ctx.lineTo(width, standTop + 2);
  ctx.stroke();

  // 아치 기둥 장식 (0.35x 패럴랙스)
  const archSpacing = 160;
  const firstArch = Math.floor((cameraX * 0.35) / archSpacing) * archSpacing;
  for (let wx = firstArch; wx <= cameraX * 0.35 + width + archSpacing; wx += archSpacing) {
    const sx = wx - cameraX * 0.35;
    ctx.fillStyle = PASTEL_PALETTE.STAND_ARCH;
    ctx.fillRect(sx - 9, standTop + 2, 18, standHeight - 2);
    ctx.fillStyle = PASTEL_PALETTE.TENT_GOLD;
    ctx.beginPath();
    ctx.arc(sx, standTop + 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3단 관중석 + 파스텔 관중 캐릭터들
  const seatSpacing = 36;
  const crowdScroll = cameraX * 0.35;
  const firstSeat = Math.floor(crowdScroll / seatSpacing) * seatSpacing - seatSpacing;

  for (let row = 0; row < 3; row += 1) {
    const rowBaseY = standTop + 34 + row * 28;
    ctx.fillStyle = row % 2 === 0 ? PASTEL_PALETTE.STAND_TIER_1 : PASTEL_PALETTE.STAND_TIER_2;
    ctx.fillRect(0, rowBaseY + 2, width, 10);

    for (let wx = firstSeat; wx <= crowdScroll + width + seatSpacing; wx += seatSpacing) {
      const seatIdx = Math.abs(Math.round(wx / seatSpacing) * 7 + row * 19);
      const sx = wx - crowdScroll + (row % 2) * 16;

      // 가끔 빈자리로 자연스러운 리듬
      if (seatIdx % 9 === 0) continue;

      const skin = PASTEL_PALETTE.CROWD_SKIN[seatIdx % PASTEL_PALETTE.CROWD_SKIN.length];
      const shirt = PASTEL_PALETTE.CROWD_SHIRTS[seatIdx % PASTEL_PALETTE.CROWD_SHIRTS.length];
      const hair = PASTEL_PALETTE.CROWD_HAIR[seatIdx % PASTEL_PALETTE.CROWD_HAIR.length];

      const cheerSpeed = celebrating ? 10 : 3.2;
      const cheerAmp = celebrating ? 5.5 : 1.4;
      const bob = Math.abs(Math.sin(time * cheerSpeed + seatIdx)) * cheerAmp;
      const wavesHand = celebrating || seatIdx % 4 === 0;

      // 몸통
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.roundRect(sx - 8, rowBaseY - 9 - bob, 16, 13, 6);
      ctx.fill();

      // 흔드는 팔
      if (wavesHand) {
        const waveAngle = Math.sin(time * (celebrating ? 12 : 5) + seatIdx) * 4;
        ctx.strokeStyle = shirt;
        ctx.lineWidth = 3.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx + 6, rowBaseY - 5 - bob);
        ctx.lineTo(sx + 12 + waveAngle * 0.4, rowBaseY - 15 - bob + waveAngle * 0.5);
        ctx.stroke();
      }

      // 머리
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(sx, rowBaseY - 15 - bob, 6.2, 0, Math.PI * 2);
      ctx.fill();

      // 머리카락 / 파스텔 모자
      ctx.fillStyle = seatIdx % 5 === 0 ? PASTEL_PALETTE.TENT_GOLD : hair;
      ctx.beginPath();
      ctx.arc(sx, rowBaseY - 17 - bob, 6.2, Math.PI, 0);
      ctx.fill();

      // 따뜻한 외곽선 포인트
      ctx.strokeStyle = 'rgba(92, 58, 40, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, rowBaseY - 15 - bob, 6.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/**
 * 근경: 장식 펜스와 따뜻한 모래 링 바닥 (1.0x 패럴랙스)
 */
export function drawNearFenceAndArena(ctx, width, height, groundY, cameraX) {
  const fenceTop = groundY - 52;
  const fenceH = 52;

  // 장식 펜스 패널 (크림, 코랄, 민트 교차)
  const panelW = 128;
  const firstPanel = Math.floor(cameraX / panelW) * panelW;
  for (let wx = firstPanel; wx <= cameraX + width + panelW; wx += panelW) {
    const idx = Math.abs(Math.round(wx / panelW));
    const sx = wx - cameraX;

    // 패널 바탕
    ctx.fillStyle = PASTEL_PALETTE.FENCE_PANEL_CREAM;
    ctx.fillRect(sx, fenceTop, panelW, fenceH);

    // 패널 중앙 파스텔 아치 장식
    ctx.fillStyle = idx % 2 === 0 ? PASTEL_PALETTE.FENCE_PANEL_CORAL : PASTEL_PALETTE.FENCE_PANEL_MINT;
    ctx.beginPath();
    ctx.roundRect(sx + 14, fenceTop + 12, panelW - 28, fenceH - 22, 10);
    ctx.fill();

    // 중앙 작은 별/다이아몬드 장식
    ctx.fillStyle = PASTEL_PALETTE.FENCE_PANEL_CREAM;
    ctx.beginPath();
    ctx.arc(sx + panelW * 0.5, fenceTop + fenceH * 0.5 + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // 나무 기둥
    ctx.fillStyle = PASTEL_PALETTE.FENCE_POST;
    ctx.fillRect(sx - 6, fenceTop - 2, 12, fenceH + 4);
    ctx.fillStyle = PASTEL_PALETTE.FENCE_POST_LIGHT;
    ctx.fillRect(sx - 4, fenceTop, 4, fenceH);

    // 기둥 상단 크림 둥근 캡
    ctx.fillStyle = PASTEL_PALETTE.TENT_GOLD;
    ctx.beginPath();
    ctx.arc(sx, fenceTop - 3, 7, 0, Math.PI * 2);
    ctx.fill();
    applyStorybookStroke(ctx, 1.8);
    ctx.stroke();
  }

  // 펜스 상단/하단 난간 레일
  ctx.fillStyle = PASTEL_PALETTE.FENCE_POST;
  ctx.fillRect(0, fenceTop, width, 6);
  ctx.fillStyle = PASTEL_PALETTE.FENCE_POST_LIGHT;
  ctx.fillRect(0, fenceTop, width, 2);

  applyStorybookStroke(ctx, 2.2);
  ctx.beginPath();
  ctx.moveTo(0, fenceTop);
  ctx.lineTo(width, fenceTop);
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  // 따뜻한 모래 서커스 링 바닥
  const sandGrad = ctx.createLinearGradient(0, groundY, 0, height);
  sandGrad.addColorStop(0, PASTEL_PALETTE.SAND_TOP);
  sandGrad.addColorStop(0.45, PASTEL_PALETTE.SAND_MID);
  sandGrad.addColorStop(1, PASTEL_PALETTE.SAND_BOTTOM);
  ctx.fillStyle = sandGrad;
  ctx.fillRect(0, groundY, width, height - groundY);

  // 밝은 중앙 주로 하이라이트
  ctx.fillStyle = PASTEL_PALETTE.SAND_LANE;
  ctx.fillRect(0, groundY + 6, width, 12);

  // 스크롤되는 모래 질감 타원 & 러닝 트랙 눈금
  const dashStep = 64;
  const firstDash = Math.floor(cameraX / dashStep) * dashStep;
  ctx.fillStyle = PASTEL_PALETTE.SAND_STRIPE;
  for (let wx = firstDash; wx <= cameraX + width + dashStep; wx += dashStep) {
    const sx = wx - cameraX;
    ctx.beginPath();
    ctx.roundRect(sx + 8, groundY + 26, 26, 5, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(sx + 48, groundY + 78, 12, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 10m 단위 나무·파스텔 거리 표지판 (0m ~ 100m)
 */
export function drawDistanceMarkers(
  ctx,
  width,
  groundY,
  cameraX,
  pixelsPerMeter,
  totalMeters,
  markerStepMeters
) {
  ctx.save();
  ctx.font = '800 15px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let meter = 0; meter <= totalMeters; meter += markerStepMeters) {
    const sx = meter * pixelsPerMeter - cameraX;
    if (sx < -70 || sx > width + 70) continue;

    drawSingleDistanceSign(ctx, sx, groundY + 34, `${meter}m`, meter === totalMeters);
  }
  ctx.restore();
}

/**
 * 개별 나무·파스텔 거리 표지판 (에셋 쇼케이스에서도 재사용)
 */
export function drawSingleDistanceSign(ctx, cx, topY, label, isFinish = false) {
  const boardW = 68;
  const boardH = 34;

  // 바닥 그림자
  ctx.fillStyle = PASTEL_PALETTE.SHADOW_SOFT;
  ctx.beginPath();
  ctx.ellipse(cx, topY + boardH + 14, 24, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 나무 말뚝
  ctx.fillStyle = PASTEL_PALETTE.SIGN_POST;
  ctx.beginPath();
  ctx.roundRect(cx - 5, topY - 12, 10, boardH + 26, 4);
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();

  // 표지판 본체
  ctx.fillStyle = PASTEL_PALETTE.SIGN_BOARD;
  ctx.beginPath();
  ctx.roundRect(cx - boardW * 0.5, topY, boardW, boardH, 9);
  ctx.fill();

  // 상단 파스텔 리본 헤더
  ctx.fillStyle = isFinish ? PASTEL_PALETTE.SIGN_HEADER_MINT : PASTEL_PALETTE.SIGN_HEADER_CORAL;
  ctx.beginPath();
  ctx.roundRect(cx - boardW * 0.5, topY, boardW, 9, [9, 9, 0, 0]);
  ctx.fill();

  // 따뜻한 외곽선
  applyStorybookStroke(ctx, 2.2);
  ctx.beginPath();
  ctx.roundRect(cx - boardW * 0.5, topY, boardW, boardH, 9);
  ctx.stroke();

  // 거리 텍스트
  ctx.fillStyle = PASTEL_PALETTE.SIGN_TEXT;
  ctx.font = '800 15px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, topY + 21);
}

/**
 * 100m 완주 도착 시상대 (100% 한국어 '도착' 배너)
 */
export function drawFinishPodium(ctx, width, groundY, cameraX, podiumWorldX, w, h, time) {
  const sx = podiumWorldX - cameraX;
  if (sx < -w || sx > width + w) return;

  const x = sx - w * 0.5;
  const y = groundY - h;

  ctx.save();

  // 바닥 그림자
  ctx.fillStyle = PASTEL_PALETTE.SHADOW_SOFT;
  ctx.beginPath();
  ctx.ellipse(sx, groundY + 4, w * 0.56, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 양옆 축하 깃발 기둥
  for (const dir of [-1, 1]) {
    const px = sx + dir * (w * 0.44);
    applyStorybookStroke(ctx, 2.6);
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px, y - 48);
    ctx.stroke();

    const wave = Math.sin(time * 6 + dir) * 3.5;
    ctx.fillStyle = dir < 0 ? PASTEL_PALETTE.PODIUM_RIBBON : PASTEL_PALETTE.TENT_GOLD;
    ctx.beginPath();
    ctx.moveTo(px, y - 48);
    ctx.lineTo(px + dir * 24, y - 40 + wave);
    ctx.lineTo(px, y - 30);
    ctx.closePath();
    ctx.fill();
    applyStorybookStroke(ctx, 1.8);
    ctx.stroke();
  }

  // 시상대 몸체
  ctx.fillStyle = PASTEL_PALETTE.PODIUM_BODY;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [10, 10, 4, 4]);
  ctx.fill();

  // 크림 세로 줄무늬
  ctx.fillStyle = PASTEL_PALETTE.PODIUM_STRIPE;
  ctx.fillRect(x + 14, y + 10, 10, h - 10);
  ctx.fillRect(x + w - 24, y + 10, 10, h - 10);

  // 상단 황금 발판 쿠션
  ctx.fillStyle = PASTEL_PALETTE.PODIUM_TOP;
  ctx.beginPath();
  ctx.roundRect(x - 5, y - 4, w + 10, 13, 6);
  ctx.fill();
  applyStorybookStroke(ctx, 2.2);
  ctx.stroke();

  // 외곽선
  ctx.beginPath();
  ctx.roundRect(x, y + 8, w, h - 8, [0, 0, 4, 4]);
  ctx.stroke();

  // 중앙 배지 ('도착')
  ctx.fillStyle = PASTEL_PALETTE.SIGN_BOARD;
  ctx.beginPath();
  ctx.roundRect(sx - 28, y + 14, 56, 22, 11);
  ctx.fill();
  applyStorybookStroke(ctx, 1.8);
  ctx.stroke();

  ctx.fillStyle = PASTEL_PALETTE.INK;
  ctx.font = '800 13px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('도착', sx, y + 25.5);

  ctx.restore();
}
