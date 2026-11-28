"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("world");
const context = canvas.getContext("2d");
const lanes = 5;
const laneWidth = 1.64;
const tileLength = 3.6;
const ballRadius = 0.49;
const centerLane = 2;
const newRow = ".....";
const startRows = [".....", ".....", "..*..", "....."];
const finishRows = [".....", ".....", "=====", "====="];
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
const mix = (a, b, fraction) => a + (b - a) * fraction;
const themes = {
  day: {
    theme: "SODA SKY", color: "#13675d", glow: "#b3ffdf",
    sky: ["#64b8fe", "#9cdefe", "#e3f9ff", "#88d5ed"],
    deck: ["#73dfc9", "#4dccb5", "#247a89", "#3697a0", "#e6fff4"],
    mountains: ["#8bc7f9", "#91daf4", "#95e0e9", "#84d9e7"], sun: "#fff59a",
  },
  sunset: {
    theme: "PEACH SUNSET", color: "#a9512d", glow: "#ffdfa9",
    sky: ["#b590ec", "#f5b5dc", "#ffe1ab", "#efb4c9"],
    deck: ["#ffa298", "#ec8293", "#ae5e83", "#c16387", "#fff1cf"],
    mountains: ["#dd98b8", "#cf94c2", "#c287b5", "#b47fae"], sun: "#fff3ad",
  },
  night: {
    theme: "STAR PARADE", color: "#6142a7", glow: "#e6ceff",
    sky: ["#283b8f", "#465bb7", "#9a9ae6", "#465cb0"],
    deck: ["#b59afa", "#a28ded", "#514caa", "#655dbf", "#eee5ff"],
    mountains: ["#7584dc", "#6875ce", "#5e6bc7", "#5360b5"], sun: "#fff5cf",
  },
};
const builtInNotes = [60, 67, 72, 67, 62, 69, 74, 69, 64, 71, 76, 71, 65, 72, 77, 72];
const tilesPerBeat = 2;
const courseSpeed = (bpm) => tilesPerBeat * tileLength * bpm / 60;
const stages = [
  {
    ...themes.day, themeId: "day", name: "ソーダ雲の道", difficulty: "初級", bpm: 136, speed: 8.6,
    notes: builtInNotes,
    sections: [
      [".....", ".H*H.", ".....", ".....", "..x..", ".....", "..*..", "....."],
      ["HH...", "HH.*.", "HH...", ".....", "...HH", ".*.HH", "...HH", "....."],
      ["-...-", "-.*.-", "-...-", "..+..", "-----", "-...-", "..*..", "....."],
      [".....", "H.H.H", ".*...", "H.H.H", ".....", ".*x..", ".....", "..*.."],
      ["--...", "--.*.", "--...", ".....", "...--", ".*.--", "...--", "....."],
      [".....", ".H.H.", "..*..", ".....", "+++++", "-----", ".....", "..*.."],
      [".....", "H...H", "H.*.H", "HH.HH", "HH*HH", ".....", "..x..", "....."],
    ],
  },
  {
    ...themes.sunset, themeId: "sunset", name: "ピーチサンセット", difficulty: "中級", bpm: 154, speed: 10.1,
    notes: [57, 64, 69, 72, 60, 67, 72, 76, 62, 69, 74, 77, 55, 62, 67, 71],
    sections: [
      [".....", "HH...", "HH.*.", "HH.x.", ".....", "...HH", ".*.HH", "....."],
      ["--.H.", "--*H.", "--.H.", ".....", ".H.--", ".H*--", ".H.--", "....."],
      [".....", "H...H", "H.x.H", ".+++.", "-----", "---.-", "---*-", "....."],
      [".....", "--.HH", "--*HH", ".....", "HH.--", "HH*--", ".....", "HxxxH"],
      [".....", "...--", ".*.--", ".....", "--...", "--.*.", ".....", "....."],
      ["H...H", "Hx.xH", "H.*.H", "H+++H", "-----", "--.--", "--*--", "....."],
      [".....", ".HH..", "*HH..", ".....", "..HH.", "..HH*", ".....", "..x.."],
      [".....", "-...-", "-H.H-", "-.*.-", "-.+.-", "-----", "--*--", "....."],
    ],
  },
  {
    ...themes.night, themeId: "night", name: "星空パレード", difficulty: "上級", bpm: 174, speed: 11.4,
    notes: [55, 62, 67, 71, 59, 66, 71, 74, 57, 64, 69, 72, 60, 67, 72, 76],
    sections: [
      [".....", "HHx..", "HH.*.", ".....", "..xHH", ".*.HH", ".....", "xxxxx"],
      [".....", "..HHH", ".*HHH", ".....", "HHH..", "HHH*.", ".....", "---.-"],
      ["---*-", ".....", "-.---", "-*---", ".....", ".+++-", "-----", "--*--"],
      [".....", "HH.HH", "HH*HH", ".....", "HxxxH", ".....", ".H.H.", "....."],
      ["--...", "--.x.", "--.*.", ".....", "...--", ".x.--", ".*.--", "....."],
      ["H...H", "H.+.H", "-----", "--.--", "--*--", ".....", "HH.HH", "....."],
      [".....", "H.H.H", ".*...", "H.H.H", ".....", "x.H.x", "..H*.", "....."],
      [".....", "--.--", "--*--", ".....", "+++++", "-----", "-----", "....."],
      [".....", ".H.H.", "..*..", ".H.H.", "..x..", ".....", "--*--", "....."],
    ],
  },
];

