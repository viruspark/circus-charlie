/**
 * 서커스 v3.1 실제 PNG 에셋 로더 & 가장자리 연결(Flood-Fill) 배경 투명화 정제 모듈
 * - 3단 패럴랙스 배경(bg_sky, bg_mid, bg_ground), 2프레임 달리기(player_run, player_run_2),
 *   점프(player_jump), 입체 불고리(obstacle_hoop), 불항아리(obstacle_pot), 황금 별(item_star)을 프리로드합니다.
 * - 스프라이트·레이어 PNG에 단색 흰색/검정 외곽 배경이 남아 있는 경우, 가장자리 연결(flood-fill) 영역만
 *   제거해 내부 일러스트·어두운 외곽선·눈/옷을 안전하게 보존합니다.
 */

export const ASSET_MANIFEST = Object.freeze([
  { key: 'bgSky', label: '원경 하늘 배경', src: './assets/images/bg_sky.png', isBackground: true },
  { key: 'bgMid', label: '중경 서커스 천막', src: './assets/images/bg_mid.png', chromaKey: true },
  { key: 'bgGround', label: '근경 모래 무대', src: './assets/images/bg_ground.png', chromaKey: true },
  { key: 'playerRun1', label: '달리는 광대와 사자 1', src: './assets/images/player_run.png', chromaKey: true, maxSize: 512 },
  { key: 'playerRun2', label: '달리는 광대와 사자 2', src: './assets/images/player_run_2.png', chromaKey: true, maxSize: 512 },
  { key: 'playerJump', label: '점프하는 광대와 사자', src: './assets/images/player_jump.png', chromaKey: true, maxSize: 512 },
  {
    key: 'obstacleHoop',
    label: '입체 불고리',
    src: './assets/images/obstacle_hoop.png',
    chromaKey: true,
    seedCenter: true,
    splitRatio: 0.525,
    maxSize: 512,
  },
  { key: 'obstaclePot', label: '불항아리', src: './assets/images/obstacle_pot.png', chromaKey: true, maxSize: 512 },
  { key: 'itemStar', label: '날개 달린 황금 별', src: './assets/images/item_star.png', chromaKey: true, maxSize: 512 },
]);

let cachedAssets = null;

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`에셋을 불러오지 못했습니다: ${src}`));
    img.src = src;
  });
}

/**
 * 가장자리 연결(BFS Flood-Fill) 기반 단색 흰색/검정 외곽 배경 정제.
 * 이미 투명(alpha <= 16)한 외곽 픽셀은 통과시키고, 외곽과 직접 연결된 단색 흰색 또는 순수 검정 배경만 제거해
 * 내부 그림·어두운 외곽선·캐릭터 눈/옷을 보존합니다.
 * @param {ImageData} imageData
 * @param {{ seedCenter?: boolean }} options
 */
function cleanEdgeConnectedBg(imageData, { seedCenter = false } = {}) {
  const { data, width, height } = imageData;
  const total = width * height;

  // 네 모서리 중 불투명 단색 배경(흰색 또는 검정)이 실제로 있는지 사전 감지
  const sampleCorners = [
    0,
    width - 1,
    (height - 1) * width,
    height * width - 1,
  ];
  let detectWhite = false;
  let detectBlack = false;
  for (const idx of sampleCorners) {
    const p = idx * 4;
    const a = data[p + 3];
    if (a <= 16) continue;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (min >= 235 && max - min <= 24) detectWhite = true;
    if (max <= 18 && max - min <= 14) detectBlack = true;
  }

  // 모서리가 이미 모두 투명하고 중앙 시드도 없으면 추가 크로마키 불필요
  if (!detectWhite && !detectBlack && !seedCenter) {
    return 0;
  }

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx) => {
    const p = idx * 4;
    const a = data[p + 3];
    if (a <= 16) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (detectWhite && min >= 235 && max - min <= 24) return true;
    if (detectBlack && max <= 18 && max - min <= 14) return true;
    // 중앙 구멍 시드(불고리)에 흰색이 남아 있는 경우 대비
    if (seedCenter && !detectWhite && !detectBlack && min >= 242 && max - min <= 16) return true;
    return false;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (!isBgCandidate(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  if (seedCenter) {
    enqueue(Math.floor(width * 0.5), Math.floor(height * 0.5));
  }

  let removedCount = 0;
  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    if (data[p + 3] > 0) {
      data[p + 3] = 0;
      removedCount += 1;
    }

    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueue(x - 1, y);
    if (x + 1 < width) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y + 1 < height) enqueue(x, y + 1);
  }

  return removedCount;
}

