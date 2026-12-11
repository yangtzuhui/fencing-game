// ============================================================
// 擊劍場地預設座標與手繪圖片設定（layout.js）
// 管理員在 game.html 後台儲存後，會優先讀取 Google 試算表「網站設定」裡的最新版！
// ============================================================
const DEFAULT_LAYOUT = {
  floorY: 485,
  leftBound: 95,
  rightBound: 1105,
  p1StartX: 420,
  p2StartX: 780,
  fencerSize: 230,
  bgSrc: "bg.png",
  leftLightSrc: "light_left.png",
  rightLightSrc: "light_right.png",
  arrowSrc: "arrow.png",
  sparkSrc: "spark.png",
  leftLight:  { x: 375, y: 42, w: 120, h: 68 },
  rightLight: { x: 705, y: 42, w: 120, h: 68 },
  leftNum:    { x: 515, y: 36, w: 72,  h: 82 },
  rightNum:   { x: 613, y: 36, w: 72,  h: 82 },
  sprites: {
    p1_idle:   "p1_idle.png",
    p1_attack: "p1_attack.png",
    p1_parry:  "p1_parry.png",
    p1_dash:   "p1_dash.png",
    p2_idle:   "p2_idle.png",
    p2_attack: "p2_attack.png",
    p2_parry:  "p2_parry.png",
    p2_dash:   "p2_dash.png"
  },
  bladeTip: {
    p1Src: "",
    p2Src: "",
    w: 72,
    h: 36,
    offsetX: 95,
    offsetY: -125,
    attackOffsetX: 145,
    attackOffsetY: -118
  },
  digits: {
    "0": "num_0.png",
    "1": "num_1.png",
    "2": "num_2.png",
    "3": "num_3.png",
    "4": "num_4.png",
    "5": "num_5.png"
  }
};

function mergeLayout(saved) {
  if (!saved) return JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  return {
    ...JSON.parse(JSON.stringify(DEFAULT_LAYOUT)),
    ...saved,
    leftLight:  { ...DEFAULT_LAYOUT.leftLight,  ...(saved.leftLight  || {}) },
    rightLight: { ...DEFAULT_LAYOUT.rightLight, ...(saved.rightLight || {}) },
    leftNum:    { ...DEFAULT_LAYOUT.leftNum,    ...(saved.leftNum    || {}) },
    rightNum:   { ...DEFAULT_LAYOUT.rightNum,   ...(saved.rightNum   || {}) },
    sprites:    { ...DEFAULT_LAYOUT.sprites,    ...(saved.sprites    || {}) },
    bladeTip:   { ...DEFAULT_LAYOUT.bladeTip,   ...(saved.bladeTip   || {}) },
    digits:     { ...DEFAULT_LAYOUT.digits,     ...(saved.digits     || {}) }
  };
}

function getLayout() {
  try {
    return mergeLayout(JSON.parse(localStorage.getItem("fencing_custom_layout") || "null"));
  } catch {
    return mergeLayout(null);
  }
}

function saveLayoutLocal(layoutObj) {
  localStorage.setItem("fencing_custom_layout", JSON.stringify(layoutObj));
}

function resetLayoutLocal() {
  localStorage.removeItem("fencing_custom_layout");
  return mergeLayout(null);
}
