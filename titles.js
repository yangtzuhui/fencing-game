// ============================================================
// 戳戳大對決｜稱號與彩蛋系統（共用模組 v10.4）
// 支援即時解鎖、NEW! 首次解鎖標籤、本機紀錄、以及從 Google 試算表歷史戰績自動解析自己與好友的稱號
// ============================================================

const TITLE_CATALOG = [
  { id: "lightning",   badge: "⚡ 閃電戳戳王",   desc: "15 秒內獲得勝利",                     secret: false, color: "#fef08a", border: "#ca8a04", text: "#713f12" },
  { id: "perfect",     badge: "✨ 完封大師",     desc: "以 5：0 完封對手獲勝",                secret: false, color: "#dbeafe", border: "#2563eb", text: "#1e3a8a" },
  { id: "clutch",      badge: "🔥 心臟超大顆",   desc: "以 5：4 驚險獲勝",                    secret: false, color: "#fee2e2", border: "#dc2626", text: "#991b1b" },
  { id: "boss_slayer", badge: "👹 魔王終結者",   desc: "打敗「魔王」難度電腦 AI",             secret: false, color: "#f3e8ff", border: "#9333ea", text: "#581c87" },
  { id: "iron_wall",   badge: "🛡️ 銅牆鐵壁",    desc: "單場格擋成功 3 次以上",               secret: false, color: "#e0f2fe", border: "#0284c7", text: "#0c4a6e" },
  { id: "parry_god",   badge: "🕊️ 佛系防守王",  desc: "單場格擋成功 5 次以上",               secret: true,  color: "#ccfbf1", border: "#0d9488", text: "#134e4a" },
  { id: "wind_step",   badge: "💨 凌波微步",     desc: "單場衝刺／急退 15 次以上",            secret: false, color: "#dcfce7", border: "#16a34a", text: "#14532d" },
  { id: "zen_walk",    badge: "🐢 佛系散步劍客", desc: "全程 0 次衝刺竟然還贏了！",           secret: true,  color: "#ecfccb", border: "#65a30d", text: "#365314" },
  { id: "poke_maniac", badge: "⚔️ 戳戳狂魔",    desc: "單場瘋狂出劍 20 次以上",              secret: true,  color: "#ffedd5", border: "#ea580c", text: "#7c2d12" },
  { id: "double_mag",  badge: "⚡ 雙燈磁鐵",     desc: "單場觸發 3 次以上雙燈對決",           secret: true,  color: "#fef9c3", border: "#d97706", text: "#78350f" },
  { id: "ringout_pro", badge: "🚧 逼退大師",     desc: "單場逼對手踩出底線 2 次以上",         secret: true,  color: "#fce7f3", border: "#db2777", text: "#831843" },
  { id: "banana_slip", badge: "🍌 地板好滑",     desc: "彩蛋：單場自己踩出底線 2 次以上",     secret: true,  color: "#fef3c7", border: "#b45309", text: "#78350f" },
  { id: "beehive",     badge: "🦔 蜂窩收集家",   desc: "彩蛋：被對手 0：5 完封（拍拍）",      secret: true,  color: "#f4f4f5", border: "#52525b", text: "#27272a" },
  { id: "first_win",   badge: "🏆 戳戳新手畢業", desc: "贏得人生第一場對戰勝利",              secret: false, color: "#dcfce7", border: "#15803d", text: "#14532d" }
];

const TITLE_BY_ID = Object.fromEntries(TITLE_CATALOG.map(t => [t.id, t]));
const TITLE_BY_BADGE = Object.fromEntries(TITLE_CATALOG.map(t => [t.badge, t]));

// 根據單場比賽結果與數據判定本場達成的所有稱號
// 若傳入 ownedIds（已擁有稱號集合），「🏆 戳戳新手畢業」拿過後便不再重複跳出
function evaluateMatchTitles(ctx) {
  // ctx: { myWin, myScore, oppScore, durationSec, mode, aiDifficulty, ownedIds, stats: { parries, dashes, attacks, ringOutsCaused, ringOutsSelf, doubleLights } }
  const unlocked = [];
  const st = ctx.stats || {};
  const ownedSet = ctx.ownedIds instanceof Set
    ? ctx.ownedIds
    : new Set(Array.isArray(ctx.ownedIds) ? ctx.ownedIds : []);

  if (ctx.myWin) {
    if (!ownedSet.has("first_win")) unlocked.push("first_win");
    if (Number(ctx.durationSec) > 0 && Number(ctx.durationSec) <= 15.0) unlocked.push("lightning");
    if (Number(ctx.myScore) === 5 && Number(ctx.oppScore) === 0) unlocked.push("perfect");
    if (Number(ctx.myScore) === 5 && Number(ctx.oppScore) === 4) unlocked.push("clutch");
    if (ctx.mode === "ai" && ctx.aiDifficulty === "hard") unlocked.push("boss_slayer");
    if ((st.dashes || 0) === 0) unlocked.push("zen_walk");
  } else {
    if (Number(ctx.myScore) === 0 && Number(ctx.oppScore) === 5) unlocked.push("beehive");
  }
  if ((st.parries || 0) >= 3) unlocked.push("iron_wall");
  if ((st.parries || 0) >= 5) unlocked.push("parry_god");
  if ((st.dashes || 0) >= 15) unlocked.push("wind_step");
  if ((st.attacks || 0) >= 20) unlocked.push("poke_maniac");
  if ((st.doubleLights || 0) >= 3) unlocked.push("double_mag");
  if ((st.ringOutsCaused || 0) >= 2) unlocked.push("ringout_pro");
  if ((st.ringOutsSelf || 0) >= 2) unlocked.push("banana_slip");

  return Array.from(new Set(unlocked)).map(id => TITLE_BY_ID[id]).filter(Boolean);
}

