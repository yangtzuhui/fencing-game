// ============================================================
// 擊劍場地預設座標與圖片檔名設定（layout.js）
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
  leftLight:  { x: 375, y: 42, w: 120, h: 68 },
  rightLight: { x: 705, y: 42, w: 120, h: 68 },
  leftNum:    { x: 515, y: 36, w: 72,  h: 82 },
  rightNum:   { x: 613, y: 36, w: 72,  h: 82 }
};

function mergeLayout(saved) {
  if (!saved) return JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  return {
    ...JSON.parse(JSON.stringify(DEFAULT_LAYOUT)),
    ...saved,
    leftLight:  { ...DEFAULT_LAYOUT.leftLight,  ...(saved.leftLight  || {}) },
    rightLight: { ...DEFAULT_LAYOUT.rightLight, ...(saved.rightLight || {}) },
    leftNum:    { ...DEFAULT_LAYOUT.leftNum,    ...(saved.leftNum    || {}) },
    rightNum:   { ...DEFAULT_LAYOUT.rightNum,   ...(saved.rightNum   || {}) }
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
