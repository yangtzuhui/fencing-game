const SHEET_CONFIG = {
  users: { name: '帳號', headers: ['帳號', '密碼', '暱稱', '建立時間', '權限'] },
  friends: { name: '好友', headers: ['我的帳號', '好友帳號', '加入時間'] },
  records: {
    name: '戰績',
    headers: ['紀錄ID', '玩家名稱', '對手名稱', '模式', '賽制', '我方分數', '對手分數', '勝負結果', '花費秒數', '賽後備註', '建立時間']
  },
  siteConfig: { name: '網站設定', headers: ['頁面鍵', '設定JSON', '更新時間'] }
};

function getOrCreateSheet_(config) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(config.name);
  if (!sheet) {
    sheet = ss.insertSheet(config.name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(config.headers);
  } else {
    // 確保舊版「帳號」分頁自動補上第 5 欄「權限」標題
    if (config.name === '帳號' && sheet.getLastColumn() < 5) {
      sheet.getRange(1, 5).setValue('權限');
    }
  }
  return sheet;
}

function initAllSheets_() {
  getOrCreateSheet_(SHEET_CONFIG.users);
  getOrCreateSheet_(SHEET_CONFIG.friends);
  getOrCreateSheet_(SHEET_CONFIG.records);
  getOrCreateSheet_(SHEET_CONFIG.siteConfig);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function nowString_() {
  return Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');
}

function getRoleByUsername_(username) {
  const sheet = getOrCreateSheet_(SHEET_CONFIG.users);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(username)) {
      return String(rows[i][4] || 'player').trim().toLowerCase();
    }
  }
  return 'player';
}

function doGet(e) {
  try {
    initAllSheets_();
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'ping';

    if (action === 'ping') {
      return jsonResponse_({ ok: true, message: '擊劍小遊戲資料庫連線成功（含權限與全站後台設定）！' });
    }
    if (action === 'getRecords') {
      return jsonResponse_({ ok: true, records: readRecords_(params.player || '') });
    }
    if (action === 'getLeaderboard') {
      return jsonResponse_({ ok: true, leaderboard: readLeaderboard_(params.mode || '') });
    }
    if (action === 'getFriends') {
      return jsonResponse_({ ok: true, friends: readFriends_(params.username || '') });
    }
    if (action === 'getUserRole') {
      return jsonResponse_({ ok: true, role: getRoleByUsername_(params.username || '') });
    }
    if (action === 'getSiteConfig') {
      return jsonResponse_({ ok: true, configs: readAllSiteConfigs_() });
    }
    return jsonResponse_({ ok: false, message: '未知的指令' });
  } catch (err) {
    return jsonResponse_({ ok: false, message: '發生錯誤：' + err.message });
  }
}

function doPost(e) {
  try {
    initAllSheets_();
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const action = data.action || '';

    if (action === 'register') return jsonResponse_(handleRegister_(data));
    if (action === 'login') return jsonResponse_(handleLogin_(data));
    if (action === 'addFriend') return jsonResponse_(handleAddFriend_(data));
    if (action === 'removeFriend') return jsonResponse_(handleRemoveFriend_(data));
    if (action === 'getFriends') return jsonResponse_({ ok: true, friends: readFriends_(data.username || '') });
    if (action === 'createRecord') return jsonResponse_(handleCreateRecord_(data));
    if (action === 'getRecords') return jsonResponse_({ ok: true, records: readRecords_(data.player || '') });
    if (action === 'getLeaderboard') return jsonResponse_({ ok: true, leaderboard: readLeaderboard_(data.mode || '') });
    if (action === 'updateRecord') return jsonResponse_(handleUpdateRecord_(data));
    if (action === 'deleteRecord') return jsonResponse_(handleDeleteRecord_(data));
    if (action === 'getSiteConfig') return jsonResponse_({ ok: true, configs: readAllSiteConfigs_() });
    if (action === 'saveSiteConfig') return jsonResponse_(handleSaveSiteConfig_(data));

    return jsonResponse_({ ok: false, message: '未知的指令' });
  } catch (err) {
    return jsonResponse_({ ok: false, message: '發生錯誤：' + err.message });
  }
}

function handleRegister_(data) {
  const username = String(data.username || '').trim();
  const password = String(data.password || '').trim();
  const nickname = String(data.nickname || username).trim();
  if (!username || !password) return { ok: false, message: '帳號和密碼都要填喔！' };

  const sheet = getOrCreateSheet_(SHEET_CONFIG.users);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === username) {
      return { ok: false, message: '這個帳號已經有人註冊過了！' };
    }
  }
  sheet.appendRow([username, password, nickname, nowString_(), 'player']);
  return { ok: true, message: '註冊成功！', user: { username, nickname, role: 'player' } };
}

function handleLogin_(data) {
  const username = String(data.username || '').trim();
  const password = String(data.password || '').trim();
  const sheet = getOrCreateSheet_(SHEET_CONFIG.users);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === username && String(rows[i][1]) === password) {
      const role = String(rows[i][4] || 'player').trim().toLowerCase();
      return {
        ok: true,
        message: '登入成功！',
        user: { username, nickname: String(rows[i][2]), role }
      };
    }
  }
  return { ok: false, message: '帳號或密碼不正確。' };
}

function readAllSiteConfigs_() {
  const sheet = getOrCreateSheet_(SHEET_CONFIG.siteConfig);
  const rows = sheet.getDataRange().getValues().slice(1);
  const out = {};
  rows.forEach(r => {
    const key = String(r[0] || '').trim();
    if (!key) return;
    try { out[key] = JSON.parse(String(r[1] || '{}')); }
    catch (e) { out[key] = {}; }
  });
  return out;
}

