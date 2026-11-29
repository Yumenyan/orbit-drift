"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("world");
const lanes = 5;
const laneWidth = 3.35;
const tileLength = 3.6;
const ballRadius = .87;
const hazardHalfWidth = .98;
const hazardHalfDepth = .58;
const obstacleHeight = (kind) => kind === "H" ? 3.05 : .83;
const centerLane = 2;
const newRow = ".....";
const startRows = [".....", ".....", "..*..", "....."];
const customStartRows = Array(startRows.length).fill(newRow);
const finishRows = [".....", ".....", "=====", "====="];
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
const mix = (a, b, fraction) => a + (b - a) * fraction;
const themes = {
  day: {
    theme: "SODA SKY", color: "#16afd0", candy: "#ff709f",
    sky: ["#69d7ff", "#d9f7ff"],
    deck: ["#55cadf", "#9cebf0", "#37aabd", "#c8f8fa"],
  },
  sunset: {
    theme: "PEACH SUNSET", color: "#eb6a58", candy: "#a665ee",
    sky: ["#ffadab", "#fff1bd"],
    deck: ["#ff9e83", "#ffd7a5", "#f28098", "#ffe6c2"],
  },
  night: {
    theme: "STAR PARADE", color: "#805bea", candy: "#fe8bac",
    sky: ["#ac9fff", "#ffe1f6"],
    deck: ["#ae8bf1", "#ded2ff", "#8868d2", "#f1d8fc"],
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
      [".....", "H...H", "H.x.H", ".+++.", "-----", "--..-", "--.*-", "....."],
      [".....", "--.HH", "--*HH", ".....", "HH.--", "HH*--", ".....", "Hx.xH"],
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
      [".....", "HHx..", "HH.*.", ".....", "..xHH", ".*.HH", ".....", "xx.xx"],
      [".....", "..HHH", ".*HHH", ".....", "HHH..", "HHH*.", ".....", "---.-"],
      ["---*-", ".....", "-.---", "-*---", ".....", ".+++-", "-----", "--*--"],
      [".....", "HH.HH", "HH*HH", ".....", "Hx.xH", ".....", ".H.H.", "....."],
      ["--...", "--.x.", "--.*.", ".....", "...--", ".x.--", ".*.--", "....."],
      ["H...H", "H.+.H", "-----", "--.--", "--*--", ".....", "HH.HH", "....."],
      [".....", "H.H.H", ".*...", "H.H.H", ".....", "x.H.x", "..H*.", "....."],
      [".....", "--.--", "--*--", ".....", "+++++", "-----", "--.--", "....."],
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
const input = { pointer: null, jumpBuffer: 0, keys: new Set() };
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
    rows: customStartRows.concat(course.rows, finishRows),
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
  input.keys.clear();
}
function setMode(mode) {
  state.mode = mode;
  document.body.dataset.mode = mode;
  const menu = mode === "menu";
  const editor = mode === "editor";
  const theme = editor ? themes[byId("course-theme").value] : activeStage();
  document.documentElement.style.setProperty("--accent", theme.color);
  byId("studio").hidden = !editor;
  byId("editor-button").hidden = !menu;
  const modal = ["paused", "failed", "clear"].includes(mode);
  ui.menu.hidden = menu === false;
  ui.select.hidden = menu === false;
  ui.preview.hidden = menu === false;
  ui.hud.hidden = menu || editor;
  ui.overlay.hidden = modal === false;
  ui.pause.hidden = mode !== "playing";
  ui.touch.hidden = mode !== "playing";
  ui.sound.inert = modal;
  if (mode !== "playing") {
    releaseInput();
    trackPlayer.pause();
  }
  if (menu) ui.start.focus({ preventScroll: true });
  if (editor) byId("course-view").focus({ preventScroll: true });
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
    squash: 1, lean: 0, recoil: 0, trail: [], trailTime: 0, end: null,
  });
  cameraX = state.x * .82;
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
function fail(kind) {
  const fall = kind === "fall";
  storeProgress(false);
  const duration = fall ? .92 : .58;
  state.end = { kind, duration, time: 0, x: state.x, y: state.y, z: state.z };
  if (!fall) {
    burst(state.x, state.y + ballRadius, state.z, activeStage().color, 34, true);
    pulse(state.x, state.y + .08, state.z, "#ff5f92", .48);
  }
  tone(fall ? 290 : 155, fall ? .55 : .31, fall ? "sine" : "triangle", .35, 50);
  setMode(fall ? "falling" : "impact");
}
function updateFailure(dt) {
  const end = state.end;
  end.time += dt;
  if (end.kind === "fall") {
    state.y = end.y - end.time * 2.3 - end.time ** 2 * 13;
    state.z = end.z + end.time * 3.6;
    state.animation += dt * 11;
    state.squash = 1 + Math.min(.26, end.time * .52);
    recordTrail(dt);
  }
  updateEffects(dt);
  if (end.time < end.duration) return;
  const checkpoint = state.checkpoint;
  const reason = end.kind === "fall" ? "コースアウト" : "障害物にヒット";
  showDialog("failed", "TRY AGAIN", reason, `到達 ${progress()}%　／　クリスタル ${state.collected.size} / ${activeStage().gemCount}`,
    checkpoint ? "チェックポイントから" : "リトライ", Boolean(checkpoint));
}
function finish() {
  storeProgress(true);
  burst(state.x, 1, state.z + 3, "#ff85aa", 36, true);
  pulse(state.x, .07, state.z, "#ffe348", .85);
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
const steeringKeys = new Set(["ArrowLeft", "ArrowRight", "KeyA", "KeyD"]);
window.addEventListener("keyup", (event) => input.keys.delete(event.code));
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
  if (state.mode === "playing" && steeringKeys.has(event.code)) {
    event.preventDefault();
    input.keys.add(event.code);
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
  const center = rect.width / 2;
  const radius = Math.min(rect.width * .46, Math.max(rect.width * .25, rect.height * .43));
  const fraction = clamp((clientX - rect.left - center) / radius, -1, 1);
  state.targetX = fraction * laneX(lanes - 1);
}
canvas.addEventListener("pointerdown", (event) => {
  if (state.mode !== "playing" || event.button !== 0 || input.pointer) return;
  if (event.pointerType === "mouse") {
    steer(event.clientX);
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
  const change = (event.clientX - pointer.x) / Math.max(100, canvas.clientWidth * .48) * laneWidth * (lanes - 1);
  state.targetX = clamp(pointer.start + change, laneX(0), laneX(lanes - 1));
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(name, (event) => {
    if (input.pointer?.id === event.pointerId) input.pointer = null;
  });
}

function burst(x, y, z, color, count = 12, shatter = false) {
  const palette = [color, "#fff8c5", "#ff68a3", "#6ee3ef", "#a383f5"];
  for (let index = 0; index < count; index++) {
    const angle = index * 2.39996;
    const velocity = (shatter ? 4.2 : 2.1) + index % 5 * .42;
    const life = (shatter ? .49 : .30) + index % 5 * .065;
    state.effects.push({
      x, y, z, vx: Math.cos(angle)*velocity, vz: Math.sin(angle)*velocity, vy: 1.25 + index%7*.61,
      life, duration: life, color: palette[index%palette.length], size: shatter ? .20 : .12, phase: angle,
    });
  }
}
function pulse(x, y, z, color, duration = .47) {
  state.effects.push({ x, y, z, color, life: duration, duration, ring: true });
}
function recordTrail(dt) {
  state.trailTime += dt;
  if (state.trailTime < .035) return;
  state.trailTime %= .035;
  state.trail.unshift({ x: state.x, y: state.y, z: state.z });
  if (state.trail.length > 11) state.trail.pop();
}
function updateEffects(dt) {
  for (const effect of state.effects) {
    effect.life -= dt;
    if (effect.ring) continue;
    effect.x += effect.vx * dt;
    effect.y += effect.vy * dt;
    effect.z += effect.vz * dt;
    effect.vy -= 9 * dt;
  }
  state.effects = state.effects.filter((effect) => effect.life > 0);
}
function update(realDt) {
  const stage = activeStage();
  const dt = realDt * state.speed / stage.speed;
  input.jumpBuffer = Math.max(0, input.jumpBuffer - realDt);
  state.z += state.speed * realDt;
  state.elapsed += realDt;
  state.animation += state.speed * realDt / ballRadius;
  const steerDirection = Number(input.keys.has("ArrowRight") || input.keys.has("KeyD")) -
    Number(input.keys.has("ArrowLeft") || input.keys.has("KeyA"));
  state.targetX = clamp(state.targetX + steerDirection * 28 * realDt, laneX(0), laneX(lanes - 1));
  const oldX = state.x;
  state.x = mix(state.x, state.targetX, 1 - Math.exp(-60 * realDt));
  state.lean = mix(state.lean, clamp((state.x - oldX) / realDt * -.035, -.47, .47), 1 - Math.exp(-11 * realDt));
  state.squash = mix(state.squash, state.grounded ? 1 : 1 + clamp(state.vy * .011, -.08, .14), 1 - Math.exp(-18 * realDt));
  state.recoil *= Math.exp(-14 * realDt);
  cameraX = mix(cameraX, state.x * .82, 1 - Math.exp(-14 * realDt));
  const row = Math.floor(state.z / tileLength);
  const lane = clamp(Math.round(state.x / laneWidth + centerLane), 0, lanes - 1);
  const tile = stage.rows[row]?.[lane] || "-";
  const rowOffset = state.z - row * tileLength;
  if (state.grounded && tile === "+" && rowOffset > tileLength * .48 && state.pad !== row) {
    state.pad = row;
    state.vy = 12.6;
    state.recoil = .19;
    state.grounded = false;
    state.coyote = 0;
    input.jumpBuffer = 0;
    burst(state.x, .12, state.z, stage.color, 20);
    pulse(state.x, .08, state.z, "#ff77a8");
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
      if (state.vy < -4) {
        state.squash = .79;
        state.recoil = -.12;
        burst(state.x, .08, state.z, stage.color);
      }
      state.y = 0;
      state.vy = 0;
      state.grounded = true;
    }
  }
  if (state.y < -.64) {
    fail("fall");
    return;
  }
  for (let hazardRow = Math.max(0, row - 1); hazardRow <= row + 1; hazardRow++) {
    const distance = Math.abs(state.z - (hazardRow + .5) * tileLength);
    if (distance > hazardHalfDepth + ballRadius) continue;
    const hazardTiles = stage.rows[hazardRow] || newRow;
    for (let hazardLane = 0; hazardLane < lanes; hazardLane++) {
      const kind = hazardTiles[hazardLane];
      if (kind !== "H" && kind !== "x") continue;
      const height = obstacleHeight(kind);
      if (Math.abs(state.x - laneX(hazardLane)) < hazardHalfWidth + ballRadius && state.y < height && state.y + ballRadius * 2 > 0) {
        fail("impact");
        return;
      }
    }
  }
  if (tile === "*" && Math.abs(rowOffset - tileLength / 2) < .83 && state.y > -.33 && state.y < 1.45) {
    const key = row * lanes + lane;
    if (!state.collected.has(key)) {
      state.collected.add(key);
      burst(laneX(lane), .92, (row + .5) * tileLength, "#ffcc42", 19);
      pulse(laneX(lane), .07, (row + .5) * tileLength, "#ffd050");
      tone(720, .2, "sine", .30, 1080);
    }
  }
  if (tile === "C" && state.grounded && (state.checkpoint?.row ?? -1) < row) {
    state.checkpoint = { row, z: row * tileLength + .2, lane, gems: [...state.collected] };
    burst(state.x, .32, state.z, "#a47bf6", 26);
    pulse(state.x, .07, state.z, "#bd8cff", .67);
    announce("チェックポイント");
    tone(440, .32, "sine", .25);
    tone(660, .28, "sine", .23, 660, .085);
  }
  recordTrail(realDt);
  updateEffects(realDt);
  if (messageTime > 0 && (messageTime -= realDt) <= 0) ui.toast.hidden = true;
  updateHud();
  if (state.z >= stage.finish) finish();
  else music(stage);
}

function mountScene(target) {
  let renderer;
  function initialize() {
    try { renderer = spatial.create(target); }
    catch (error) { console.error(error); }
    target.dataset.graphics = renderer ? "ready" : "unavailable";
  }
  initialize();
  target.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    renderer = null;
    target.dataset.graphics = "unavailable";
    pause();
  });
  target.addEventListener("webglcontextrestored", initialize);
  return () => renderer;
}

