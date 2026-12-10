// ============================================================
// 全站通用「🛠️ 後台視覺化編輯器」(admin_editor.js)
// 只有 Google 試算表「帳號」分頁裡『權限』為 admin 的帳號才看得到編輯按鈕！
// 支援：修改文字內容、拖曳區塊位置、更換背景圖、自由新增/移動/縮放貼圖，
// 並一鍵同步存進 Google 試算表的「網站設定」分頁！
// ============================================================
(function () {
  const PAGE_KEY = document.body.dataset.pageKey || "page";
  let pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [] };
  let isEditing = false;
  let activeStickerId = null;

  function cacheKey() { return "fencing_site_cfg_" + PAGE_KEY; }

  function loadLocalCache() {
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey()) || "null");
      if (c) pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], ...c };
    } catch {}
  }

  function applyPageConfig() {
    // 1. 套用背景圖
    const bgEl = document.querySelector(".bg-layer");
    if (bgEl && pageConfig.bgImage) {
      bgEl.style.backgroundImage = `url("${pageConfig.bgImage}")`;
    }

    // 2. 套用文字內容
    document.querySelectorAll("[data-edit-text]").forEach(el => {
      const k = el.dataset.editText;
      if (pageConfig.texts && pageConfig.texts[k] !== undefined) {
        el.textContent = pageConfig.texts[k];
      }
    });

    // 3. 套用元素拖曳位置
    document.querySelectorAll("[data-edit-pos]").forEach(el => {
      const k = el.dataset.editPos;
      const pos = pageConfig.positions && pageConfig.positions[k];
      if (pos) {
        el.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      } else {
        el.style.transform = "";
      }
    });

    // 4. 繪製自訂圖片圖層（貼圖）
    renderStickers();
  }

  function ensureStickerLayer() {
    let layer = document.getElementById("customStickerLayer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "customStickerLayer";
      layer.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:3;overflow:hidden;";
      document.body.appendChild(layer);
    }
    return layer;
  }

  function renderStickers() {
    const layer = ensureStickerLayer();
    layer.innerHTML = "";
    (pageConfig.stickers || []).forEach(st => {
      const wrap = document.createElement("div");
      wrap.dataset.stickerId = st.id;
      wrap.style.cssText = `
        position:absolute; left:${st.x}px; top:${st.y}px; width:${st.w}px;
        pointer-events:${isEditing ? "auto" : "none"};
        cursor:${isEditing ? "move" : "default"};
        outline:${isEditing && activeStickerId === st.id ? "2px dashed #fbbf24" : (isEditing ? "1px dashed rgba(255,255,255,0.5)" : "none")};
      `;
      const img = document.createElement("img");
      img.src = st.src;
      img.alt = st.src;
      img.style.cssText = "width:100%;height:auto;display:block;pointer-events:none;";
      wrap.appendChild(img);

      if (isEditing) {
        wrap.addEventListener("mousedown", e => {
          e.stopPropagation();
          activeStickerId = st.id;
          syncStickerControls();
          renderStickers();
          const startX = e.clientX, startY = e.clientY;
          const origX = st.x, origY = st.y;
          function onMove(ev) {
            st.x = Math.round(origX + (ev.clientX - startX));
            st.y = Math.round(origY + (ev.clientY - startY));
            const cur = document.querySelector(`[data-sticker-id="${st.id}"]`);
            if (cur) { cur.style.left = st.x + "px"; cur.style.top = st.y + "px"; }
          }
          function onUp() {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
          }
          window.addEventListener("mousemove", onMove);
          window.addEventListener("mouseup", onUp);
        });
      }
      layer.appendChild(wrap);
    });
  }

  function enableElementDragAndTextEdit(on) {
    document.querySelectorAll("[data-edit-text]").forEach(el => {
      el.contentEditable = on ? "true" : "false";
      el.style.outline = on ? "1.5px dashed #fbbf24" : "";
      el.style.borderRadius = on ? "4px" : "";
      if (on && !el._boundText) {
        el._boundText = true;
        el.addEventListener("input", () => {
          pageConfig.texts[el.dataset.editText] = el.textContent;
        });
      }
    });

    document.querySelectorAll("[data-edit-pos]").forEach(el => {
      el.style.outline = on ? "2px dashed #38bdf8" : "";
      el.style.cursor = on ? "grab" : "";
      if (on && !el._boundDrag) {
        el._boundDrag = true;
        el.addEventListener("mousedown", e => {
          if (!isEditing) return;
          if (e.target.closest("[contenteditable='true']") || ["INPUT", "BUTTON", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
          e.preventDefault();
          const k = el.dataset.editPos;
          const cur = (pageConfig.positions && pageConfig.positions[k]) || { x: 0, y: 0 };
          const sx = e.clientX, sy = e.clientY;
          const ox = cur.x, oy = cur.y;
          function onMove(ev) {
            const nx = Math.round(ox + (ev.clientX - sx));
            const ny = Math.round(oy + (ev.clientY - sy));
            pageConfig.positions[k] = { x: nx, y: ny };
            el.style.transform = `translate(${nx}px, ${ny}px)`;
          }
          function onUp() {
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onUp);
          }
          window.addEventListener("mousemove", onMove);
          window.addEventListener("mouseup", onUp);
        });
      }
    });
  }

  function buildAdminUI() {
    // 浮動開啟按鈕（僅管理員會生成）
    const fab = document.createElement("button");
    fab.id = "adminFabBtn";
    fab.textContent = "🛠️ 後台布置（管理員）";
    fab.style.cssText = `
      position:fixed; right:18px; bottom:18px; z-index:9999;
      padding:10px 16px; border-radius:999px; border:2px solid #fde68a;
      background:#f59e0b; color:#0f172a; font-weight:800; font-size:13px;
      cursor:pointer; box-shadow:0 8px 24px rgba(0,0,0,0.45);
    `;
    fab.onclick = toggleAdminPanel;
    document.body.appendChild(fab);

    const bar = document.createElement("div");
    bar.id = "adminToolbar";
    bar.style.cssText = `
      position:fixed; left:16px; right:16px; bottom:68px; z-index:9998;
      background:rgba(15,23,42,0.96); border:2px solid #f59e0b; border-radius:14px;
      padding:14px 16px; color:#f8fafc; font-family:sans-serif; font-size:13px;
      display:none; box-shadow:0 12px 40px rgba(0,0,0,0.6); max-width:980px; margin:0 auto;
    `;
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <strong style="color:#fde68a;">🛠️ 全站後台模式（${PAGE_KEY} 頁）｜點黃框直接改文字 · 拖藍框移動位置</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="admSaveBtn" style="background:#10b981;color:#0f172a;border:none;padding:7px 14px;border-radius:8px;font-weight:700;cursor:pointer;">💾 同步存到 Google 試算表</button>
          <button id="admResetBtn" style="background:#334155;color:#f8fafc;border:none;padding:7px 12px;border-radius:8px;cursor:pointer;">↩️ 恢復本頁預設</button>
        </div>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
        <span>🖼️ 背景圖片：</span>
        <input id="admBgInput" type="text" placeholder="輸入圖片檔名（如 login_bg.png）或網址" style="flex:1;min-width:200px;padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin:0;" />
        <button id="admBgApply" style="background:#3b82f6;color:#fff;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;">套用背景</button>
      </div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <span>✨ 新增圖片圖層：</span>
        <input id="admStickerInput" type="text" placeholder="輸入去背 PNG 檔名（如 logo.png）或網址" style="flex:1;min-width:180px;padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#fff;margin:0;" />
        <button id="admAddSticker" style="background:#f59e0b;color:#0f172a;border:none;padding:6px 12px;border-radius:6px;font-weight:700;cursor:pointer;">＋ 放到畫面上</button>
        <span id="admStickerSizeWrap" style="display:none;align-items:center;gap:6px;">
          寬度 <input id="admStickerW" type="range" min="40" max="700" style="width:110px;margin:0;" />
          <button id="admDelSticker" style="background:#ef4444;color:#fff;border:none;padding:5px 10px;border-radius:6px;cursor:pointer;">刪除選中圖片</button>
        </span>
      </div>
      <div id="admMsg" style="margin-top:8px;color:#34d399;min-height:18px;"></div>
    `;
    document.body.appendChild(bar);

    document.getElementById("admBgApply").onclick = () => {
      pageConfig.bgImage = document.getElementById("admBgInput").value.trim();
      applyPageConfig();
      setMsg("已預覽背景圖，記得按「同步存到 Google 試算表」才會永久生效！");
    };
    document.getElementById("admAddSticker").onclick = () => {
      const src = document.getElementById("admStickerInput").value.trim();
      if (!src) return;
      const st = { id: "st_" + Date.now(), src, x: 120, y: 120, w: 220 };
      pageConfig.stickers.push(st);
      activeStickerId = st.id;
      document.getElementById("admStickerInput").value = "";
      syncStickerControls();
      renderStickers();
      setMsg("已放上圖片！用滑鼠直接拖曳它，或拉動寬度滑桿縮放。");
    };
    document.getElementById("admStickerW").oninput = e => {
      const st = (pageConfig.stickers || []).find(x => x.id === activeStickerId);
      if (st) { st.w = Number(e.target.value); renderStickers(); }
    };
    document.getElementById("admDelSticker").onclick = () => {
      pageConfig.stickers = (pageConfig.stickers || []).filter(x => x.id !== activeStickerId);
      activeStickerId = null;
      syncStickerControls();
      renderStickers();
    };
    document.getElementById("admResetBtn").onclick = async () => {
      pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [] };
      localStorage.removeItem(cacheKey());
      applyPageConfig();
      setMsg("已清空本頁客製化設定，按「同步存到 Google 試算表」即可套用給所有人。");
    };
    document.getElementById("admSaveBtn").onclick = saveToCloud;
  }

  function syncStickerControls() {
    const wrap = document.getElementById("admStickerSizeWrap");
    const st = (pageConfig.stickers || []).find(x => x.id === activeStickerId);
    if (!wrap) return;
    if (st) {
      wrap.style.display = "inline-flex";
      document.getElementById("admStickerW").value = st.w;
    } else {
      wrap.style.display = "none";
    }
  }

  function setMsg(text, isErr = false) {
    const el = document.getElementById("admMsg");
    if (el) { el.style.color = isErr ? "#f87171" : "#34d399"; el.textContent = text; }
  }

  function toggleAdminPanel() {
    isEditing = !isEditing;
    document.getElementById("adminToolbar").style.display = isEditing ? "block" : "none";
    document.getElementById("adminFabBtn").textContent = isEditing ? "✅ 關閉後台模式" : "🛠️ 後台布置（管理員）";
    document.getElementById("admBgInput").value = pageConfig.bgImage || "";
    enableElementDragAndTextEdit(isEditing);
    renderStickers();
    // 若在載入頁，開啟後台時暫停自動跳轉
    window.__ADMIN_PAUSED__ = isEditing;
  }

  async function saveToCloud() {
    const user = getLoggedUser();
    if (!user) { setMsg("請先登入管理員帳號！", true); return; }
    localStorage.setItem(cacheKey(), JSON.stringify(pageConfig));
    setMsg("正在同步儲存到 Google 試算表...");
    const res = await apiPost({
      action: "saveSiteConfig",
      username: user.username,
      pageKey: PAGE_KEY,
      config: pageConfig
    });
    setMsg(res.ok ? "✅ " + res.message : "❌ " + res.message, !res.ok);
  }

  async function initAdminEditor() {
    loadLocalCache();
    applyPageConfig();

    // 從 Google 試算表讀取最新全站設定（讓所有玩家都看到管理員排好的畫面）
    if (typeof getApiUrl === "function" && getApiUrl()) {
      const cfgRes = await apiGet({ action: "getSiteConfig" });
      if (cfgRes.ok && cfgRes.configs && cfgRes.configs[PAGE_KEY]) {
        pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], ...cfgRes.configs[PAGE_KEY] };
        localStorage.setItem(cacheKey(), JSON.stringify(pageConfig));
        applyPageConfig();
      }
      // 即時驗證目前登入帳號是不是試算表裡的 admin
      await refreshUserRole();
    }

    if (typeof isAdminUser === "function" && isAdminUser()) {
      buildAdminUI();
    }
  }

  window.addEventListener("DOMContentLoaded", initAdminEditor);
})();
