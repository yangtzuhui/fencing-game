// ============================================================
// 把你在第 1 關拿到的 Google Apps Script 網址貼在下面雙引號裡面！
// 例如：const DEFAULT_API_URL = "https://script.google.com/macros/s/你的網址/exec";
// ============================================================
const DEFAULT_API_URL = "https://script.google.com/macros/s/AKfycbzpSf8B_5RoXy9cOkCH8BQ67y9v54qAD76G34DREc5xD0xELwIHRO46gTyw36gC5RE/exec";

function getApiUrl() {
  return (localStorage.getItem("fencing_api_url") || DEFAULT_API_URL || "").trim();
}

function setApiUrl(url) {
  localStorage.setItem("fencing_api_url", String(url || "").trim());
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
    return { ok: false, message: "尚未設定 Google Apps Script 網址！請先在登入頁右上角「連線設定」貼上網址。" };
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