const gameScene = mountScene(canvas);
function render() {
  const renderer = gameScene();
  if (!renderer || !canvas.clientWidth || !canvas.clientHeight) return;
  const stage = activeStage();
  const aspect = canvas.clientWidth / canvas.clientHeight;
  const compact = aspect < 1;
  const moving = !reducedMotion.matches;
  const time = clock;
  if (state.mode === "menu") {
    const screen = canvasUI.screen();
    const pan = moving ? Math.sin(time*.28)*.75 : 0;
    const eye = [pan,3.7,-13.8];
    const target = [0,1.7,3.2];
    const view = spatial.camera(eye,target,aspect,Math.min(1.71,aspect*2.68));
    courseScene.lobby(renderer,view,stage,time,screen,compact);
    canvasUI.draw(renderer,canvas);
    return;
  }
  const end = state.end;
  const recoil = moving ? state.recoil : 0;
  const fall = moving && end?.kind === "fall" ? Math.min(1,end.time) : 0;
  const shake = moving && end?.kind === "impact" ? Math.sin(end.time*69)*Math.max(0,.34-end.time) : 0;
  const cursor = state.z;
  const eye = [cameraX+shake, 8.35+recoil-fall*3, cursor-12.4];
  const target = [cameraX*.76, .70-fall*6.2, cursor+4.8];
  const view = spatial.camera(eye, target, aspect, Math.min(1.69,1.98*aspect),0,.035);
  const currentRow = Math.floor(cursor / tileLength);
  const ball = end?.kind === "impact" ? null
    : { x: state.x, y: state.y, z: state.z, roll: state.animation, squash: state.squash, lean: state.lean,
        radius: ballRadius, trail: state.trail, falling: end?.kind === "fall" };

  courseScene.draw(renderer, view, stage, stage.rows, time, {
    start: Math.max(0,currentRow-5), end: Math.min(stage.rows.length-1,currentRow+21),
    ball, collected: state.collected, effects: state.effects,
  });
  canvasUI.draw(renderer,canvas);
}

let previous = 0;
let accumulator = 0;
const stepSize = 1 / 120;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function frame(now) {
  const dt = previous ? clamp((now - previous) / 1000, 0, .065) : 0;
  previous = now;
  if (["playing","falling","impact","clear"].includes(state.mode) || (state.mode === "menu" && !reducedMotion.matches)) clock += dt;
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
  if (state.mode === "falling" || state.mode === "impact") updateFailure(dt);
  if (state.mode === "clear") updateEffects(dt);
  if (state.mode === "editor") renderEditor(dt);
  else render();
  window.requestAnimationFrame(frame);
}
document.addEventListener("DOMContentLoaded", () => window.requestAnimationFrame(frame), { once: true });
