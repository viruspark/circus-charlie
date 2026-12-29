import { PASTEL_PALETTE, applyStorybookStroke } from './palette.js';

/**
 * 꼬마 광대와 사자 다관절 리깅 스프라이트 렌더러
 * - 사자: 4다리 교차 달리기 사이클, 도약/체공/착지 스쿼시 앤 스트레치, 흔들리는 풍성한 갈기와 꼬리
 * - 꼬마 광대: 모자·방울, 프릴 카라, 달리기 몸 기울임, 모션별 표정(대기/달리기/점프/피격/완주), 피격 별 이펙트
 */

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{
 *   x: number,
 *   y: number,
 *   groundY: number,
 *   vx?: number,
 *   vy?: number,
 *   grounded?: boolean,
 *   facing?: number,
 *   runCycle?: number,
 *   time?: number,
 *   pose?: 'idle' | 'run' | 'jump' | 'fall' | 'hit' | 'clear',
 *   squashX?: number,
 *   squashY?: number,
 *   invulnBlink?: boolean,
 *   scale?: number,
 * }} state
 */
export function drawCircusDuo(ctx, state) {
  const {
    x,
    y,
    groundY = y,
    vx = 0,
    vy = 0,
    grounded = true,
    facing = 1,
    runCycle = 0,
    time = 0,
    pose = 'idle',
    squashX = 1,
    squashY = 1,
    invulnBlink = false,
    scale = 1,
  } = state;

  if (invulnBlink && Math.floor(time * 16) % 2 === 0) {
    return;
  }

  const isHit = pose === 'hit';
  const isClear = pose === 'clear';
  const isAirborne = !grounded || pose === 'jump' || pose === 'fall';
  const isRunning = pose === 'run' || (grounded && Math.abs(vx) > 10 && !isHit && !isClear);

  // 바닥 접지 그림자
  const heightAbove = Math.max(0, groundY - y);
  const shadowScale = Math.max(0.35, 1 - heightAbove / 220) * scale;
  ctx.save();
  ctx.fillStyle = PASTEL_PALETTE.SHADOW_SOFT;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 4 * scale, 34 * shadowScale, 7.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale * squashX, scale * squashY);

  // 피격 시 좌우 떨림
  if (isHit) {
    ctx.translate(Math.sin(time * 48) * 3.5, -2);
  }

  // 호흡/달리기 바운스 및 공중 피치 기울임
  const idleBreath = !isRunning && !isAirborne && !isHit ? Math.sin(time * 3.4) * 1.3 : 0;
  const runBounce = isRunning ? Math.abs(Math.sin(runCycle * 2)) * 3.2 : 0;
  const bodyTilt = isAirborne
    ? Math.max(-0.22, Math.min(0.22, vy * 0.00028))
    : isRunning
      ? 0.04
      : isHit
        ? -0.1
        : 0;

  // 4다리 교차 위상 (앞뒤 대각선 갤럽 리듬)
  const phaseBackFar = runCycle + Math.PI * 0.9;
  const phaseFrontFar = runCycle + Math.PI * 0.15;
  const phaseBackNear = runCycle;
  const phaseFrontNear = runCycle + Math.PI * 1.15;

  // --- 1. 사자 꼬리 (부드러운 S곡선 + 흔들리는 끝술) ---
  drawLionTail(ctx, time, runCycle, isRunning, isAirborne, isHit, idleBreath + runBounce);

  // --- 2. 사자 먼 쪽 다리 2개 (뒷다리, 앞다리) ---
  drawArticulatedLeg(ctx, -18, -16 - runBounce * 0.4, phaseBackFar, isRunning, isAirborne, vy, true, true);
  drawArticulatedLeg(ctx, 14, -16 - runBounce * 0.4, phaseFrontFar, isRunning, isAirborne, vy, false, true);

  // --- 3. 사자 몸통 + 안장 + 갈기 + 얼굴 ---
  ctx.save();
  ctx.translate(0, -runBounce - idleBreath);
  ctx.rotate(bodyTilt);

  drawLionTorsoAndSaddle(ctx);

  // 가까운 쪽 다리 2개는 몸통 회전 영향을 적게 받도록 살짝 보정 후 그리기
  ctx.restore();

  drawArticulatedLeg(ctx, -12, -15 - runBounce * 0.4, phaseBackNear, isRunning, isAirborne, vy, true, false);
  drawArticulatedLeg(ctx, 20, -15 - runBounce * 0.4, phaseFrontNear, isRunning, isAirborne, vy, false, false);

  // 사자 머리/갈기 & 꼬마 광대는 몸통 바운스+기울임에 맞춰 자연스럽게 연동
  ctx.save();
  ctx.translate(0, -runBounce - idleBreath);
  ctx.rotate(bodyTilt);

  drawLionManeAndHead(ctx, time, isRunning, isAirborne, isHit, isClear);
  drawLittleClown(ctx, time, runCycle, isRunning, isAirborne, isHit, isClear, vy);

  ctx.restore();

  // --- 4. 피격 시 머리 위 회전 별 & 어지럼 이펙트 ---
  if (isHit) {
    drawHitDizzyStars(ctx, -2, -88, time);
  }

  ctx.restore();
}