const builtInCount = stages.length;
function sizeCourse(stage) {
  stage.gemCount = stage.rows.join("").split("*").length - 1;
  stage.finish = (stage.rows.length - 1.35) * tileLength;
  return stage;
}
for (const stage of stages) {
  stage.editRows = stage.sections.slice(0, 4).flat().concat(".....", "CCCCC", ".....", ...stage.sections.slice(4));
  stage.rows = startRows.concat(stage.editRows, finishRows);
  sizeCourse(stage);
}
const preview = [
  ".....", ".....", "..*..", ".H.H.", ".....", "H...H", "..*..", ".+++.", "-----", "-...-",
  "-.H.-", ".....", "HH.HH", "..*..", ".....", "-...-", "-.*.-", ".....", "=====", "=====",
];

const storeKey = "orbit-drift-v1";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch { /* Storage may be unavailable. */ }
let records = Array.isArray(saved.records) ? saved.records : [];
let soundEnabled = saved.sound !== false;
function save() {
  try { localStorage.setItem(storeKey, JSON.stringify({ records, sound: soundEnabled })); } catch { /* Play can continue. */ }
}

const ui = {
  menu: byId("menu"), start: byId("start-button"), select: byId("stage-section"), cards: byId("stages"),
  preview: byId("preview-label"), hud: byId("hud"), progress: byId("progress"), percent: byId("percent"),
  gems: byId("gems"), toast: byId("toast"), overlay: byId("overlay"), pause: byId("pause-button"),
  sound: byId("sound-button"), touch: byId("touch-controls"), continue: byId("continue-button"),
  restart: byId("restart-button"), return: byId("menu-button"),
};
const state = { mode: "menu", returnMode: "menu", selected: 0, checkpoint: null, collected: new Set(), effects: [] };
const input = { pointer: null, jumpBuffer: 0 };
const library = { url: "", tracks: [], selected: "" };
const trackSelect = byId("play-track");
const trackPlayer = new Audio();
trackPlayer.preload = "auto";
trackPlayer.volume = .64;
let trackGeneration = 0;

let cameraX = 0;
let messageTime = 0;
let clock = 0;
const activeStage = () => stages[state.selected];
const progress = () => clamp(Math.floor(state.z / activeStage().finish * 100), 0, 100);
const laneX = (lane) => (lane - centerLane) * laneWidth;

function refreshRecords() {
  ui.cards.querySelectorAll("button").forEach((button, index) => {
    button.setAttribute("aria-pressed", index === state.selected);
    const record = records[index];
    button.querySelector(".stage-best").textContent = record ? (record.clear ? "★ CLEAR" : `${record.progress}%`) : "—";
  });
}
function selectStage(index) {
  state.selected = index;
  document.documentElement.style.setProperty("--accent", activeStage().color);
  byId("preview-number").textContent = `STAGE ${String(index + 1).padStart(2, "0")}`;
  byId("preview-name").textContent = activeStage().theme;
  const preferred = activeStage().preferredTrack;
  library.selected = preferred?.catalog === library.url && library.tracks.some((track) => track.id === preferred.track)
    ? preferred.track : "";
  trackSelect.value = library.selected;
  refreshRecords();
  showBpm();
}
function renderCards() {
  ui.cards.replaceChildren();
  for (const [index, stage] of stages.entries()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "stage-card";
    button.style.setProperty("--stage-color", stage.color);
    const number = document.createElement("span");
    number.className = "stage-number";
    number.textContent = index < builtInCount ? String(index + 1).padStart(2, "0") : "＋";
    const names = document.createElement("span");
    names.className = "stage-names";
    const name = document.createElement("strong");
    name.textContent = stage.name;
    const detail = document.createElement("small");
    detail.textContent = `${stage.difficulty} · ${stage.bpm} BPM`;
    names.append(name, detail);
    const best = document.createElement("span");
    best.className = "stage-best";
    button.append(number, names, best);
    button.addEventListener("click", () => selectStage(index));
    ui.cards.append(button);
  }
  refreshRecords();
}
function showBpm() {
  const track = library.tracks.find((item) => item.id === library.selected);
  byId("menu-bpm").textContent = `${track?.bpm ?? activeStage().bpm} BPM`;
}
function installCourse(course) {
  stages[builtInCount] = sizeCourse({
    ...themes[course.theme], themeId: course.theme, name: course.name, difficulty: "カスタム",
    bpm: course.bpm, speed: 10, notes: builtInNotes, preferredTrack: course.music,
    rows: [".....", ".....", ".....", "....."].concat(course.rows, finishRows),
  });
  renderCards();
  selectStage(builtInCount);
}
renderCards();
selectStage(0);
trackSelect.addEventListener("change", () => {
  library.selected = trackSelect.value;
  showBpm();
});

