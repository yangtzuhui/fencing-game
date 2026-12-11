// ============================================================
// 已預先填入你的 Google Apps Script 網址，一般玩家打開就能直接連線！
// 只有管理員在登入頁才看得到「試算表連線設定」按鈕。
// ============================================================
const DEFAULT_API_URL = "https://script.google.com/macros/s/AKfycbzpSf8B_5RoXy9cOkCH8BQ67y9v54qAD76G34DREc5xD0xELwIHRO46gTyw36gC5RE/exec";

function getApiUrl() {
  return (localStorage.getItem("fencing_api_url") || DEFAULT_API_URL || "").trim();
}

function setApiUrl(url) {
  localStorage.setItem("fencing_api_url", String(url || "").trim());
}

function getDeviceMode() {
  const saved = localStorage.getItem("fencing_device");
  if (saved === "phone" || saved === "tablet" || saved === "pc") return saved;
  return "pc";
}

function setDeviceMode(mode) {
  const valid = (mode === "phone" || mode === "tablet" || mode === "pc") ? mode : "pc";
  localStorage.setItem("fencing_device", valid);
  return valid;
}

function getLoggedUser() {
  try { return JSON.parse(localStorage.getItem("fencing_user") || "null"); }
  catch { return null; }
}

function setLoggedUser(user) {
  if (!user) localStorage.removeItem("fencing_user");
  else localStorage.setItem("fencing_user", JSON.stringify(user));
}

async function refreshUserRole() {
  const user = getLoggedUser();
  if (!user || !user.username || !getApiUrl()) return user;
  const res = await apiGet({ action: "getUserRole", username: user.username });
  if (res.ok && res.role) {
    user.role = res.role;
    setLoggedUser(user);
  }
  return user;
}

function isAdminUser() {
  const user = getLoggedUser();
  return !!(user && String(user.role || "").toLowerCase() === "admin");
}

async function apiPost(payload) {
  const url = getApiUrl();
  if (!url) {
    return { ok: false, message: "尚未設定 Google Apps Script 網址，請聯繫管理員設定。" };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return await res.json();
  } catch (err) {
    return { ok: false, message: "連線失敗，請檢查 Apps Script 網址與權限是否設為「所有人」。(" + err.message + ")" };
  }
}

async function apiGet(paramsObj) {
  const url = getApiUrl();
  if (!url) {
    return { ok: false, message: "尚未設定 Google Apps Script 網址！" };
  }
  try {
    const qs = new URLSearchParams(paramsObj).toString();
    const res = await fetch(url + (url.includes("?") ? "&" : "?") + qs);
    return await res.json();
  } catch (err) {
    return { ok: false, message: "讀取資料失敗：" + err.message };
  }
}