function drawLionTail(ctx, time, runCycle, isRunning, isAirborne, isHit, lift) {
  const sway = isHit
    ? Math.sin(time * 24) * 8
    : isAirborne
      ? -8
      : isRunning
        ? Math.sin(runCycle * 2) * 6
        : Math.sin(time * 4.2) * 4;

  ctx.save();
  ctx.translate(0, -lift * 0.5);

  // 꼬리 외곽 + 채우기
  applyStorybookStroke(ctx, 7.2, PASTEL_PALETTE.INK);
  ctx.beginPath();
  ctx.moveTo(-25, -26);
  ctx.bezierCurveTo(-40, -28 + sway * 0.4, -44, -44 + sway, -34, -42 + sway);
  ctx.stroke();

  applyStorybookStroke(ctx, 3.8, PASTEL_PALETTE.LION_FUR_MID);
  ctx.stroke();

  // 꼬리 끝 풍성한 술
  const tipX = -34;
  const tipY = -42 + sway;
  ctx.fillStyle = PASTEL_PALETTE.LION_MANE_OUTER;
  ctx.beginPath();
  ctx.ellipse(tipX, tipY, 7, 5.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();

  ctx.restore();
}

function drawArticulatedLeg(ctx, hipX, hipY, phase, isRunning, isAirborne, vy, isBack, isFar) {
  let upperAngle = 0;
  let lowerAngle = 0;

  if (isAirborne) {
    const jumpArc = Math.max(-1, Math.min(1, vy / 550));
    if (isBack) {
      upperAngle = 0.62 - jumpArc * 0.2;
      lowerAngle = 0.45;
    } else {
      upperAngle = -0.78 + jumpArc * 0.25;
      lowerAngle = 0.55;
    }
  } else if (isRunning) {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    upperAngle = s * 0.65;
    lowerAngle = Math.max(0, -c * 0.7) + 0.12;
  } else {
    upperAngle = isBack ? 0.08 : -0.06;
    lowerAngle = 0.04;
  }

  const upperLen = 9.5;
  const lowerLen = 9.0;

  const kneeX = hipX + Math.sin(upperAngle) * upperLen;
  const kneeY = hipY + Math.cos(upperAngle) * upperLen;
  const footX = kneeX + Math.sin(upperAngle - lowerAngle) * lowerLen;
  const footY = kneeY + Math.cos(upperAngle - lowerAngle) * lowerLen;

  const furColor = isFar ? PASTEL_PALETTE.LION_FUR_SHADE : PASTEL_PALETTE.LION_FUR_MID;

  // 다리 외곽선
  applyStorybookStroke(ctx, 10.5, PASTEL_PALETTE.INK);
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();

  // 다리 안쪽 털 색
  applyStorybookStroke(ctx, 6.4, furColor);
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();

  // 폭신한 앞발(발바닥 패드 느낌)
  ctx.fillStyle = isFar ? PASTEL_PALETTE.LION_FUR_MID : PASTEL_PALETTE.LION_PAW;
  ctx.beginPath();
  ctx.ellipse(footX + 2.2, footY + 0.8, 5.4, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();
}

function drawLionTorsoAndSaddle(ctx) {
  // 입체 그라데이션 몸통
  const torsoGrad = ctx.createLinearGradient(0, -39, 0, -11);
  torsoGrad.addColorStop(0, PASTEL_PALETTE.LION_FUR_TOP);
  torsoGrad.addColorStop(0.65, PASTEL_PALETTE.LION_FUR_MID);
  torsoGrad.addColorStop(1, PASTEL_PALETTE.LION_FUR_SHADE);

  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-28, -37, 56, 26, 13);
  ctx.fill();

  // 부드러운 크림 배 부분
  ctx.fillStyle = PASTEL_PALETTE.LION_BELLY;
  ctx.beginPath();
  ctx.ellipse(-2, -16.5, 19, 5.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // 등 하이라이트
  ctx.fillStyle = PASTEL_PALETTE.HIGHLIGHT_CREAM;
  ctx.beginPath();
  ctx.ellipse(-6, -33, 15, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 몸통 외곽선
  applyStorybookStroke(ctx, 2.4);
  ctx.beginPath();
  ctx.roundRect(-28, -37, 56, 26, 13);
  ctx.stroke();

  // 파스텔 민트·골드 서커스 안장 담요
  ctx.fillStyle = PASTEL_PALETTE.SADDLE_MINT;
  ctx.beginPath();
  ctx.roundRect(-15, -38.5, 24, 15, [4, 4, 8, 8]);
  ctx.fill();

  ctx.fillStyle = PASTEL_PALETTE.SADDLE_GOLD;
  ctx.fillRect(-15, -28, 24, 3.5);

  applyStorybookStroke(ctx, 2);
  ctx.beginPath();
  ctx.roundRect(-15, -38.5, 24, 15, [4, 4, 8, 8]);
  ctx.stroke();
}

function drawLionManeAndHead(ctx, time, isRunning, isAirborne, isHit, isClear) {
  const headX = 24;
  const headY = -33;
  const maneWobble = Math.sin(time * (isRunning ? 13 : 4.2)) * 0.08;

  ctx.save();
  ctx.translate(headX, headY);

  // 풍성한 꽃잎형 갈기 (12엽 스캘럽)
  ctx.save();
  ctx.rotate(maneWobble);
  const petals = 12;
  const outerR = 19.5;
  ctx.fillStyle = PASTEL_PALETTE.LION_MANE_OUTER;
  ctx.beginPath();
  for (let i = 0; i < petals; i += 1) {
    const a0 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;
    const a1 = ((i + 1) / petals) * Math.PI * 2;
    const x0 = Math.cos(a0) * 14.5;
    const y0 = Math.sin(a0) * 14.5;
    const cx = Math.cos(aMid) * (outerR + 3.5);
    const cy = Math.sin(aMid) * (outerR + 3.5);
    const x1 = Math.cos(a1) * 14.5;
    const y1 = Math.sin(a1) * 14.5;
    if (i === 0) ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
  }
  ctx.closePath();
  ctx.fill();
  applyStorybookStroke(ctx, 2.3);
  ctx.stroke();

  // 안쪽 따뜻한 갈기 하이라이트 링
  ctx.fillStyle = PASTEL_PALETTE.LION_MANE_INNER;
  ctx.beginPath();
  ctx.arc(0.5, 0, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 둥근 귀 (뒤/앞)
  for (const [ex, ey] of [[-4, -12], [6, -12]]) {
    ctx.fillStyle = PASTEL_PALETTE.LION_FUR_TOP;
    ctx.beginPath();
    ctx.arc(ex, ey, 5, 0, Math.PI * 2);
    ctx.fill();
    applyStorybookStroke(ctx, 2);
    ctx.stroke();

    ctx.fillStyle = '#FAD0C4';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 사자 얼굴
  const faceGrad = ctx.createRadialGradient(2, -3, 2, 2, 0, 13);
  faceGrad.addColorStop(0, PASTEL_PALETTE.LION_PAW);
  faceGrad.addColorStop(0.55, PASTEL_PALETTE.LION_FUR_TOP);
  faceGrad.addColorStop(1, PASTEL_PALETTE.LION_FUR_MID);
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(3, 0, 11.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 2.1);
  ctx.stroke();

  // 볼 주둥이 패드
  ctx.fillStyle = PASTEL_PALETTE.LION_BELLY;
  ctx.beginPath();
  ctx.ellipse(8.5, 3.2, 5.2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 사자 눈
  if (isHit) {
    applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK);
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.lineTo(8, 0);
    ctx.moveTo(8, -4);
    ctx.lineTo(4, 0);
    ctx.stroke();
  } else if (isClear) {
    applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK);
    ctx.beginPath();
    ctx.arc(6.5, -1.5, 3, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.fillStyle = PASTEL_PALETTE.INK;
    ctx.beginPath();
    ctx.arc(6.5, -2.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(7.2, -3.3, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // 귀여운 코와 미소
  ctx.fillStyle = PASTEL_PALETTE.LION_NOSE;
  ctx.beginPath();
  ctx.moveTo(10, 0.2);
  ctx.lineTo(13.8, 0.2);
  ctx.lineTo(11.9, 3);
  ctx.closePath();
  ctx.fill();

  // 발그레 볼
  ctx.fillStyle = 'rgba(249, 154, 164, 0.45)';
  ctx.beginPath();
  ctx.ellipse(3.5, 3.5, 2.6, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 입 모양
  applyStorybookStroke(ctx, 1.6, PASTEL_PALETTE.INK);
  ctx.beginPath();
  if (isHit) {
    ctx.arc(10.5, 5.2, 2.2, 0, Math.PI * 2);
  } else if (isAirborne || isClear) {
    ctx.arc(10.2, 4.2, 2.8, 0, Math.PI);
  } else {
    ctx.moveTo(8.2, 4.5);
    ctx.quadraticCurveTo(10.5, 6.2, 12.6, 4.4);
  }
  ctx.stroke();

  ctx.restore();
}

function drawLittleClown(ctx, time, runCycle, isRunning, isAirborne, isHit, isClear, vy) {
  const lean = isHit ? -0.22 : isAirborne ? 0.14 : isRunning ? 0.1 : 0;
  const riderBob = isRunning ? Math.sin(runCycle * 2 + 0.6) * 1.5 : 0;

  ctx.save();
  ctx.translate(-3, -37 - riderBob);
  ctx.rotate(lean);

  // 다리 (안장에 걸친 스카이 바지 + 귀여운 구두)
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_PANTS_SKY;
  ctx.beginPath();
  ctx.roundRect(-6, -4, 11, 13, 5);
  ctx.fill();
  applyStorybookStroke(ctx, 2);
  ctx.stroke();

  ctx.fillStyle = PASTEL_PALETTE.CLOWN_SUIT_CORAL;
  ctx.beginPath();
  ctx.ellipse(1, 9.5, 6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 뒤쪽 팔
  drawClownArm(ctx, -6, -20, -1, time, isAirborne, isHit, isClear, isRunning, runCycle);

  // 코랄 튜닉 상의
  const suitGrad = ctx.createLinearGradient(-10, -26, 10, -4);
  suitGrad.addColorStop(0, PASTEL_PALETTE.CLOWN_SUIT_CORAL);
  suitGrad.addColorStop(1, PASTEL_PALETTE.CLOWN_SUIT_SHADE);
  ctx.fillStyle = suitGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -25, 20, 22, 8);
  ctx.fill();
  applyStorybookStroke(ctx, 2.2);
  ctx.stroke();

  // 노랑 파스텔 방울 단추 2개
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_HAT_YELLOW;
  for (const by of [-15, -9]) {
    ctx.beginPath();
    ctx.arc(2.5, by, 2.4, 0, Math.PI * 2);
    ctx.fill();
    applyStorybookStroke(ctx, 1.3);
    ctx.stroke();
  }

  // 크림 프릴 카라 (스캘럽 주름 목장식)
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_RUFFLE;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const cx = -9.5 + i * 4.75;
    ctx.arc(cx, -24.5, 4.2, 0, Math.PI * 2);
  }
  ctx.fill();
  applyStorybookStroke(ctx, 1.8);
  ctx.beginPath();
  ctx.moveTo(-12.5, -24.5);
  for (let i = 0; i < 5; i += 1) {
    const cx = -9.5 + i * 4.75;
    ctx.arc(cx, -24.5, 3.6, Math.PI, 0, true);
  }
  ctx.stroke();

  // 앞쪽 팔
  drawClownArm(ctx, 6, -20, 1, time, isAirborne, isHit, isClear, isRunning, runCycle);

  // 머리 (동그란 파스텔 일러스트 얼굴)
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_SKIN;
  ctx.beginPath();
  ctx.arc(0.5, -35, 10.5, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 2.2);
  ctx.stroke();

  // 발그레 볼터치
  ctx.fillStyle = 'rgba(249, 154, 164, 0.58)';
  ctx.beginPath();
  ctx.ellipse(-2.5, -32, 3, 1.9, 0, 0, Math.PI * 2);
  ctx.ellipse(6.2, -32, 2.4, 1.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 표정 변화 (눈 + 입 + 빨간 광대 코)
  if (isHit) {
    applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK);
    ctx.beginPath();
    ctx.moveTo(1.5, -37.5);
    ctx.lineTo(5.5, -34.5);
    ctx.lineTo(1.5, -32.5);
    ctx.stroke();

    // 놀란 O 입
    ctx.fillStyle = '#E66772';
    ctx.beginPath();
    ctx.ellipse(4, -29, 2.4, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    applyStorybookStroke(ctx, 1.4);
    ctx.stroke();
  } else if (isClear) {
    applyStorybookStroke(ctx, 2, PASTEL_PALETTE.INK);
    ctx.beginPath();
    ctx.arc(3.8, -35.5, 2.8, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(3.8, -30.5, 3.2, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    // 깜빡임 애니메이션
    const blink = !isAirborne && Math.sin(time * 1.7) > 0.97;
    if (blink) {
      applyStorybookStroke(ctx, 1.8);
      ctx.beginPath();
      ctx.moveTo(1.8, -35.8);
      ctx.lineTo(5.8, -35.8);
      ctx.stroke();
    } else {
      ctx.fillStyle = PASTEL_PALETTE.INK;
      ctx.beginPath();
      ctx.arc(3.8, -36, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(4.5, -36.8, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    // 밝은 미소
    applyStorybookStroke(ctx, 1.6);
    ctx.beginPath();
    ctx.arc(3.5, -31.2, 2.8, 0.2, Math.PI - 0.3);
    ctx.stroke();
  }

  // 귀여운 코랄 광대 코
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_NOSE;
  ctx.beginPath();
  ctx.arc(8.6, -34, 2.7, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 1.4);
  ctx.stroke();

  // 파스텔 고깔·베레 서커스 모자 + 흔들리는 폼폼 방울
  const pomBounce = isAirborne ? Math.max(-4, Math.min(4, vy * 0.008)) : Math.sin(time * 7) * 1.5;
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_HAT_SKY;
  ctx.beginPath();
  ctx.moveTo(-10, -42);
  ctx.quadraticCurveTo(-5, -57, 2, -59 + pomBounce * 0.4);
  ctx.quadraticCurveTo(9, -52, 10, -42);
  ctx.closePath();
  ctx.fill();

  // 모자 노랑 줄무늬 밴드
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_HAT_YELLOW;
  ctx.beginPath();
  ctx.roundRect(-11.5, -45, 23, 5.2, 3);
  ctx.fill();

  applyStorybookStroke(ctx, 2.1);
  ctx.beginPath();
  ctx.moveTo(-10, -42);
  ctx.quadraticCurveTo(-5, -57, 2, -59 + pomBounce * 0.4);
  ctx.quadraticCurveTo(9, -52, 10, -42);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-11.5, -45, 23, 5.2, 3);
  ctx.stroke();

  // 꼭대기 폼폼 방울
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_POM;
  ctx.beginPath();
  ctx.arc(2, -60.5 + pomBounce, 4.3, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 1.8);
  ctx.stroke();

  ctx.restore();
}

function drawClownArm(ctx, shoulderX, shoulderY, side, time, isAirborne, isHit, isClear, isRunning, runCycle) {
  let handX = shoulderX + side * 9;
  let handY = shoulderY + 7;

  if (isClear) {
    const wave = Math.sin(time * 13 + side) * 5;
    handX = shoulderX + side * 12;
    handY = shoulderY - 15 + wave;
  } else if (isHit) {
    handX = shoulderX + side * 13;
    handY = shoulderY - 11;
  } else if (isAirborne) {
    handX = shoulderX + side * 12;
    handY = shoulderY - 12;
  } else if (isRunning) {
    const swing = Math.sin(runCycle * 2 + (side < 0 ? Math.PI : 0)) * 5;
    handX = shoulderX + side * 10 + swing * 0.4;
    handY = shoulderY + 3 - swing * 0.5;
  }

  // 소매 외곽 + 채우기
  applyStorybookStroke(ctx, 7.6, PASTEL_PALETTE.INK);
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  applyStorybookStroke(ctx, 4.2, PASTEL_PALETTE.CLOWN_SUIT_CORAL);
  ctx.stroke();

  // 하얀 장갑 손
  ctx.fillStyle = PASTEL_PALETTE.CLOWN_RUFFLE;
  ctx.beginPath();
  ctx.arc(handX, handY, 3.6, 0, Math.PI * 2);
  ctx.fill();
  applyStorybookStroke(ctx, 1.7);
  ctx.stroke();
}

function drawHitDizzyStars(ctx, cx, cy, time) {
  for (let i = 0; i < 3; i += 1) {
    const angle = time * 6.5 + (i * Math.PI * 2) / 3;
    const sx = cx + Math.cos(angle) * 20;
    const sy = cy + Math.sin(angle) * 7;
    drawMiniStar(ctx, sx, sy, 5.5, PASTEL_PALETTE.SPARKLE_COLORS[i % PASTEL_PALETTE.SPARKLE_COLORS.length]);
  }
}

function drawMiniStar(ctx, cx, cy, r, fill) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  applyStorybookStroke(ctx, 1.4);
  ctx.stroke();
  ctx.restore();
}
