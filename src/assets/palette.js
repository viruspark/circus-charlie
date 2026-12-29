/**
 * 서커스 v2.0 파스텔 동화 일러스트 컬러 시스템 & 그리기 보조 토큰
 * 어두운 밤 색감을 전면 폐기하고 크림·코랄·민트·스카이·피치·라벤더 톤과
 * 따뜻한 코코아 브라운 외곽선으로 화사한 HD 2D 리마스터 톤을 정의합니다.
 */

export const PASTEL_PALETTE = Object.freeze({
  // 따뜻한 외곽선 & 그림자
  INK: '#5C3A28',
  INK_SOFT: '#7C5440',
  SHADOW_SOFT: 'rgba(122, 82, 58, 0.22)',
  HIGHLIGHT_CREAM: 'rgba(255, 253, 245, 0.72)',

  // 하늘 & 구름 (원경)
  SKY_TOP: '#BFE7FF',
  SKY_MID: '#E2F4FF',
  SKY_HORIZON: '#FFF0D6',
  CLOUD_FILL: '#FFFDF8',
  CLOUD_SHADE: '#E7F1FA',

  // 대형 천막 & 깃발 가랜드 (원경)
  TENT_CREAM: '#FFF6E3',
  TENT_CREAM_SHADE: '#F2E0BF',
  TENT_CORAL: '#F48484',
  TENT_CORAL_SHADE: '#DE686D',
  TENT_MINT: '#95DFC8',
  TENT_GOLD: '#F7C96A',
  TENT_GOLD_DEEP: '#DF9F3A',
  FAR_TENT_PINK: '#FAD2D2',
  FAR_TENT_SKY: '#D4ECFA',
  FAR_TENT_LAVENDER: '#E3D8FA',
  BUNTING_COLORS: ['#F68B8B', '#8EDAC2', '#FFE082', '#C6B4F4', '#90CFF8'],

  // 밝은 관중석 & 파스텔 관중 (중경)
  STAND_WALL: '#FFF3DF',
  STAND_ARCH: '#F7DEC1',
  STAND_TIER_1: '#F4DFC8',
  STAND_TIER_2: '#EAD2BC',
  STAND_TRIM_MINT: '#97DEC7',
  STAND_TRIM_CORAL: '#F59999',
  CROWD_SKIN: ['#FFE0C4', '#FBD3B3', '#F5C6A5', '#FFE7D1'],
  CROWD_SHIRTS: ['#F58E8E', '#8AD8C0', '#96CEF8', '#CBB7F4', '#FFD67B', '#F9B0C3'],
  CROWD_HAIR: ['#6E4735', '#966246', '#4E372D', '#B67B4B'],

  // 근경 무대: 펜스, 모래 링, 거리 표지판, 도착 시상대
  FENCE_POST: '#D99968',
  FENCE_POST_LIGHT: '#EBBC91',
  FENCE_PANEL_CREAM: '#FFF5E1',
  FENCE_PANEL_CORAL: '#F7A29E',
  FENCE_PANEL_MINT: '#A7E4D0',
  SAND_TOP: '#F8E3BC',
  SAND_MID: '#F0CFA0',
  SAND_BOTTOM: '#E2B67D',
  SAND_LANE: '#FBEBD0',
  SAND_STRIPE: 'rgba(196, 138, 82, 0.24)',
  SIGN_POST: '#C68555',
  SIGN_BOARD: '#FFF8EA',
  SIGN_HEADER_CORAL: '#F28282',
  SIGN_HEADER_MINT: '#7FD1B9',
  SIGN_TEXT: '#5C3A28',
  PODIUM_TOP: '#FFE296',
  PODIUM_BODY: '#F48282',
  PODIUM_STRIPE: '#FFF5E4',
  PODIUM_RIBBON: '#8EDAC2',

  // 사자 & 꼬마 광대
  LION_FUR_TOP: '#FBC76A',
  LION_FUR_MID: '#F2A949',
  LION_FUR_SHADE: '#DC8C33',
  LION_BELLY: '#FFF0CB',
  LION_PAW: '#FDE0A6',
  LION_MANE_OUTER: '#D9723F',
  LION_MANE_INNER: '#EC8F52',
  LION_MANE_HIGHLIGHT: '#F7B06E',
  LION_NOSE: '#8E4934',
  SADDLE_MINT: '#8BD9C1',
  SADDLE_GOLD: '#F7C96A',

  CLOWN_SKIN: '#FFE1C6',
  CLOWN_CHEEK: '#F99AA4',
  CLOWN_SUIT_CORAL: '#F2747B',
  CLOWN_SUIT_SHADE: '#D95763',
  CLOWN_PANTS_SKY: '#78BEEF',
  CLOWN_RUFFLE: '#FFF9EC',
  CLOWN_HAT_SKY: '#7EC4F6',
  CLOWN_HAT_YELLOW: '#FFE084',
  CLOWN_POM: '#FFF8E8',
  CLOWN_NOSE: '#EF626C',

  // 불고리, 보너스 주머니, 테라코타 불항아리, 파티클
  HOOP_METAL: '#F6C86B',
  HOOP_METAL_SHADE: '#C98A36',
  FIRE_GLOW: 'rgba(255, 168, 86, 0.28)',
  FIRE_OUTER: '#FF7048',
  FIRE_MID: '#FFB347',
  FIRE_CORE: '#FFF6B3',
  POUCH_GOLD: '#FFE07A',
  POUCH_GOLD_DEEP: '#E9AA3B',
  POUCH_RIBBON: '#F27781',
  POT_TERRACOTTA: '#E4896B',
  POT_TERRACOTTA_SHADE: '#C96C50',
  POT_CREAM: '#FFF3DC',
  POT_MINT: '#8CD7BF',
  POT_GOLD: '#F6C969',

  // 파티클 & 팝업
  DUST_CREAM: '#FFF4DC',
  SPARKLE_COLORS: ['#FFE074', '#FF8E97', '#8AE2C7', '#90D2FF', '#D2B9FF'],
  POPUP_SCORE: '#5C3A28',
  POPUP_SCORE_FILL: '#FFF6D6',
  POPUP_BONUS_FILL: '#FFE078',
  POPUP_ALERT_FILL: '#FF868C',
});

/**
 * 파스텔 쇼케이스 스와치 메타데이터
 */
export const PALETTE_SWATCHES = Object.freeze([
  { name: '크림 아이보리', hex: '#FFF8EC' },
  { name: '소프트 코랄', hex: '#F48484' },
  { name: '파스텔 민트', hex: '#8EDAC2' },
  { name: '스카이 블루', hex: '#90CFF8' },
  { name: '피치 옐로우', hex: '#FFE084' },
  { name: '소프트 라벤더', hex: '#C6B4F4' },
  { name: '테라코타', hex: '#E4896B' },
  { name: '코코아 외곽선', hex: '#5C3A28' },
]);

/**
 * 동화풍 따뜻한 갈색 외곽선 스타일을 컨텍스트에 적용합니다.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} [lineWidth=2.5]
 * @param {string} [color]
 */
export function applyStorybookStroke(ctx, lineWidth = 2.4, color = PASTEL_PALETTE.INK) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}