// 本機儲存與讀取個人稱號（讓玩家還沒存試算表前也能在主選單看到）
function getLocalTitles(playerName) {
  const key = "fencing_titles_" + String(playerName || "guest").trim();
  try {
    const arr = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function saveLocalTitles(playerName, titleObjects) {
  const key = "fencing_titles_" + String(playerName || "guest").trim();
  const prev = new Set(getLocalTitles(playerName));
  (titleObjects || []).forEach(t => prev.add(typeof t === "string" ? t : t.id));
  localStorage.setItem(key, JSON.stringify(Array.from(prev)));
}

function removeLocalTitles(playerName, titleIds) {
  const key = "fencing_titles_" + String(playerName || "guest").trim();
  const rm = new Set((titleIds || []).map(t => (typeof t === "string" ? t : t.id)).filter(Boolean));
  if (rm.size === 0) return;
  const next = getLocalTitles(playerName).filter(id => !rm.has(id));
  localStorage.setItem(key, JSON.stringify(next));
}

// 把稱號編碼進備註欄位，免改 Google Apps Script 也能雲端同步給好友看！
function formatNoteWithTitles(userNote, titleObjects) {
  const cleanNote = String(userNote || "").replace(/\s*【稱號:[^】]*】/g, "").trim();
  const badges = (titleObjects || []).map(t => (typeof t === "string" ? (TITLE_BY_ID[t]?.badge || t) : t.badge)).filter(Boolean);
  if (badges.length === 0) return cleanNote;
  const tag = `【稱號:${badges.join(",")}】`;
  return cleanNote ? `${cleanNote} ${tag}` : tag;
}

// 拆解備註中的純文字與稱號標籤
function splitNoteAndTitles(noteStr) {
  const raw = String(noteStr || "");
  const m = raw.match(/【稱號:([^】]+)】/);
  const badges = m ? m[1].split(",").map(s => s.trim()).filter(Boolean) : [];
  const text = raw.replace(/\s*【稱號:[^】]*】/g, "").trim();
  return { text, badges };
}

// 從 Google 試算表歷史戰績集合推算某位玩家（自己或好友）解鎖過的所有稱號 ID
function collectPlayerTitleIdsFromRecords(records, playerNames) {
  const nameSet = new Set((Array.isArray(playerNames) ? playerNames : [playerNames])
    .map(n => String(n || "").trim().toLowerCase()).filter(Boolean));
  const ids = new Set();
  (records || []).forEach(r => {
    const pName = String(r.player || "").trim().toLowerCase();
    if (!nameSet.has(pName)) return;

    // 1. 解析備註裡儲存的【稱號:...】
    const { badges } = splitNoteAndTitles(r.note);
    badges.forEach(b => {
      if (TITLE_BY_BADGE[b]) ids.add(TITLE_BY_BADGE[b].id);
    });

    // 2. 也從歷史比數與秒數自動補認稱號（舊紀錄也能算！）
    const isWin = r.result === "勝";
    const myS = Number(r.myScore);
    const oppS = Number(r.oppScore);
    const sec = Number(r.durationSec);
    const opp = String(r.opponent || "");
    if (isWin) {
      ids.add("first_win");
      if (sec > 0 && sec <= 15.0) ids.add("lightning");
      if (myS === 5 && oppS === 0) ids.add("perfect");
      if (myS === 5 && oppS === 4) ids.add("clutch");
      if (opp.includes("魔王")) ids.add("boss_slayer");
    } else {
      if (myS === 0 && oppS === 5) ids.add("beehive");
    }
  });
  return Array.from(ids);
}

// 渲染單個手繪風稱號貼紙 HTML（isNew = true 時附上亮眼 NEW! 首次解鎖小標籤）
function renderTitlePillHtml(titleObj, small = false, isNew = false) {
  if (!titleObj) return "";
  const pad = small ? "2px 7px" : "4px 10px";
  const fs = small ? "11px" : "12px";
  const newTag = isNew
    ? `<span style="margin-left:5px;padding:1px 5px;border-radius:999px;background:#ef4444;color:#ffffff;font-size:${small ? "9px" : "10px"};font-weight:900;letter-spacing:0.4px;line-height:1.25;border:1px solid #7f1d1d;">NEW!</span>`
    : "";
  return `<span title="${titleObj.desc}" style="display:inline-flex;align-items:center;padding:${pad};border-radius:999px;background:${titleObj.color};border:1.5px solid ${titleObj.border};color:${titleObj.text};font-size:${fs};font-weight:800;white-space:nowrap;box-shadow:1.5px 1.5px 0 rgba(39,39,42,0.16);">${titleObj.badge}${newTag}</span>`;
}