function updateSound() {
  ui.sound.setAttribute("aria-pressed", soundEnabled);
  byId("sound-label").textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  if (audio.master) audio.master.gain.value = soundEnabled ? 0.23 : 0;
  trackPlayer.muted = !soundEnabled;
}
function updateHud() {
  const percent = progress();
  if (ui.progress.value !== percent) {
    ui.progress.value = percent;
    ui.percent.textContent = `${percent}%`;
  }
  const gems = `${state.collected.size} / ${activeStage().gemCount}`;
  if (ui.gems.textContent !== gems) ui.gems.textContent = gems;
}
function releaseInput() {
  input.pointer = null;
  input.jumpBuffer = 0;
}
function setMode(mode) {
  state.mode = mode;
  document.body.dataset.mode = mode;
  const menu = mode === "menu";
  const editor = mode === "editor";
  byId("studio").hidden = !editor;
  byId("editor-button").hidden = !menu;
  const modal = ["paused", "failed", "clear"].includes(mode);
  ui.menu.hidden = menu === false;
  ui.select.hidden = menu === false;
  ui.preview.hidden = menu === false;
  ui.hud.hidden = menu;
  ui.overlay.hidden = modal === false;
  ui.pause.hidden = mode !== "playing";
  ui.touch.hidden = mode !== "playing";
  ui.sound.inert = modal;
  if (mode !== "playing") {
    releaseInput();
    trackPlayer.pause();
  }
  if (menu) ui.start.focus({ preventScroll: true });
  if (editor) byId("course-name").focus({ preventScroll: true });
  if (modal) ui.continue.focus({ preventScroll: true });
}
function startRun(useCheckpoint = false) {
  if (!useCheckpoint) state.checkpoint = null;
  const checkpoint = state.checkpoint;
  const track = library.tracks.find((item) => item.id === library.selected);
  const bpm = track?.bpm ?? activeStage().bpm;
  const speed = courseSpeed(bpm);
  const z = checkpoint?.z ?? 0;
  Object.assign(state, {
    z, bpm, speed, track, seek: (track?.offset ?? 0) + z / speed, x: laneX(checkpoint?.lane ?? centerLane),
    targetX: laneX(checkpoint?.lane ?? centerLane), y: 0, vy: 0, grounded: true, coyote: 0,
    pad: -1, elapsed: 0, phase: z / speed, collected: new Set(checkpoint?.gems), effects: [], animation: 0, step: -1,
  });
  cameraX = state.x * .25;
  byId("hud-number").textContent = `STAGE ${String(state.selected + 1).padStart(2, "0")}`;
  byId("hud-name").textContent = activeStage().name;
  byId("hud-bpm").textContent = `${bpm} BPM`;
  ui.toast.hidden = true;
  messageTime = 0;
  releaseInput();
  document.activeElement?.blur();
  unlockAudio();
  setMode("playing");
  startTrack();
  ui.percent.textContent = `${progress()}%`;
  updateHud();
}
function announce(message) {
  ui.toast.textContent = message;
  ui.toast.hidden = false;
  messageTime = 1.7;
}
function storeProgress(clear) {
  if (state.selected >= builtInCount) return;
  const previous = records[state.selected] || {};
  records[state.selected] = {
    progress: Math.max(progress(), previous.progress || 0),
    clear: clear || Boolean(previous.clear),
    gems: Math.max(state.collected.size, previous.gems || 0),
  };
  save();
  refreshRecords();
}
function showDialog(mode, tag, title, description, action, restart = true) {
  byId("dialog-tag").textContent = tag;
  byId("dialog-title").textContent = title;
  byId("dialog-text").textContent = description;
  ui.continue.textContent = action;
  ui.restart.hidden = !restart;
  ui.return.textContent = state.returnMode === "editor" ? "編集に戻る" : "ステージ選択";
  setMode(mode);
}
function pause() {
  if (state.mode !== "playing") return;
  showDialog("paused", "PAUSE", "一時停止", activeStage().name, "再開");
}
function resume() {
  document.activeElement?.blur();
  unlockAudio();
  setMode("playing");
  if (state.track) playTrack(trackGeneration);
}
function fail(reason) {
  storeProgress(false);
  tone(155, .34, "triangle", .35, 54);
  const checkpoint = state.checkpoint;
  showDialog("failed", "TRY AGAIN", reason, `到達 ${progress()}%　／　クリスタル ${state.collected.size} / ${activeStage().gemCount}`,
    checkpoint ? "チェックポイントから" : "リトライ", Boolean(checkpoint));
}
function finish() {
  storeProgress(true);
  [523, 659, 784, 1047].forEach((pitch, index) => tone(pitch, .31, "sine", .28, pitch, index * .09));
  const allGems = state.collected.size === activeStage().gemCount;
  const next = state.selected < builtInCount - 1;
  showDialog("clear", allGems ? "PERFECT CLEAR" : "STAGE CLEAR", "ゴール到達！",
    `クリスタル ${state.collected.size} / ${activeStage().gemCount}`, next ? "次のステージ" : "もう一度", next);
}
ui.start.addEventListener("click", () => { state.returnMode = "menu"; startRun(); });
ui.pause.addEventListener("click", pause);
ui.continue.addEventListener("click", () => {
  if (state.mode === "paused") {
    resume();
  } else if (state.mode === "clear") {
    if (state.selected < builtInCount - 1) selectStage(state.selected + 1);
    startRun();
  } else {
    startRun(Boolean(state.checkpoint));
  }
});
ui.restart.addEventListener("click", () => startRun());
ui.return.addEventListener("click", () => {
  state.effects = [];
  ui.toast.hidden = true;
  setMode(state.returnMode);
});

