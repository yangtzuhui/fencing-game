// 🎵 《戳戳大對決》手繪風 Web Audio 配樂引擎（零外部音檔、無版權問題）
// 支援兩個獨立開關（跨頁記住）：
// 1. 只開關配樂（不影響揮劍／格擋／哨聲／勝負音效）
// 2. 一鍵全部靜音（同時關閉配樂與所有音效）
(function () {
  const KEY_BGM_MUTED = "fencing_bgm_muted_v1";
  const KEY_ALL_MUTED = "fencing_all_muted_v1";

  const NOTE_FREQ = {
    C3:130.81, D3:146.83, E3:164.81, F3:174.61, G3:196.00, A3:220.00, B3:246.94,
    C4:261.63, D4:293.66, Eb4:311.13, E4:329.63, F4:349.23, Fs4:369.99, G4:392.00, Gs4:415.30, A4:440.00, Bb4:466.16, B4:493.88,
    C5:523.25, Cs5:554.37, D5:587.33, Eb5:622.25, E5:659.25, F5:698.46, Fs5:739.99, G5:783.99, A5:880.00, B5:987.77, C6:1046.50
  };

  const TRACKS = {
    // 🏠 大廳：88 BPM 溫柔手繪小品輕華爾滋（3/4 拍）
    lobby: {
      stepMs: 340,
      vol: 0.30,
      melody: [
        "E5","G5","C6",  "B5","G5","E5",  "F5","A5","G5",  "E5",null,"D5",
        "C5","E5","G5",  "A5","G5","E5",  "D5","F5","E5",  "D5",null,null,
        "E5","G5","C6",  "B5","A5","G5",  "A5","C6","B5",  "G5",null,"E5",
        "F5","E5","D5",  "E5","D5","C5",  "D5","G4","B4",  "C5",null,null
      ],
      bass: [
        "C3","G3","G3",  "E3","B3","B3",  "F3","C4","C4",  "C3","G3","G3",
        "A3","E4","E4",  "C3","G3","G3",  "D3","A3","A3",  "G3","D4","B3",
        "C3","G3","G3",  "E3","B3","B3",  "F3","C4","C4",  "E3","B3","B3",
        "D3","A3","A3",  "C3","G3","G3",  "G3","B3","D4",  "C3","G3","C4"
      ],
      leadWave: "triangle",
      bassWave: "sine",
      perc: false
    },
    // ⚔️ 對戰：136 BPM 軍刀劍客快步舞
    duel: {
      stepMs: 220,
      vol: 0.28,
      melody: [
        "A4","C5","E5","A5", "G5","E5","D5","C5",
        "D5","F5","A5","G5", "E5",null,"B4","E5",
        "A4","C5","E5","A5", "B5","A5","G5","E5",
        "F5","E5","D5","C5", "B4","Gs4","A4",null,
        "C5","E5","G5","C6", "B5","G5","E5","C5",
        "D5","F5","A5","F5", "E5","D5","E5",null,
        "A5","G5","F5","E5", "D5","C5","B4","A4",
        "B4","C5","D5","E5", "A4",null,null,null
      ],
      bass: [
        "A3",null,"E3",null, "A3",null,"E3",null,
        "D3",null,"A3",null, "E3",null,"B3",null,
        "A3",null,"E3",null, "G3",null,"E3",null,
        "F3",null,"D3",null, "E3",null,"A3",null,
        "C3",null,"G3",null, "E3",null,"G3",null,
        "D3",null,"A3",null, "E3",null,"B3",null,
        "F3",null,"C4",null, "D3",null,"A3",null,
        "E3",null,"E3",null, "A3",null,"E3",null
      ],
      leadWave: "sawtooth",
      bassWave: "triangle",
      perc: true
    },
    // 🎓 訓練營：116 BPM 元氣練習曲
    tutorial: {
      stepMs: 258,
      vol: 0.28,
      melody: [
        "G4","C5","E5","G5", "E5","C5","D5",null,
        "A4","D5","F5","A5", "G5","F5","E5",null,
        "G4","C5","E5","G5", "A5","G5","F5","E5",
        "D5","E5","F5","D5", "C5",null,null,null
      ],
      bass: [
        "C3","G3","C3","G3", "C3","G3","G3","D3",
        "D3","A3","D3","A3", "G3","B3","C3","G3",
        "C3","G3","C3","G3", "F3","C4","F3","C4",
        "G3","B3","G3","B3", "C3","G3","C4",null
      ],
      leadWave: "triangle",
      bassWave: "sine",
      perc: true
    }
  };

  function readFlag(key) {
    try { return localStorage.getItem(key) === "1"; } catch (_) { return false; }
  }
  function writeFlag(key, val) {
    try { localStorage.setItem(key, val ? "1" : "0"); } catch (_) {}
  }

  let bgmMuted = readFlag(KEY_BGM_MUTED);
  let allMuted = readFlag(KEY_ALL_MUTED);

  let ctx = null;
  let bgmGain = null;
  let currentTrack = null;
  let timerId = null;
  let stepIdx = 0;
  let unlocked = false;
  let boundBgmBtn = null;
  let boundAllBtn = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      bgmGain = ctx.createGain();
      bgmGain.gain.value = getTargetVol();
      bgmGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function getTargetVol() {
    if (allMuted || bgmMuted || !currentTrack) return 0;
    return (TRACKS[currentTrack] && TRACKS[currentTrack].vol) || 0.28;
  }

  function syncGain() {
    if (bgmGain && ctx) {
      try {
        bgmGain.gain.setTargetAtTime(getTargetVol(), ctx.currentTime, 0.04);
      } catch (_) {
        bgmGain.gain.value = getTargetVol();
      }
    }
  }

  function playNote(freq, dur, wave, peak, filterHz) {
    if (!freq || !ctx || !bgmGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    let node = osc;
    if (filterHz) {
      const flt = ctx.createBiquadFilter();
      flt.type = "lowpass";
      flt.frequency.setValueAtTime(filterHz, now);
      osc.connect(flt);
      node = flt;
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    node.connect(g);
    g.connect(bgmGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playPerc(isAccent) {
    if (!ctx || !bgmGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isAccent ? 150 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.07);
    g.gain.setValueAtTime(isAccent ? 0.14 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(bgmGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function tick() {
    if (!currentTrack || document.hidden || allMuted || bgmMuted) return;
    if (!ctx || ctx.state !== "running") return;
    const tr = TRACKS[currentTrack];
    if (!tr) return;
    const mNote = tr.melody[stepIdx % tr.melody.length];
    const bNote = tr.bass[stepIdx % tr.bass.length];
    const dur = (tr.stepMs / 1000) * 0.92;
    if (mNote && NOTE_FREQ[mNote]) {
      const isSaw = tr.leadWave === "sawtooth";
      playNote(NOTE_FREQ[mNote], dur, tr.leadWave, isSaw ? 0.13 : 0.24, isSaw ? 1700 : 2800);
    }
    if (bNote && NOTE_FREQ[bNote]) {
      playNote(NOTE_FREQ[bNote], dur * 1.08, tr.bassWave, 0.16, 900);
    }
    if (tr.perc && stepIdx % 2 === 0) {
      playPerc(stepIdx % 4 === 0);
    }
    stepIdx++;
  }

  function startLoop() {
    if (timerId) { clearInterval(timerId); timerId = null; }
    if (!currentTrack || !TRACKS[currentTrack]) return;
    syncGain();
    timerId = setInterval(tick, TRACKS[currentTrack].stepMs);
  }

  function updateButtons() {
    const bgmOff = allMuted || bgmMuted;
    if (boundBgmBtn) {
      boundBgmBtn.textContent = bgmOff ? "🎵 配樂關" : "🎵 配樂開";
      boundBgmBtn.classList.toggle("audio-off", bgmOff);
      boundBgmBtn.title = bgmOff
        ? "點擊開啟背景配樂（不影響遊戲音效）"
        : "只關閉背景配樂，保留揮劍與格擋音效";
    }
    if (boundAllBtn) {
      boundAllBtn.textContent = allMuted ? "🔇 已靜音" : "🔊 全部開";
      boundAllBtn.classList.toggle("audio-off", allMuted);
      boundAllBtn.title = allMuted
        ? "點擊恢復配樂與遊戲音效"
        : "一鍵關閉所有配樂與遊戲音效";
    }
  }

  function removeUnlockListeners() {
    window.removeEventListener("touchstart", unlockOnGesture, true);
    window.removeEventListener("touchend", unlockOnGesture, true);
    window.removeEventListener("click", unlockOnGesture, true);
    window.removeEventListener("pointerdown", unlockOnGesture, true);
    window.removeEventListener("keydown", unlockOnGesture, true);
  }

  function unlockOnGesture() {
    const c = ensureCtx();
    if (!c) return;
    // iOS Safari 強制解鎖：在使用者手勢內同步播放 1 幀靜音緩衝並喚醒 AudioContext
    try {
      const buf = c.createBuffer(1, 1, 22050);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch (_) {}
    const onRunning = () => {
      if (c.state === "running") {
        if (!unlocked) {
          unlocked = true;
          syncGain();
          if (currentTrack && !allMuted && !bgmMuted) tick();
        }
        removeUnlockListeners();
      }
    };
    if (c.state === "running") {
      onRunning();
    } else if (typeof c.resume === "function") {
      c.resume().then(onRunning).catch(() => {});
    }
  }

  window.addEventListener("touchstart", unlockOnGesture, true);
  window.addEventListener("touchend", unlockOnGesture, true);
  window.addEventListener("click", unlockOnGesture, true);
  window.addEventListener("pointerdown", unlockOnGesture, true);
  window.addEventListener("keydown", unlockOnGesture, true);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) {
      ctx.suspend().catch(() => {});
    } else if (!allMuted && !bgmMuted) {
      ctx.resume().catch(() => {});
    }
  });

  window.FencingBGM = {
    start(trackId) {
      if (!TRACKS[trackId]) return;
      currentTrack = trackId;
      stepIdx = 0;
      startLoop();
      updateButtons();
    },
    stop() {
      if (timerId) { clearInterval(timerId); timerId = null; }
      currentTrack = null;
      syncGain();
    },
    isAllMuted() {
      return allMuted;
    },
    isBgmMuted() {
      return allMuted || bgmMuted;
    },
    toggleBgmOnly() {
      unlockOnGesture();
      if (allMuted) {
        allMuted = false;
        bgmMuted = false;
        writeFlag(KEY_ALL_MUTED, false);
        writeFlag(KEY_BGM_MUTED, false);
      } else {
        bgmMuted = !bgmMuted;
        writeFlag(KEY_BGM_MUTED, bgmMuted);
      }
      syncGain();
      if (!allMuted && !bgmMuted && currentTrack) tick();
      updateButtons();
    },
    toggleAllMute() {
      unlockOnGesture();
      allMuted = !allMuted;
      writeFlag(KEY_ALL_MUTED, allMuted);
      syncGain();
      if (!allMuted && !bgmMuted && currentTrack) tick();
      updateButtons();
    },
    bindControls(bgmBtn, allBtn) {
      boundBgmBtn = bgmBtn || null;
      boundAllBtn = allBtn || null;
      if (boundBgmBtn) boundBgmBtn.addEventListener("click", () => this.toggleBgmOnly());
      if (boundAllBtn) boundAllBtn.addEventListener("click", () => this.toggleAllMute());
      updateButtons();
    }
  };
})();