/**
 * 불투명 콘텐츠(alpha > 30)의 정밀 경계 상자를 계산합니다.
 */
function measureSolidBounds(imageData) {
  const { data, width, height } = imageData;
  let left = width;
  let top = height;
  let right = 0;
  let bottom = 0;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    for (let x = 0; x < width; x += 1) {
      if (data[(row + x) * 4 + 3] > 30) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }

  if (right < left || bottom < top) {
    return {
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      footRatio: 1,
      centerXRatio: 0.5,
    };
  }

  return {
    left,
    top,
    right: right + 1,
    bottom: bottom + 1,
    width: right - left + 1,
    height: bottom - top + 1,
    footRatio: (bottom + 1) / height,
    centerXRatio: ((left + right + 1) * 0.5) / width,
  };
}

function processSprite(img, entry) {
  const maxDim = entry.maxSize || Math.max(img.naturalWidth, img.naturalHeight);
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  let removedBgPixels = 0;
  let bounds = {
    left: 0,
    top: 0,
    right: w,
    bottom: h,
    width: w,
    height: h,
    footRatio: 1,
    centerXRatio: 0.5,
  };

  if (entry.chromaKey) {
    const imageData = ctx.getImageData(0, 0, w, h);
    removedBgPixels = cleanEdgeConnectedBg(imageData, {
      seedCenter: Boolean(entry.seedCenter),
    });
    if (removedBgPixels > 0) {
      ctx.putImageData(imageData, 0, 0);
    }
    bounds = measureSolidBounds(imageData);
  }

  const asset = {
    key: entry.key,
    label: entry.label,
    src: entry.src,
    canvas,
    width: w,
    height: h,
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
    bounds,
    removedBgPixels,
  };

  if (entry.splitRatio) {
    const splitX = Math.round(w * entry.splitRatio);

    const backCanvas = document.createElement('canvas');
    backCanvas.width = splitX;
    backCanvas.height = h;
    backCanvas.getContext('2d').drawImage(canvas, 0, 0, splitX, h, 0, 0, splitX, h);

    const frontWidth = w - splitX;
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = frontWidth;
    frontCanvas.height = h;
    frontCanvas.getContext('2d').drawImage(canvas, splitX, 0, frontWidth, h, 0, 0, frontWidth, h);

    asset.splitRatio = entry.splitRatio;
    asset.splitX = splitX;
    asset.backCanvas = backCanvas;
    asset.frontCanvas = frontCanvas;
  }

  return asset;
}

/**
 * 3단 배경 + 2프레임 달리기 포함 9종 PNG 에셋을 프리로드합니다.
 * @param {(info: { loaded: number, total: number, progress: number, label: string }) => void} [onProgress]
 */
export async function preloadGameAssets(onProgress) {
  if (cachedAssets) {
    if (onProgress) {
      onProgress({
        loaded: ASSET_MANIFEST.length,
        total: ASSET_MANIFEST.length,
        progress: 1,
        label: '준비 완료',
      });
    }
    return cachedAssets;
  }

  const total = ASSET_MANIFEST.length;
  let loaded = 0;
  const result = {};

  await Promise.all(
    ASSET_MANIFEST.map(async (entry) => {
      const img = await loadImageElement(entry.src);
      result[entry.key] = processSprite(img, entry);
      loaded += 1;
      if (onProgress) {
        onProgress({
          loaded,
          total,
          progress: loaded / total,
          label: entry.label,
        });
      }
    })
  );

  cachedAssets = result;
  return cachedAssets;
}

export function getLoadedAssets() {
  return cachedAssets;
}