function handleSaveSiteConfig_(data) {
  const username = String(data.username || '').trim();
  const pageKey = String(data.pageKey || '').trim();
  if (!pageKey) return { ok: false, message: '缺少頁面名稱。' };

  // 伺服器端嚴格檢查：只有試算表「帳號」分頁裡權限為 admin 的帳號才能修改！
  const role = getRoleByUsername_(username);
  if (role !== 'admin') {
    return { ok: false, message: '權限不足！只有試算表設為 admin 的管理員可以儲存後台設定。' };
  }

  const sheet = getOrCreateSheet_(SHEET_CONFIG.siteConfig);
  const rows = sheet.getDataRange().getValues();
  const jsonStr = JSON.stringify(data.config || {});
  const ts = nowString_();

  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === pageKey) {
      sheet.getRange(i + 1, 2).setValue(jsonStr);
      sheet.getRange(i + 1, 3).setValue(ts);
      return { ok: true, message: '已同步儲存到 Google 試算表，所有玩家都會看到最新畫面！' };
    }
  }
  sheet.appendRow([pageKey, jsonStr, ts]);
  return { ok: true, message: '已同步儲存到 Google 試算表，所有玩家都會看到最新畫面！' };
}

function handleAddFriend_(data) {
  const me = String(data.username || '').trim();
  const target = String(data.friendUsername || '').trim();
  if (!me || !target) return { ok: false, message: '請輸入好友帳號！' };
  if (me === target) return { ok: false, message: '不能加自己為好友喔！' };

  const userSheet = getOrCreateSheet_(SHEET_CONFIG.users);
  const exists = userSheet.getDataRange().getValues().slice(1).some(r => String(r[0]) === target);
  if (!exists) return { ok: false, message: '找不到這個帳號。' };

  const friendSheet = getOrCreateSheet_(SHEET_CONFIG.friends);
  const dup = friendSheet.getDataRange().getValues().slice(1).some(r => String(r[0]) === me && String(r[1]) === target);
  if (dup) return { ok: false, message: '你們已經是好友了！' };

  friendSheet.appendRow([me, target, nowString_()]);
  return { ok: true, message: '成功加入好友！' };
}

function handleRemoveFriend_(data) {
  const me = String(data.username || '').trim();
  const target = String(data.friendUsername || '').trim();
  const sheet = getOrCreateSheet_(SHEET_CONFIG.friends);
  const rows = sheet.getDataRange().getValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][0]) === me && String(rows[i][1]) === target) {
      sheet.deleteRow(i + 1);
      return { ok: true, message: '已刪除好友。' };
    }
  }
  return { ok: false, message: '找不到這位好友。' };
}

function readFriends_(username) {
  const userSheet = getOrCreateSheet_(SHEET_CONFIG.users);
  const nickMap = {};
  userSheet.getDataRange().getValues().slice(1).forEach(r => { nickMap[String(r[0])] = String(r[2]); });
  const friendSheet = getOrCreateSheet_(SHEET_CONFIG.friends);
  return friendSheet.getDataRange().getValues().slice(1)
    .filter(r => String(r[0]) === username)
    .map(r => ({ username: String(r[1]), nickname: nickMap[String(r[1])] || String(r[1]), addedAt: String(r[2]) }));
}

function handleCreateRecord_(data) {
  const sheet = getOrCreateSheet_(SHEET_CONFIG.records);
  const id = 'REC-' + Date.now() + '-' + Math.floor(1000 + Math.random() * 9000);
  sheet.appendRow([
    id,
    String(data.player || '訪客'),
    String(data.opponent || '電腦 AI'),
    String(data.mode || '單人對電腦'),
    String(data.format || '5分制'),
    Number(data.myScore || 0),
    Number(data.oppScore || 0),
    String(data.result || ''),
    Number(data.durationSec || 0),
    String(data.note || ''),
    nowString_()
  ]);
  return { ok: true, message: '戰績已存檔！', id: id };
}

function readRecords_(playerFilter) {
  const sheet = getOrCreateSheet_(SHEET_CONFIG.records);
  let list = sheet.getDataRange().getValues().slice(1).map(r => ({
    id: String(r[0]), player: String(r[1]), opponent: String(r[2]),
    mode: String(r[3]), format: String(r[4]),
    myScore: Number(r[5]), oppScore: Number(r[6]),
    result: String(r[7]), durationSec: Number(r[8]),
    note: String(r[9]), createdAt: String(r[10])
  }));
  if (playerFilter) {
    const q = playerFilter.toLowerCase();
    list = list.filter(x => x.player.toLowerCase().includes(q) || x.opponent.toLowerCase().includes(q));
  }
  return list.reverse();
}

function readLeaderboard_(formatFilter) {
  return readRecords_('')
    .filter(x => x.mode === '單人對電腦' && x.result === '勝' && x.durationSec > 0)
    .filter(x => !formatFilter || x.format === formatFilter)
    .sort((a, b) => a.durationSec - b.durationSec)
    .slice(0, 20);
}

function handleUpdateRecord_(data) {
  const id = String(data.id || '');
  const sheet = getOrCreateSheet_(SHEET_CONFIG.records);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === id) {
      if (data.player !== undefined) sheet.getRange(i + 1, 2).setValue(String(data.player));
      if (data.note !== undefined) sheet.getRange(i + 1, 10).setValue(String(data.note));
      return { ok: true, message: '紀錄已更新！' };
    }
  }
  return { ok: false, message: '找不到這筆紀錄。' };
}

function handleDeleteRecord_(data) {
  const id = String(data.id || '');
  const sheet = getOrCreateSheet_(SHEET_CONFIG.records);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === id) {
      sheet.deleteRow(i + 1);
      return { ok: true, message: '紀錄已刪除！' };
    }
  }
  return { ok: false, message: '找不到這筆紀錄。' };
}