const audio = { context: null, master: null };
function unlockAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!soundEnabled || !Audio) return;
  try {
    if (!audio.context) {
      audio.context = new Audio();
      audio.master = audio.context.createGain();
      audio.master.connect(audio.context.destination);
      updateSound();
    }
    if (audio.context.state === "suspended") audio.context.resume().catch(() => {});
  } catch { /* Sound is optional. */ }
}
function tone(pitch, length, type, volume, endPitch = pitch, delay = 0) {
  if (!soundEnabled || audio.context?.state !== "running") return;
  const start = audio.context.currentTime + delay;
  const oscillator = audio.context.createOscillator();
  const envelope = audio.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(pitch, start);
  oscillator.frequency.exponentialRampToValueAtTime(endPitch, start + length);
  envelope.gain.setValueAtTime(.001, start);
  envelope.gain.exponentialRampToValueAtTime(volume, start + .012);
  envelope.gain.exponentialRampToValueAtTime(.001, start + length);
  oscillator.connect(envelope).connect(audio.master);
  oscillator.start(start);
  oscillator.stop(start + length + .015);
}
function music(stage) {
  const beat = 60 / state.bpm;
  const step = Math.floor((state.elapsed + state.phase) / (beat / 2));
  if (state.track || step === state.step) return;
  state.step = step;
  const note = stage.notes[step % stage.notes.length];
  const hz = 440 * 2 ** ((note - 69) / 12);
  tone(hz, beat * .47, "triangle", step % 2 === 0 ? .18 : .095);
  tone(hz * 2, beat * .24, "sine", .055);
  if (step % 4 === 0) tone(107, .17, "sine", .38, 43);
  if (step % 4 === 2) tone(hz * 5, .08, "square", .035, hz * 2.5);
}
function trackFallback(message) {
  if (!state.track) return;
  state.track = null;
  trackGeneration++;
  accumulator = 0;
  trackPlayer.pause();
  if (state.mode === "playing") announce(message);
}
function playTrack(generation) {
  trackPlayer.play().catch((error) => {
    if (generation === trackGeneration && state.mode === "playing" && error.name !== "AbortError") {
      trackFallback("BGMを再生できないため、同じBPMの内蔵音に切り替えました");
    }
  });
}
function startTrack() {
  const generation = ++trackGeneration;
  accumulator = 0;
  if (!state.track) return;
  trackPlayer.src = state.track.file;
  trackPlayer.currentTime = state.seek;
  playTrack(generation);
}
trackPlayer.addEventListener("ended", () => trackFallback("曲が終わったため、同じBPMの内蔵音に切り替えました"));
trackPlayer.addEventListener("error", () => trackFallback("曲にアクセスできないため、内蔵音に切り替えました"));

ui.sound.addEventListener("click", (event) => {
  soundEnabled = !soundEnabled;
  save();
  updateSound();
  if (soundEnabled) unlockAudio();
  if (state.mode === "playing" && event?.detail > 0) ui.sound.blur();
});
updateSound();

