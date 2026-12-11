// ============================================================
// 擊劍場地預設座標與手繪圖片設定（layout.js｜手繪鉛筆速寫風）
// 預設比例對齊高台劍道、中央立柱記分板與左右雙立燈塔！
// ============================================================
const DEFAULT_LAYOUT = {
  floorY: 445,
  leftBound: 150,
  rightBound: 1050,
  p1StartX: 430,
  p2StartX: 770,
  fencerSize: 190,
  bgSrc: "bg.png",
  leftLightSrc: "light_left.png",
  rightLightSrc: "light_right.png",
  arrowSrc: "arrow.png",
  sparkSrc: "spark.png",
  leftLight:  { x: 468, y: 60,  w: 28, h: 108 },
  rightLight: { x: 704, y: 60,  w: 28, h: 108 },
  leftNum:    { x: 492, y: 184, w: 86, h: 86  },
  rightNum:   { x: 622, y: 184, w: 86, h: 86  },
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
    w: 64,
    h: 32,
    offsetX: 96,
    offsetY: -98,
    attackOffsetX: 146,
    attackOffsetY: -98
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
