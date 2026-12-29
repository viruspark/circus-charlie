/**
 * 서커스 v3.0 실제 PNG 에셋 로더 & 가장자리 연결(Flood-Fill) 배경 투명화 정제 모듈
 * - 6종 일러스트 PNG를 프리로드하며 진행률 콜백을 제공합니다.
 * - 스프라이트 PNG에 불투명 흰색 배경이 남아 있는 경우, 가장자리 연결 영역만
 *   flood-fill로 제거해 캐릭터 내부 흰색(양말·프릴 카라·날개·눈동자)을 안전하게 보존합니다.
 * - 입체 불고리(obstacle_hoop.png)는 뒷고리(좌) / 앞고리(우) 오프스크린 캔버스로 사전 분할합니다.
 */

export const ASSET_MANIFEST = Object.freeze([
  { key: 'bgStage1', label: '서커스 무대 배경', src: './assets/images/bg_stage1.png', isBackground: true },
  { key: 'playerRun', label: '달리는 광대와 사자', src: './assets/images/player_run.png', chromaKey: true, maxSize: 512 },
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
 * 가장자리 연결(BFS Flood-Fill) 기반 흰색 배경 제거.
 * 이미 투명(alpha < 16)인 픽셀은 그대로 유지하고, 외곽과 연결된 불투명 흰색 픽셀만 제거합니다.
 * @param {ImageData} imageData
 * @param {{ seedCenter?: boolean }} options
 */
function cleanEdgeConnectedWhite(imageData, { seedCenter = false } = {}) {
  const { data, width, height } = imageData;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx) => {
    const p = idx * 4;
    const a = data[p + 3];
    if (a <= 16) return true; // 이미 투명한 외곽 픽셀은 통과
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    // 순수/거의 흰색이면서 채도가 매우 낮은 픽셀만 배경 후보로 판정
    return min >= 235 && max - min <= 24;
  };

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (!isBgCandidate(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  // 네 가장자리 시드 추가
  for (let x = 0; x < width; x += 1) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  // 불고리 중앙 구멍 시드 (흰색이 남아 있는 경우 중앙 구멍도 깔끔히 비움)
  if (seedCenter) {
    const cx = Math.floor(width * 0.5);
    const cy = Math.floor(height * 0.5);
    enqueue(cx, cy);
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

  // 흰색 픽셀이 실제로 제거된 경우 경계 1px 안티앨리어싱 부드럽게 정제
  if (removedCount > 0) {
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        if (visited[idx]) continue;
        const p = idx * 4;
        const a = data[p + 3];
        if (a <= 20) continue;

        const touchesRemoved =
          visited[idx - 1] ||
          visited[idx + 1] ||
          visited[idx - width] ||
          visited[idx + width];

        if (!touchesRemoved) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const min = Math.min(r, g, b);
        const max = Math.max(r, g, b);
        if (min >= 215 && max - min <= 34) {
          const factor = Math.max(0, (245 - min) / 30);
          data[p + 3] = Math.round(a * factor);
        }
      }
    }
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

  let removedWhitePixels = 0;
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
    removedWhitePixels = cleanEdgeConnectedWhite(imageData, {
      seedCenter: Boolean(entry.seedCenter),
    });
    ctx.putImageData(imageData, 0, 0);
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
    removedWhitePixels,
  };

  // 입체 불고리 뒷고리(좌) / 앞고리(우) 레이어 사전 분할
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
 * 6종 PNG 에셋을 모두 프리로드하고 정제된 에셋 맵을 반환합니다.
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
