// ============================================================
// 全站萬能「🛠️ 後台視覺化編輯器」(admin_editor.js v6.1)
// 只有 Google 試算表「帳號」分頁裡『權限』為 admin 的帳號才看得到編輯按鈕！
// 功能：全站從頭到尾「所有」部件與文字皆可：
//   1. 直接滑鼠拖曳移動位置與縮放大小
//   2. 直接更改文字內容、顏色與字體大小
//   3. 一鍵換成手繪圖檔（覆蓋成圖片按鈕／圖片標題，或設為區塊背景圖）
//   4. 更換整頁背景圖、自由新增貼圖圖層，並一鍵同步存進 Google 試算表！
// ============================================================
(function () {
  const PAGE_KEY = document.body.dataset.pageKey || "page";
  let pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], items: {} };
  let isEditing = false;
  let allowNormalClick = false;
  let selectedUid = null;
  let activeStickerId = null;

  function cacheKey() { return "fencing_site_cfg_" + PAGE_KEY; }

  function loadLocalCache() {
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey()) || "null");
      if (c) pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], items: {}, ...c, items: c.items || {} };
    } catch {}
  }

  function isEditorInternal(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest("#adminToolbar, #adminFabBtn, #editorBar, #customStickerLayer")) return true;
    const tag = el.tagName;
    if (["SCRIPT", "STYLE", "LINK", "META", "HTML", "HEAD", "BODY", "CANVAS", "BR", "HR"].includes(tag)) return true;
    if (el.classList.contains("bg-layer") || el.classList.contains("overlay")) return true;
    return false;
  }

  function assignAllEditableUids() {
    const selector = [
      "[data-uid]", "[data-edit-text]", "[data-edit-pos]",
      "h1", "h2", "h3", "p", "label", "button", "a", "th",
      ".card", ".panel", ".modal", ".tab", ".nav-tab", ".mode-card",
      ".meta-pill", ".user-badge", ".banner", ".icon", ".sub", ".pct",
      ".bar-bg", ".controls-hint", ".online-box", ".room-code-big"
    ].join(",");

    let autoIdx = 0;
    document.querySelectorAll(selector).forEach(el => {
      if (isEditorInternal(el)) return;
      if (!el.dataset.uid) {
        if (el.id) el.dataset.uid = "id_" + el.id;
        else if (el.dataset.editText) el.dataset.uid = "txt_" + el.dataset.editText;
        else if (el.dataset.editPos) el.dataset.uid = "pos_" + el.dataset.editPos;
        else el.dataset.uid = "auto_" + el.tagName.toLowerCase() + "_" + (++autoIdx);
      }
      if (el.dataset.origSaved !== "1") {
        el.dataset.origSaved = "1";
        // 只針對沒有子元素的純文字/按鈕元素備份 innerHTML，避免覆蓋父容器時破壞子元件綁定
        if (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA") {
          el.dataset.origHtml = el.innerHTML;
        }
      }
    });
  }

  function getAllEditableEls() {
    return Array.from(document.querySelectorAll("[data-uid]")).filter(el => !isEditorInternal(el));
  }

  function findElByUid(uid) {
    if (!uid) return null;
    return document.querySelector(`[data-uid="${CSS.escape(uid)}"]`);
  }

  // 安全還原：只還原真正被編輯器改動過的元素與屬性，絕不破壞未編輯的父容器或動態進度條
  function restoreElementToOriginal(el) {
    if (!el) return;
    if (el.dataset.admHtmlDirty === "1") {
      if (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA" && el.dataset.origHtml !== undefined) {
        el.innerHTML = el.dataset.origHtml;
      }
      delete el.dataset.admHtmlDirty;
    }
    if (el.dataset.admStyleDirty === "1") {
      el.style.transform = "";
      el.style.transformOrigin = "";
      el.style.color = "";
      el.style.fontSize = "";
      el.style.backgroundImage = "";
      el.style.backgroundSize = "";
      el.style.backgroundPosition = "";
      el.style.backgroundRepeat = "";
      if (el.classList.contains("adm-img-replaced")) {
        el.style.background = "";
        el.style.border = "";
        el.style.boxShadow = "";
        el.style.padding = "";
        el.classList.remove("adm-img-replaced");
      }
      delete el.dataset.admStyleDirty;
    }
  }

  function applySingleItem(el, item) {
    if (!el) return;
    restoreElementToOriginal(el);
    if (!item) return;

    const isVoid = ["INPUT", "TEXTAREA", "IMG"].includes(el.tagName);

    // 1. 換成手繪圖檔（覆蓋成圖片 或 設為背景圖）
    if (item.imgSrc && item.imgSrc.trim()) {
      const src = item.imgSrc.trim();
      el.dataset.admStyleDirty = "1";
      if (item.imgMode === "bg" || isVoid) {
        el.style.backgroundImage = `url("${src}")`;
        el.style.backgroundSize = "100% 100%";
        el.style.backgroundPosition = "center";
        el.style.backgroundRepeat = "no-repeat";
      } else {
        el.dataset.admHtmlDirty = "1";
        el.classList.add("adm-img-replaced");
        el.style.background = "transparent";
        el.style.border = "none";
        el.style.boxShadow = "none";
        el.style.padding = "0";
        const wStyle = item.imgW && Number(item.imgW) > 0 ? `${Number(item.imgW)}px` : "100%";
        el.innerHTML = `<img src="${src.replace(/"/g, "&quot;")}" alt="" style="display:block;width:${wStyle};max-width:100%;height:auto;pointer-events:none;margin:0 auto;" />`;
      }
    } else if (item.text !== undefined && item.text !== null && !isVoid) {
      el.dataset.admHtmlDirty = "1";
      el.textContent = item.text;
    }

    // 2. 文字顏色與字體大小
    if (item.color) {
      el.dataset.admStyleDirty = "1";
      el.style.color = item.color;
    }
    if (item.fontSize && Number(item.fontSize) > 0) {
      el.dataset.admStyleDirty = "1";
      el.style.fontSize = Number(item.fontSize) + "px";
    }

    // 3. 位移與縮放
    const x = Number(item.x || 0);
    const y = Number(item.y || 0);
    const sc = Number(item.scale || 1);
    if (x !== 0 || y !== 0 || sc !== 1) {
      el.dataset.admStyleDirty = "1";
      el.style.transform = `translate(${x}px, ${y}px) scale(${sc})`;
      el.style.transformOrigin = "center center";
    }
  }

  function applyPageConfig() {
    assignAllEditableUids();

    // 1. 套用背景圖
    const bgEl = document.querySelector(".bg-layer");
    if (bgEl) {
      if (pageConfig.bgImage) bgEl.style.backgroundImage = `url("${pageConfig.bgImage}")`;
      else bgEl.style.backgroundImage = "";
    }

    // 2. 只還原之前被編輯器改動過的元素
    getAllEditableEls().forEach(el => restoreElementToOriginal(el));

    // 相容舊版 texts / positions
    document.querySelectorAll("[data-edit-text]").forEach(el => {
      const k = el.dataset.editText;
      if (pageConfig.texts && pageConfig.texts[k] !== undefined) {
        el.dataset.admHtmlDirty = "1";
        el.textContent = pageConfig.texts[k];
      }
    });
    document.querySelectorAll("[data-edit-pos]").forEach(el => {
      const k = el.dataset.editPos;
      const pos = pageConfig.positions && pageConfig.positions[k];
      if (pos && (pos.x || pos.y)) {
        el.dataset.admStyleDirty = "1";
        el.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      }
    });

    // 套用新版萬能 items 設定
    const items = pageConfig.items || {};
    Object.keys(items).forEach(uid => {
      const el = findElByUid(uid);
      if (el) applySingleItem(el, items[uid]);
    });

    if (isEditing) refreshEditingOutlines();
    renderStickers();
  }

  function refreshEditingOutlines() {
    getAllEditableEls().forEach(el => {
      if (!isEditing) {
        el.classList.remove("adm-editable-hover", "adm-selected-el");
        return;
      }
      el.classList.add("adm-editable-hover");
      el.classList.toggle("adm-selected-el", el.dataset.uid === selectedUid);
    });
  }

  function ensureEditorStyles() {
    if (document.getElementById("admDynamicStyle")) return;
    const st = document.createElement("style");
    st.id = "admDynamicStyle";
    st.textContent = `
      .adm-editable-hover { outline: 1px dashed rgba(56, 189, 248, 0.45) !important; cursor: move !important; }
      .adm-editable-hover:hover { outline: 2px dashed #fbbf24 !important; }
      .adm-selected-el { outline: 2.5px solid #f59e0b !important; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.35) !important; }
      #adminToolbar input[type="text"], #adminToolbar input[type="number"], #adminToolbar select {
        padding: 5px 8px; border-radius: 6px; border: 1px solid #475569;
        background: #1e293b; color: #fff; font-size: 12px; margin: 0;
      }
      #adminToolbar button {
        padding: 5px 10px; border-radius: 6px; border: none; font-size: 12px;
        font-weight: 700; cursor: pointer;
      }
    `;
    document.head.appendChild(st);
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
        pointer-events:${isEditing && !allowNormalClick ? "auto" : "none"};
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
          if (allowNormalClick) return;
          e.stopPropagation();
          e.preventDefault();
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

  function getOrCreateItem(uid) {
    if (!pageConfig.items) pageConfig.items = {};
    if (!pageConfig.items[uid]) pageConfig.items[uid] = { x: 0, y: 0, scale: 1 };
    return pageConfig.items[uid];
  }

  function selectElement(el) {
    if (!el || isEditorInternal(el)) return;
    selectedUid = el.dataset.uid;
    refreshEditingOutlines();
    syncInspectorUI();
  }

  function bindGlobalSelectionAndDrag() {
    document.addEventListener("click", e => {
      if (!isEditing || allowNormalClick) return;
      if (isEditorInternal(e.target)) return;
      const target = e.target.closest("[data-uid]");
      if (!target || isEditorInternal(target)) return;
      e.preventDefault();
      e.stopPropagation();
      selectElement(target);
    }, true);

    document.addEventListener("mousedown", e => {
      if (!isEditing || allowNormalClick) return;
      if (e.button !== 0) return;
      if (isEditorInternal(e.target)) return;
      const target = e.target.closest("[data-uid]");
      if (!target || isEditorInternal(target)) return;

      e.preventDefault();
      e.stopPropagation();
      selectElement(target);

      const uid = target.dataset.uid;
      const item = getOrCreateItem(uid);
      const sx = e.clientX, sy = e.clientY;
      const ox = Number(item.x || 0), oy = Number(item.y || 0);

      function onMove(ev) {
        item.x = Math.round(ox + (ev.clientX - sx));
        item.y = Math.round(oy + (ev.clientY - sy));
        const sc = Number(item.scale || 1);
        target.dataset.admStyleDirty = "1";
        target.style.transform = `translate(${item.x}px, ${item.y}px) scale(${sc})`;
        target.style.transformOrigin = "center center";
        const posLbl = document.getElementById("admPosLbl");
        if (posLbl) posLbl.textContent = `X:${item.x}, Y:${item.y}`;
      }
      function onUp() {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      }
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    }, true);
  }

  function pickLocalImage(maxDim, onDone) {
    let picker = document.getElementById("admHiddenFilePicker");
    if (!picker) {
      picker = document.createElement("input");
      picker.id = "admHiddenFilePicker";
      picker.type = "file";
      picker.accept = "image/*";
      picker.style.display = "none";
      document.body.appendChild(picker);
    }
    picker.value = "";
    picker.onchange = () => {
      const file = picker.files && picker.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const cw = Math.max(1, Math.round(img.width * scale));
          const ch = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement("canvas");
          c.width = cw; c.height = ch;
          c.getContext("2d").drawImage(img, 0, 0, cw, ch);
          onDone(c.toDataURL("image/png"));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    };
    picker.click();
  }

  function syncInspectorUI() {
    const box = document.getElementById("admInspector");
    const hint = document.getElementById("admSelectHint");
    if (!box) return;
    const el = findElByUid(selectedUid);
    if (!el) {
      box.style.display = "none";
      if (hint) hint.style.display = "block";
      return;
    }
    box.style.display = "block";
    if (hint) hint.style.display = "none";

    const item = (pageConfig.items && pageConfig.items[selectedUid]) || {};
    const labelText = (el.textContent || "").trim().slice(0, 18) || el.tagName;
    document.getElementById("admSelName").textContent = `目前選中：${labelText} (${selectedUid})`;
    document.getElementById("admPosLbl").textContent = `X:${item.x || 0}, Y:${item.y || 0}`;
    document.getElementById("admItemText").value = item.text !== undefined ? item.text : (el.textContent || "").trim();
    document.getElementById("admItemImg").value = item.imgSrc || "";
    document.getElementById("admItemImgMode").value = item.imgMode || "replace";
    document.getElementById("admItemImgW").value = item.imgW || 0;
    document.getElementById("admItemScale").value = item.scale || 1;
    document.getElementById("admItemScaleVal").textContent = Math.round((item.scale || 1) * 100) + "%";
    document.getElementById("admItemColor").value = item.color || "#f8fafc";
    document.getElementById("admItemFontSz").value = item.fontSize || "";
  }

  function buildAdminUI() {
    ensureEditorStyles();
    bindGlobalSelectionAndDrag();

    const fab = document.createElement("button");
    fab.id = "adminFabBtn";
    fab.textContent = "🛠️ 全站後台布置（管理員）";
    fab.style.cssText = `
      position:fixed; right:18px; bottom:18px; z-index:9999;
      padding:10px 16px; border-radius:999px; border:2px solid #fde68a;
      background:#f59e0b; color:#0f172a; font-weight:800; font-size:13px;
      cursor:pointer; box-shadow:0 8px 24px rgba(0,0,0,0.45);
    `;
    fab.onclick = toggleAdminPanel;
    document.body.appendChild(fab);

    const isGamePage = PAGE_KEY === "game_ui";
    const modalPreviewBtns = isGamePage ? `
      <button id="admPreviewEndModal" style="background:#6366f1;color:#fff;">👁️ 預覽結算畫面</button>
      <button id="admPreviewOnlineModal" style="background:#0284c7;color:#fff;">👁️ 預覽線上房間彈窗</button>
    ` : "";

    const bar = document.createElement("div");
    bar.id = "adminToolbar";
    bar.style.cssText = `
      position:fixed; left:12px; right:12px; bottom:66px; z-index:9998;
      background:rgba(15,23,42,0.97); border:2px solid #f59e0b; border-radius:14px;
      padding:12px 14px; color:#f8fafc; font-family:sans-serif; font-size:12px;
      display:none; box-shadow:0 12px 40px rgba(0,0,0,0.7); max-width:1080px; margin:0 auto;
      max-height:52vh; overflow-y:auto;
    `;
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <strong style="color:#fde68a;font-size:13px;">🛠️ 全站萬能後台（${PAGE_KEY} 頁）｜直接點畫面上「任何部件或文字」即可拖曳移動、改字或換成手繪圖檔！</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${modalPreviewBtns}
          <button id="admToggleClickMode" style="background:#334155;color:#fde68a;border:1px solid #f59e0b;">🖱️ 暫時允許點擊切換分頁：關</button>
          <button id="admSaveBtn" style="background:#10b981;color:#0f172a;">💾 同步存到 Google 試算表</button>
          <button id="admResetBtn" style="background:#475569;color:#f8fafc;">↩️ 恢復本頁預設</button>
        </div>
      </div>

      <div id="admSelectHint" style="padding:8px 10px;border-radius:8px;background:rgba(56,189,248,0.12);border:1px dashed #38bdf8;color:#bae6fd;margin-bottom:8px;">
        👆 請直接點擊或拖曳畫面上的任何按鈕、標題、卡片、文字或彈窗部件，下方會顯示專屬編輯列！
      </div>

      <div id="admInspector" style="display:none;padding:10px;border-radius:10px;background:rgba(245,158,11,0.1);border:1px solid #f59e0b;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          <strong id="admSelName" style="color:#fde68a;"></strong>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <span id="admPosLbl" style="color:#93c5fd;font-family:monospace;">X:0, Y:0</span>
            <button id="admResetPos" style="background:#334155;color:#fff;">位置歸零</button>
            <button id="admResetOne" style="background:#b91c1c;color:#fff;">還原此部件</button>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
          <span>✏️ 文字：</span>
          <input id="admItemText" type="text" placeholder="輸入新文字..." style="flex:1;min-width:160px;" />
          <button id="admApplyText" style="background:#3b82f6;color:#fff;">套用文字</button>
          <span>字色</span><input id="admItemColor" type="color" style="width:30px;height:26px;padding:0;border:none;background:none;cursor:pointer;" />
          <span>字級</span><input id="admItemFontSz" type="number" min="10" max="96" placeholder="預設" style="width:62px;" />
          <span>縮放</span><input id="admItemScale" type="range" min="0.4" max="2.5" step="0.05" value="1" style="width:90px;" /><span id="admItemScaleVal">100%</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <span>🖼️ 換成手繪圖檔：</span>
          <input id="admItemImg" type="text" placeholder="輸入檔名（如 btn.png）或按右側上傳" style="flex:1;min-width:160px;" />
          <button id="admUploadItemImg" style="background:#0ea5e9;color:#fff;">📁 上傳圖片</button>
          <select id="admItemImgMode">
            <option value="replace">覆蓋成圖片（隱藏原文字/框）</option>
            <option value="bg">設為背景圖（保留文字）</option>
          </select>
          <span>圖寬(0=自動)</span><input id="admItemImgW" type="number" min="0" max="900" style="width:64px;" />
          <button id="admApplyItemImg" style="background:#f59e0b;color:#0f172a;">套用圖片</button>
          <button id="admClearItemImg" style="background:#334155;color:#f8fafc;">移除圖片</button>
        </div>
      </div>

      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
        <span>🏞️ 整頁背景：</span>
        <input id="admBgInput" type="text" placeholder="輸入圖片檔名（如 lobby_bg.png）或網址" style="flex:1;min-width:170px;" />
        <button id="admBgUpload" style="background:#0ea5e9;color:#fff;">📁 上傳背景</button>
        <button id="admBgApply" style="background:#3b82f6;color:#fff;">套用背景</button>
        <span style="margin-left:6px;">✨ 自由貼圖：</span>
        <input id="admStickerInput" type="text" placeholder="去背 PNG 檔名或上傳" style="flex:1;min-width:140px;" />
        <button id="admStickerUpload" style="background:#0ea5e9;color:#fff;">📁 上傳貼圖</button>
        <button id="admAddSticker" style="background:#f59e0b;color:#0f172a;">＋ 放到畫面</button>
        <span id="admStickerSizeWrap" style="display:none;align-items:center;gap:6px;">
          寬 <input id="admStickerW" type="range" min="40" max="700" style="width:90px;margin:0;" />
          <button id="admDelSticker" style="background:#ef4444;color:#fff;">刪貼圖</button>
        </span>
      </div>
      <div id="admMsg" style="margin-top:4px;color:#34d399;min-height:16px;"></div>
    `;
    document.body.appendChild(bar);

    document.getElementById("admApplyText").onclick = () => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      item.text = document.getElementById("admItemText").value;
      const fs = Number(document.getElementById("admItemFontSz").value);
      if (fs > 0) item.fontSize = fs; else delete item.fontSize;
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
      setMsg("已套用文字樣式，完成後記得按「同步存到 Google 試算表」！", false);
    };
    document.getElementById("admItemColor").oninput = e => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      item.color = e.target.value;
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
    };
    document.getElementById("admItemFontSz").onchange = () => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      const fs = Number(document.getElementById("admItemFontSz").value);
      if (fs > 0) item.fontSize = fs; else delete item.fontSize;
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
    };
    document.getElementById("admItemScale").oninput = e => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      item.scale = Number(e.target.value);
      document.getElementById("admItemScaleVal").textContent = Math.round(item.scale * 100) + "%";
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
    };
    document.getElementById("admApplyItemImg").onclick = () => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      item.imgSrc = document.getElementById("admItemImg").value.trim();
      item.imgMode = document.getElementById("admItemImgMode").value;
      item.imgW = Number(document.getElementById("admItemImgW").value || 0);
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
      setMsg("已將此部件換成圖檔！", false);
    };
    document.getElementById("admUploadItemImg").onclick = () => {
      if (!selectedUid) return;
      pickLocalImage(320, dataUrl => {
        document.getElementById("admItemImg").value = dataUrl;
        const item = getOrCreateItem(selectedUid);
        item.imgSrc = dataUrl;
        item.imgMode = document.getElementById("admItemImgMode").value;
        item.imgW = Number(document.getElementById("admItemImgW").value || 0);
        applySingleItem(findElByUid(selectedUid), item);
        refreshEditingOutlines();
        setMsg("已上傳並套用手繪圖檔！", false);
      });
    };
    document.getElementById("admClearItemImg").onclick = () => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      delete item.imgSrc; delete item.imgMode; delete item.imgW;
      document.getElementById("admItemImg").value = "";
      applySingleItem(findElByUid(selectedUid), item);
      refreshEditingOutlines();
      setMsg("已移除此部件的圖片，恢復原本文字。", false);
    };
    document.getElementById("admResetPos").onclick = () => {
      if (!selectedUid) return;
      const item = getOrCreateItem(selectedUid);
      item.x = 0; item.y = 0; item.scale = 1;
      applySingleItem(findElByUid(selectedUid), item);
      syncInspectorUI();
      refreshEditingOutlines();
    };
    document.getElementById("admResetOne").onclick = () => {
      if (!selectedUid) return;
      if (pageConfig.items) delete pageConfig.items[selectedUid];
      restoreElementToOriginal(findElByUid(selectedUid));
      syncInspectorUI();
      refreshEditingOutlines();
      setMsg("已還原此部件為預設樣式。", false);
    };

    document.getElementById("admToggleClickMode").onclick = () => {
      allowNormalClick = !allowNormalClick;
      const btn = document.getElementById("admToggleClickMode");
      btn.textContent = allowNormalClick ? "🖱️ 暫時允許點擊切換分頁：開（點完請關回）" : "🖱️ 暫時允許點擊切換分頁：關";
      btn.style.background = allowNormalClick ? "#2563eb" : "#334155";
      renderStickers();
    };

    if (isGamePage) {
      document.getElementById("admPreviewEndModal").onclick = () => {
        const m = document.getElementById("endModal");
        if (m) m.classList.toggle("show");
      };
      document.getElementById("admPreviewOnlineModal").onclick = () => {
        const m = document.getElementById("onlineModal");
        if (m) m.classList.toggle("show");
      };
    }

    document.getElementById("admBgApply").onclick = () => {
      pageConfig.bgImage = document.getElementById("admBgInput").value.trim();
      applyPageConfig();
      setMsg("已預覽背景圖，記得按「同步存到 Google 試算表」！");
    };
    document.getElementById("admBgUpload").onclick = () => {
      pickLocalImage(640, dataUrl => {
        document.getElementById("admBgInput").value = dataUrl;
        pageConfig.bgImage = dataUrl;
        applyPageConfig();
        setMsg("已上傳背景圖！記得按「同步存到 Google 試算表」。");
      });
    };
    document.getElementById("admStickerUpload").onclick = () => {
      pickLocalImage(300, dataUrl => {
        const st = { id: "st_" + Date.now(), src: dataUrl, x: 120, y: 120, w: 200 };
        pageConfig.stickers.push(st);
        activeStickerId = st.id;
        syncStickerControls();
        renderStickers();
        setMsg("已放上貼圖！可直接拖曳移動或調整寬度。");
      });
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
    document.getElementById("admResetBtn").onclick = () => {
      pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], items: {} };
      selectedUid = null;
      localStorage.removeItem(cacheKey());
      applyPageConfig();
      syncInspectorUI();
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
    allowNormalClick = false;
    const clickBtn = document.getElementById("admToggleClickMode");
    if (clickBtn) { clickBtn.textContent = "🖱️ 暫時允許點擊切換分頁：關"; clickBtn.style.background = "#334155"; }
    document.getElementById("adminToolbar").style.display = isEditing ? "block" : "none";
    document.getElementById("adminFabBtn").textContent = isEditing ? "✅ 關閉全站後台" : "🛠️ 全站後台布置（管理員）";
    document.getElementById("admBgInput").value = pageConfig.bgImage || "";
    assignAllEditableUids();
    if (PAGE_KEY === "index" && isEditing) {
      const enterBtn = document.getElementById("enterBtn");
      if (enterBtn) enterBtn.style.display = "inline-block";
    }
    refreshEditingOutlines();
    syncInspectorUI();
    renderStickers();
    window.__ADMIN_PAUSED__ = isEditing;
  }

  async function saveToCloud() {
    const user = getLoggedUser();
    if (!user) { setMsg("請先登入管理員帳號！", true); return; }
    localStorage.setItem(cacheKey(), JSON.stringify(pageConfig));
    const serialized = JSON.stringify(pageConfig);
    if (serialized.length > 49000) {
      setMsg("⚠️ 本頁直接上傳的圖片總容量超過 Google 試算表單格上限（50,000 字元），目前僅先存於本機！建議將手繪圖檔上傳至 GitHub 專案資料夾，再於上方欄位填入檔名（例如 btn_start.png）即可順利同步給全體玩家。", true);
      return;
    }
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
    assignAllEditableUids();
    loadLocalCache();
    applyPageConfig();

    if (typeof getApiUrl === "function" && getApiUrl()) {
      const cfgRes = await apiGet({ action: "getSiteConfig" });
      if (cfgRes.ok && cfgRes.configs && cfgRes.configs[PAGE_KEY]) {
        pageConfig = { bgImage: "", texts: {}, positions: {}, stickers: [], items: {}, ...cfgRes.configs[PAGE_KEY], items: (cfgRes.configs[PAGE_KEY].items || {}) };
        localStorage.setItem(cacheKey(), JSON.stringify(pageConfig));
        applyPageConfig();
      }
      await refreshUserRole();
    }

    if (typeof isAdminUser === "function" && isAdminUser()) {
      buildAdminUI();
    }
  }

  window.addEventListener("DOMContentLoaded", initAdminEditor);
})();