function jump() {
  input.jumpBuffer = .13;
}
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.code === "Tab" && !ui.overlay.hidden) {
    const actions = [ui.continue, ui.restart, ui.return].filter((button) => !button.hidden);
    const first = actions[0];
    const last = actions.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  if (event.code === "Escape" && !event.repeat) {
    if (state.mode === "playing") pause();
    else if (state.mode === "paused") resume();
    return;
  }
  if (state.mode === "playing" && event.code === "Space" && !event.repeat && event.target.tagName !== "BUTTON") {
    event.preventDefault();
    jump();
  }
});
window.addEventListener("blur", () => {
  releaseInput();
  pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
byId("touch-jump").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  jump();
});
byId("touch-jump").addEventListener("click", (event) => {
  if (event.detail === 0) jump();
});
function steer(clientX) {
  const rect = canvas.getBoundingClientRect();
  const trackLeft = project(laneX(0), 0, state.z)[0];
  const trackRight = project(laneX(lanes - 1), 0, state.z)[0];
  const center = width / 2;
  const radius = Math.min(width * .46, Math.max(width * .21, (trackRight - trackLeft) * .55));
  const fraction = clamp((clientX - rect.left - center) / radius, -1, 1);
  state.targetX = fraction * laneX(lanes - 1);
}
canvas.addEventListener("pointerdown", (event) => {
  if (state.mode !== "playing" || event.button !== 0 || input.pointer) return;
  if (event.pointerType === "mouse") {
    steer(event.clientX);
    jump();
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  input.pointer = { id: event.pointerId, x: event.clientX, start: state.targetX };
});
canvas.addEventListener("pointermove", (event) => {
  if (state.mode !== "playing") return;
  if (event.pointerType === "mouse") {
    steer(event.clientX);
    return;
  }
  const pointer = input.pointer;
  if (pointer?.id !== event.pointerId) return;
  const change = (event.clientX - pointer.x) / Math.max(140, width * .62) * laneWidth * (lanes - 1);
  state.targetX = clamp(pointer.start + change, laneX(0), laneX(lanes - 1));
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(name, (event) => {
    if (input.pointer?.id === event.pointerId) input.pointer = null;
  });
}

function burst(x, y, z, color) {
  for (let index = 0; index < 12; index++) {
    const angle = index * Math.PI / 6;
    state.effects.push({ x, y, z, vx: Math.cos(angle) * 2.2, vz: Math.sin(angle) * 2.2, vy: 1.1 + index % 3, life: .58, color });
  }
}
function update(realDt) {
  const stage = activeStage();
  const dt = realDt * state.speed / stage.speed;
  input.jumpBuffer = Math.max(0, input.jumpBuffer - realDt);
  state.z += state.speed * realDt;
  state.elapsed += realDt;
  state.animation += state.speed * realDt / ballRadius;
  state.x = mix(state.x, state.targetX, 1 - Math.exp(-23 * dt));
  cameraX = mix(cameraX, state.x * .18, 1 - Math.exp(-6 * realDt));
  const row = Math.floor(state.z / tileLength);
  const lane = clamp(Math.round(state.x / laneWidth + centerLane), 0, lanes - 1);
  const tile = stage.rows[row]?.[lane] || "-";
  const rowOffset = state.z - row * tileLength;
  if (state.grounded && tile === "+" && rowOffset > tileLength * .48 && state.pad !== row) {
    state.pad = row;
    state.vy = 12.6;
    state.grounded = false;
    state.coyote = 0;
    input.jumpBuffer = 0;
    burst(state.x, .12, state.z, stage.color);
    tone(310, .21, "sine", .34, 670);
  } else if (input.jumpBuffer > 0 && (state.grounded || state.coyote > 0)) {
    state.vy = 8.7;
    state.grounded = false;
    state.coyote = 0;
    input.jumpBuffer = 0;
    tone(290, .17, "sine", .31, 534);
  }
  if (state.grounded && tile === "-") {
    state.grounded = false;
    state.coyote = .09;
  }
  state.coyote = Math.max(0, state.coyote - dt);
  if (!state.grounded) {
    state.vy -= 22 * dt;
    state.y += state.vy * dt;
    if (state.y <= 0 && state.y > -.38 && tile !== "-" && state.vy < 0) {
      state.y = 0;
      state.vy = 0;
      state.grounded = true;
    }
  }
  if (state.y < -2.8) {
    fail("コースアウト");
    return;
  }
  for (let hazardRow = Math.max(0, row - 1); hazardRow <= row + 1; hazardRow++) {
    const distance = Math.abs(state.z - (hazardRow + .5) * tileLength);
    if (distance > 1.07) continue;
    const hazardTiles = stage.rows[hazardRow] || newRow;
    for (let hazardLane = 0; hazardLane < lanes; hazardLane++) {
      const kind = hazardTiles[hazardLane];
      if (kind !== "H" && kind !== "x") continue;
      const height = kind === "H" ? 3.05 : .83;
      if (Math.abs(state.x - laneX(hazardLane)) < .87 && state.y < height && state.y + ballRadius * 2 > 0) {
        fail("障害物にヒット");
        return;
      }
    }
  }
  if (tile === "*" && Math.abs(rowOffset - tileLength / 2) < .83 && state.y > -.33 && state.y < 1.45) {
    const key = row * lanes + lane;
    if (!state.collected.has(key)) {
      state.collected.add(key);
      burst(laneX(lane), .92, (row + .5) * tileLength, "#ffe39b");
      tone(720, .2, "sine", .30, 1080);
    }
  }
  if (tile === "C" && state.grounded && (state.checkpoint?.row ?? -1) < row) {
    state.checkpoint = { row, z: row * tileLength + .2, lane, gems: [...state.collected] };
    announce("チェックポイント");
    tone(440, .32, "sine", .25);
    tone(660, .28, "sine", .23, 660, .085);
  }
  for (const effect of state.effects) {
    effect.x += effect.vx * dt;
    effect.y += effect.vy * dt;
    effect.z += effect.vz * dt;
    effect.vy -= 8 * dt;
    effect.life -= dt;
  }
  state.effects = state.effects.filter((effect) => effect.life > 0);
  if (messageTime > 0 && (messageTime -= realDt) <= 0) ui.toast.hidden = true;
  updateHud();
  if (state.z >= stage.finish) finish();
  else music(stage);
}

let width = 0;
let height = 0;
let scale = 1;
let backdrop;
const camera = { x: 0, y: 8, z: -8, cx: 0, cy: 0, focal: 1, sin: .5, cos: .86 };
const stars = Array.from({ length: 87 }, (_, index) => [
  ((index * 73.137 + 17) % 100) / 100, ((index * 21.517 + 9) % 100) / 100, 0.3 + (index % 5) * .18,
]);
function resize() {
  const box = canvas.getBoundingClientRect();
  width = box.width;
  height = box.height;
  scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  backdrop = null;
}
new ResizeObserver(resize).observe(canvas);
resize();

function project(x, y, z) {
  const forward = z - camera.z;
  const down = camera.y - y;
  const depth = Math.max(.12, forward * camera.cos + down * camera.sin);
  const factor = camera.focal / depth;
  return [camera.cx + (x - camera.x) * factor, camera.cy + (down * camera.cos - forward * camera.sin) * factor, factor];
}
function polygon(ctx, points, color, edge = null) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = .7;
    ctx.stroke();
  }
}
function line(ctx, a, b, color, thickness = 1) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.stroke();
}
function disc(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function makeBackdrop(stage, menu, narrow) {
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const ctx = layer.getContext("2d");
  ctx.scale(scale, scale);
  const night = stage.themeId === "night";
  const daytime = stage.themeId === "day";
  const sunX = width * (narrow ? .79 : menu ? .84 : .80);
  const sunY = height * (narrow && menu ? .54 : .20);
  const sunRadius = height * (narrow ? .056 : .083);
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, stage.sky[0]);
  sky.addColorStop(.31, stage.sky[1]);
  sky.addColorStop(.64, stage.sky[2]);
  sky.addColorStop(1, stage.sky[3]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(sunX, sunY, sunRadius * .65, sunX, sunY, sunRadius * 3.4);
  glow.addColorStop(0, stage.sun + "a8");
  glow.addColorStop(1, stage.sun + "00");
  disc(ctx, sunX, sunY, sunRadius * 3.4, glow);
  disc(ctx, sunX, sunY, sunRadius, stage.sun);
  if (night) {
    for (const [x, y, radius] of stars) {
      disc(ctx, x * width, y * height * .67, radius * 1.25, "#f9f4ffc7");
    }
    for (const [x, y, r] of [[-.27, -.23, .17], [.31, .18, .12], [-.23, .30, .09], [.19, -.39, .06]]) {
      disc(ctx, sunX + x * sunRadius, sunY + y * sunRadius, r * sunRadius, "#dbceac7a");
    }
  }
  ctx.save();
  ctx.globalAlpha = daytime ? .53 : .29;
  for (let index = 0; index < 15; index++) {
    const x = ((index * 43.963 + 8) % 100) / 100 * width;
    const y = height * (.09 + ((index * 31.71) % 100) / 160);
    const span = (index % 4 + 2) * height * .037;
    const cloud = night ? "#c8bcff" : "#fffaf5";
    for (const [offset, rise, size] of [[-.58, 0, .44], [-.19, -.09, .63], [.28, -.02, .49], [.6, .04, .32]]) {
      ctx.beginPath();
      ctx.ellipse(x + offset * span, y + rise * span, span * size, span * size * .36, -.06, 0, Math.PI * 2);
      ctx.fillStyle = cloud;
      ctx.fill();
    }
  }
  ctx.restore();
  for (const [index, fill] of stage.mountains.entries()) {
    const level = height * (.68 + index * .075);
    ctx.beginPath();
    ctx.moveTo(0, level);
    for (let x = 0; x <= 8; x++) {
      const left = width * x / 8;
      const rise = Math.sin((x + 3) * (index + .8)) * height * .07;
      ctx.quadraticCurveTo(left + width / 16, level + rise - height * .06, left + width / 8, level + rise);
    }
    ctx.lineTo(width * 1.13, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (menu) {
    const shade = narrow ? ctx.createLinearGradient(0, 0, 0, height * .65) : ctx.createLinearGradient(0, 0, width * .66, 0);
    shade.addColorStop(0, "#fff8f0");
    shade.addColorStop(narrow ? .31 : .19, "#fff8f0fa");
    shade.addColorStop(narrow ? .77 : .62, "#fff8f083");
    shade.addColorStop(1, "#fff8f000");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }
  return layer;
}

function box(x, z, halfX, halfZ, bottom, top, colors, border) {
  const near = z - halfZ;
  const far = z + halfZ;
  if (near < camera.z + .24) return;
  const left = x - halfX;
  const right = x + halfX;
  const a = project(left, top, near), b = project(right, top, near);
  const c = project(right, top, far), d = project(left, top, far);
  const e = project(left, bottom, near), f = project(right, bottom, near);
  if (camera.x < left) polygon(context, [a, e, project(left, bottom, far), d], colors[2]);
  if (camera.x > right) polygon(context, [b, f, project(right, bottom, far), c], colors[2]);
  polygon(context, [a, b, f, e], colors[1]);
  if (top < camera.y) polygon(context, [a, b, c, d], colors[0], border);
  return [a, b, c, d];
}
function tile(stage, kind, lane, row) {
  if (kind === "-") return;
  const x = laneX(lane);
  const z = (row + .5) * tileLength;
  const deck = stage.deck;
  const base = kind === "+" ? "#3ac58d" : kind === "C" ? "#7f84f7" : kind === "=" ? "#dba0fa" : deck[(row + lane) % 2];
  const pulse = (state.mode === "playing" ? Math.max(0, 1 - ((state.elapsed + state.phase) * state.bpm / 60 % 1) * 5) : 0);
  const edge = row % 2 === 0 ? Math.round(90 + pulse * 125).toString(16).padStart(2, "0") : "6c";
  const face = box(x, z, laneWidth * .484, tileLength * .486, -.46, 0, [base, deck[2], deck[3]], deck[4] + edge);
  if (!face) return;
  if (lane === 0 || lane === lanes - 1 || kind === "C" || kind === "=") {
    const [a, b, c, d] = face;
    const weight = clamp(a[2] * .025, .45, 2);
    if (lane === 0) line(context, a, d, deck[4] + "aa", weight);
    if (lane === lanes - 1) line(context, b, c, deck[4] + "aa", weight);
    if (kind === "C" || kind === "=") line(context, a, b, stage.glow, weight);
  }
  if (kind === "+") {
    for (const offset of [-.44, .37]) {
      const a = project(x - .44, .01, z + offset - .26);
      const b = project(x, .01, z + offset + .26);
      const c = project(x + .44, .01, z + offset - .26);
      line(context, a, b, "#aafecc", clamp(a[2] * .043, 1, 3));
      line(context, b, c, "#aafecc", clamp(a[2] * .043, 1, 3));
    }
  } else if (kind === "=") {
    const checker = (row + lane) % 2 ? "#f4f9c3" : "#1f393d";
    for (const offset of [-.41, .41]) {
      const p = project(x + offset - .25, .01, z - .43);
      const r = project(x + offset + .25, .01, z - .43);
      polygon(context, [p, r, project(x + offset + .25, .01, z + .43), project(x + offset - .25, .01, z + .43)], offset < 0 ? checker : (checker === "#1f393d" ? "#f4f9c3" : "#1f393d"));
    }
  } else if (((row * 3 + lane) % 5 === 0) && row >= 0) {
    line(context, project(x - .48, .007, z - .93), project(x - .15, .007, z - .93), deck[4] + "88", 1);
    line(context, project(x - .48, .007, z - .93), project(x - .48, .007, z - .42), deck[4] + "88", 1);
  }
}
function block(kind, x, z) {
  const top = kind === "H" ? 3.05 : .83;
  const face = box(x, z, .57, .59, 0, top, ["#ffc85b", "#ee6855", "#ff9b57"], "#fff4b4aa");
  if (!face) return;
  const h = top * .78;
  const a = project(x - .57, h, z - .595);
  const b = project(x + .57, h, z - .595);
  line(context, a, b, "#ffe0a5", clamp(a[2] * .035, .6, 4));
  if (kind === "H") {
    const a = project(x - .41, top, z - .598);
    const b = project(x - .41, .16, z - .598);
    line(context, a, b, "#ffe0a567", clamp(a[2] * .02, .5, 1.6));
  }
}
function crystal(x, z, clock) {
  const angle = clock * 2.3 + z * .08;
  const y = 1.13 + Math.sin(clock * 3.4 + z) * .12;
  const points = Array.from({ length: 4 }, (_, index) => {
    const spin = angle + index * Math.PI / 2;
    return project(x + Math.cos(spin) * .34, y, z + Math.sin(spin) * .34);
  });
  const top = project(x, y + .58, z);
  const bottom = project(x, y - .49, z);
  const center = project(x, y, z);
  const glow = context.createRadialGradient(center[0], center[1], 0, center[0], center[1], center[2] * .85);
  glow.addColorStop(0, "#ffd2846c");
  glow.addColorStop(1, "#ffd28400");
  disc(context, center[0], center[1], center[2] * .85, glow);
  for (let index = 0; index < 4; index++) {
    if (Math.sin(angle + (index + .5) * Math.PI / 2) > .23) continue;
    const next = (index + 1) % 4;
    polygon(context, [top, points[index], points[next]], ["#fff2b7", "#ffe698", "#ffdc80", "#ffcc68"][index]);
    polygon(context, [bottom, points[index], points[next]], ["#dea057", "#f6ba61", "#fece75", "#ffa661"][index]);
  }
}
function gate(stage, z, checkpoint) {
  const half = laneWidth * 2.53;
  const top = checkpoint ? 2.95 : 4;
  const colors = [stage.glow, stage.deck[3], stage.deck[2]];
  box(-half, z, .15, .18, 0, top, colors);
  box(half, z, .15, .18, 0, top, colors);
  box(0, z, half + .15, .18, top - .25, top, colors);
  for (const x of [-half, half]) {
    const a = project(x, .16, z - .191);
    const b = project(x, top - .14, z - .191);
    line(context, a, b, stage.glow, clamp(a[2] * .09, 1, 5));
  }
}
function drawBall(x, y, z, angle, stage) {
  if (y >= -.18) {
    const [sx, sy, s] = project(x, .016, z);
    context.beginPath();
    context.ellipse(sx, sy, s * (.58 + Math.max(y, 0) * .12), s * .24, 0, 0, Math.PI * 2);
    context.fillStyle = `rgba(8,21,24,${Math.max(.1, .53 - y * .12)})`;
    context.fill();
  }
  const [cx, cy, s] = project(x, y + ballRadius, z);
  const r = s * ballRadius;
  const halo = context.createRadialGradient(cx, cy, r * .45, cx, cy, r * 2);
  halo.addColorStop(0, stage.glow + "91");
  halo.addColorStop(1, stage.glow + "00");
  disc(context, cx, cy, r * 2, halo);
  const paint = context.createRadialGradient(cx - r * .42, cy - r * .55, r * .08, cx, cy, r * 1.08);
  paint.addColorStop(0, "#f4ffeb");
  paint.addColorStop(.26, stage.glow);
  paint.addColorStop(.66, stage.deck[1]);
  paint.addColorStop(1, stage.deck[2]);
  disc(context, cx, cy, r, paint);
  context.save();
  context.beginPath();
  context.arc(cx, cy, r, 0, Math.PI * 2);
  context.clip();
  context.translate(cx, cy);
  context.rotate(-.37);
  context.strokeStyle = "#10393b8f";
  context.lineWidth = Math.max(1, r * .095);
  for (let index = 0; index < 4; index++) {
    const offset = Math.sin(angle * .7 + index * Math.PI / 2);
    context.beginPath();
    context.ellipse(0, offset * r * .97, r * Math.sqrt(1 - offset * offset), r * .22, 0, 0, Math.PI);
    context.stroke();
  }
  context.restore();
  disc(context, cx - r * .31, cy - r * .43, r * .107, "#ffffffd5");
}

function render() {
  if (width <= 0 || height <= 0) return;
  const stage = activeStage();
  const menu = state.mode === "menu";
  const narrow = width < 690 && width / height < 1.18;
  const cursor = menu ? .75 + Math.sin(clock * .5) * .4 : state.z;
  const angle = menu ? .53 : .68;
  Object.assign(camera, {
    x: menu ? -1.10 : cameraX,
    y: menu ? 7.5 : 9.6,
    z: cursor - (menu ? (narrow ? 12 : 10) : 8.7),
    cx: width * (menu ? (narrow ? .56 : .68) : .5),
    cy: height * (menu ? (narrow ? .77 : .56) : .55),
    focal: Math.min(height * (menu ? .96 : 1.05), width * (narrow ? 1.40 : 1.07)),
    sin: Math.sin(angle), cos: Math.cos(angle),
  });
  const backdropKey = `${state.selected}:${menu}:${narrow}`;
  if (!backdrop || backdrop.key !== backdropKey) {
    backdrop = { key: backdropKey, canvas: makeBackdrop(stage, menu, narrow) };
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.drawImage(backdrop.canvas, 0, 0);
  context.setTransform(scale, 0, 0, scale, 0, 0);

  const rows = menu ? preview : stage.rows;
  const start = Math.max(-5, Math.ceil((camera.z + .24) / tileLength));
  const end = Math.min(rows.length - 1, Math.floor(cursor / tileLength) + (menu ? 15 : 13));
  const ballRow = Math.floor(cursor / tileLength);
  const tracks = [0, 4, 1, 3, 2].sort((a, b) => Math.abs(laneX(b) - camera.x) - Math.abs(laneX(a) - camera.x));
  for (let row = end; row >= start; row--) {
    const distance = (row + .5) * tileLength - cursor;
    const fog = menu ? (distance - 18) / 33 : (distance - 15) / 30;
    context.globalAlpha = 1 - clamp(fog, 0, 1);
    if (context.globalAlpha <= .005) continue;
    const segment = rows[row] || newRow;
    if (row % 5 === 1) {
      const side = row % 2 === 0 ? 1 : -1;
      for (let index = 0; index < 2; index++) {
        const x = side * (7.8 + index * 2.6);
        const z = (row + .4 + index * .9) * tileLength;
        box(x, z, .5 + index * .25, .67, -6.3, -.7 + index * .8, [stage.deck[1], stage.deck[2], stage.deck[3]], stage.deck[4] + "59");
      }
    }
    for (const lane of tracks) tile(stage, segment[lane], lane, row);

    const z = (row + .5) * tileLength;
    if (z > camera.z + 1) {
      for (const lane of tracks) {
        const kind = segment[lane];
        if (kind === "H" || kind === "x") block(kind, laneX(lane), z);
        if (kind === "*" && (menu || !state.collected.has(row * lanes + lane))) crystal(laneX(lane), z, clock);
      }
      if ((segment[0] === "C" || segment[0] === "=") && rows[row - 1]?.[0] !== segment[0]) gate(stage, z, segment[0] === "C");
    }
    if (row === ballRow) {
      const x = menu ? Math.sin(clock * .63) * .56 : state.x;
      const y = menu ? Math.sin(clock * 1.7) * .055 : state.y;
      drawBall(x, y, cursor, menu ? clock * 2.2 : state.animation, stage);
    }
  }
  context.globalAlpha = 1;
  if (!menu) {
    for (const effect of state.effects) {
      const p = project(effect.x, effect.y, effect.z);
      context.globalAlpha = effect.life / .58;
      const r = clamp(p[2] * .033, 1, 5);
      polygon(context, [[p[0], p[1] - r], [p[0] + r, p[1]], [p[0], p[1] + r], [p[0] - r, p[1]]], effect.color);
    }
    context.globalAlpha = 1;
  }
}

let previous = 0;
let accumulator = 0;
const stepSize = 1 / 120;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function frame(now) {
  const dt = previous ? clamp((now - previous) / 1000, 0, .065) : 0;
  previous = now;
  if (state.mode === "playing" || (state.mode === "menu" && !reducedMotion.matches)) clock += dt;
  if (state.mode === "playing") {
    if (state.track) {
      accumulator = clamp(trackPlayer.currentTime - state.seek - state.elapsed, 0, .18);
    } else accumulator += dt;
    while (accumulator >= stepSize && state.mode === "playing") {
      update(stepSize);
      accumulator -= stepSize;
    }
  } else {
    accumulator = 0;
  }
  if (state.mode !== "editor") render();
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
