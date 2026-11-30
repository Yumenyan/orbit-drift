"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("world");
const lanes = 5;
const laneWidth = 3.35;
const courseEdge = laneWidth * 2.5;
const steeringEdge = courseEdge + 1.20;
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
  garden: { theme:"WIND GARDEN", world:"garden", color:"#50af73", candy:"#ffa5c5", sky:["#96d9aa","#faf4bf"],
    deck:["#81c975","#bfe9a4","#50a16a","#e9f3be"] },
  glacier: { theme:"ICE VALLEY", world:"glacier", color:"#5b99db", candy:"#c6caff", sky:["#8cb6ec","#edf7ff"],
    deck:["#9bcdf3","#d7f6ff","#619bcc","#edfaff"] },
  lava: { theme:"EMBER ISLAND", world:"lava", color:"#ee8651", candy:"#ffd375", sky:["#ef9568","#ffd2a0"],
    deck:["#d49689","#ffd0aa","#a7626c","#ffe4bd"] },
  deep: { theme:"SUNLIT REEF", world:"deep", color:"#389cb8", candy:"#e98baa", sky:["#78cadd","#c8eee7"],
    deck:["#79c8ba","#b7ecdc","#428eae","#ebefd8"] },
};
const builtInNotes = [60, 67, 72, 67, 62, 69, 74, 69, 64, 71, 76, 71, 65, 72, 77, 72];
const tilesPerBeat = 2;
const courseSpeed = (bpm) => tilesPerBeat * tileLength * bpm / 60;
const stages = [
  {
    ...themes.day, themeId: "day", name: "ソーダ雲の道", difficulty: "初級", bpm: 136, speed: 8.6,
    notes: builtInNotes,
    sections: [
      [".....", ".H*H.", "I...S", ".B.B.", "..x..", "L...R", ".K*..", "....."],
      ["HH...", "HH.*.", "HH...", ".....", "...HH", ".*.HH", "...HH", "....."],
      ["-...-", "-.*.-", "-...-", "..+..", "-----", "-...-", "..*..", "....."],
      ["P...V", "H.H.H", ".*...", "H.H.H", ".....", ".*x..", "D...D", "..*.."],
      ["--...", "--.*.", "--...", ".....", "...--", ".*.--", "...--", "....."],
      [".....", ".H.H.", "..*..", ".....", "+++++", "-----", ".....", "..*.."],
      [".....", "H...H", "H.*.H", "HH.HH", "HH*HH", ".....", "..x..", "....."],
    ],
  },
  {
    ...themes.sunset, themeId: "sunset", name: "ピーチサンセット", difficulty: "中級", bpm: 154, speed: 10.1,
    notes: [57, 64, 69, 72, 60, 67, 72, 76, 62, 69, 74, 77, 55, 62, 67, 71],
    sections: [
      ["O...F", "HH...", "HH.*.", "HH.x.", "T....", "...HH", ".*.HH", "....M"],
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
  stage.rating = orbitChart.chartRating(stage.editRows ?? stage.rows,stage.bpm,stage.difficultyKey);
  stage.difficulty = stage.rating.label;
  stage.songTitle ??= stage.theme;
  stage.finish = (stage.rows.length - 1.35) * tileLength;
  return stage;
}
function songCharts(song,charts,intro) {
  const variants=Object.fromEntries(orbitChart.difficulties.map(key=>{
    const {theme,rows}=charts[key];
    return [key,sizeCourse({...song,...themes[theme],themeId:theme,difficultyKey:key,
      editRows:rows,rows:intro.concat(rows,finishRows)})];
  }));
  return {...variants.sour,variants};
}
for (const [index,stage] of stages.entries()) {
  const rows=stage.sections.slice(0,4).flat().concat(".....","CCCCC",".....",...stage.sections.slice(4));
  const charts=orbitChart.variants(rows,stage.themeId);
  charts.sweet.theme=["garden","sunset","glacier"][index];
  charts.spicy.theme=["deep","lava","night"][index];
  stages[index]=songCharts({...stage,songTitle:stage.theme},charts,startRows);
}
const storeKey = "orbit-drift-v1";
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storeKey) || "{}") || {}; } catch { /* Storage may be unavailable. */ }
let records = Array.isArray(saved.records) ? saved.records : [];
let soundEnabled = saved.sound !== false;
const difficultyRecords=saved.difficultyRecords ?? {};
function save() {
  try { localStorage.setItem(storeKey, JSON.stringify({ records, difficultyRecords, sound: soundEnabled })); } catch { /* Play can continue. */ }
}

const ui = {
  menu: byId("menu"), start: byId("start-button"), select: byId("stage-section"), cards: byId("stages"),
  preview: byId("preview-label"), hud: byId("hud"), progress: byId("progress"), percent: byId("percent"),
  gems: byId("gems"), toast: byId("toast"), overlay: byId("overlay"), pause: byId("pause-button"),
  sound: byId("sound-button"), touch: byId("touch-controls"), continue: byId("continue-button"),
  restart: byId("restart-button"), return: byId("menu-button"),
};
const state = { mode: "menu", returnMode: "menu", selected: 0, difficulty: "sour", checkpoint: null, collected: new Set(), effects: [] };
const input = { pointer: null, jumpBuffer: 0, keys: new Set() };
const library = { url: "", tracks: [], catalogCount: 0 };
let customStage = null;
const trackPlayer = new Audio();
trackPlayer.preload = "auto";
trackPlayer.volume = .64;
let trackGeneration = 0;

let cameraX = 0;
let messageTime = 0;
let clock = 0;
const activeStage = () => stages[state.selected].variants[state.difficulty];
const progress = () => clamp(Math.floor(state.z / activeStage().finish * 100), 0, 100);
const laneX = (lane) => (lane - centerLane) * laneWidth;
const recordFor=(index,key)=>key==="sour" ? records[index] : difficultyRecords[index+":"+key];

function refreshRecords() {
  ui.cards.querySelectorAll("button").forEach((button, index) => {
    button.setAttribute("aria-pressed", index === state.selected);
    const record = recordFor(index,state.difficulty);
    button.querySelector(".stage-best").textContent = record ? (record.clear ? "★ CLEAR" : `${record.progress}%`) : "—";
  });
}
function selectStage(index) {
  state.selected = index;
  document.documentElement.style.setProperty("--accent", activeStage().color);
  byId("preview-number").textContent = `STAGE ${String(index + 1).padStart(2, "0")}`;
  byId("preview-name").textContent = activeStage().theme;
  refreshRecords();
}
function selectDifficulty(key) {
  if(!orbitChart.difficulties.includes(key)) return;
  state.difficulty=key;
  selectStage(state.selected);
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
function chartStage(course,assets={}) {
  const chart=course.chart;
  const track=assets.track;
  const theme=themes[course.theme];
  const title=chart?.title ?? track?.title ?? theme.theme;
  const bpm=track?.bpm ?? course.bpm;
  const file=assets.file;
  const music=file ? {title,bpm,file,offset:chart?.offset ?? 0} : track;
  return songCharts({name:course.name,bpm,speed:10,notes:builtInNotes,songTitle:title,track:music,
    jacket:assets.jacket ?? track?.jacket}, course.charts ?? orbitChart.variants(course.rows,course.theme),customStartRows);
}
function replaceCatalogStages(entries, selectFirst = false) {
  const active=stages[state.selected];
  stages.splice(builtInCount,stages.length-builtInCount,...entries,...(customStage?[customStage]:[]));
  renderCards();
  const index=stages.indexOf(active);
  selectStage(selectFirst && entries.length ? builtInCount : Math.max(0,index));
}
function installCourse(course,assets={},select=true,key=state.difficulty) {
  const previous=stages.indexOf(customStage);
  customStage=chartStage(course,assets);
  if(previous>=0) stages[previous]=customStage;
  else stages.push(customStage);
  renderCards();
  if(select) { state.difficulty=key; selectStage(stages.indexOf(customStage)); }
}
renderCards();
selectStage(0);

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
  const track = activeStage().track;
  const bpm = activeStage().bpm;
  const speed = courseSpeed(bpm);
  const z = checkpoint?.z ?? 0;
  Object.assign(state, {
    z, bpm, speed, track, seek: (track?.offset ?? 0) + z / speed, x: laneX(checkpoint?.lane ?? centerLane),
    targetX: laneX(checkpoint?.lane ?? centerLane), y: 0, vy: 0, grounded: true, coyote: 0,
    pad: -1, elapsed: 0, phase: z / speed, collected: new Set(checkpoint?.gems), effects: [], animation: 0, step: -1,
    squash: 1, lean: 0, recoil: 0, trail: [], trailTime: 0, end: null,
    runTime:checkpoint ? state.runTime : 0, result:null, goalHeld:false,
    gimmickScore:checkpoint?.gimmickScore ?? 0, activated:new Set(checkpoint?.activated), crumbles:new Map(),
    ignoredHazards:new Set(), shield:checkpoint?.shield ?? false, magnet:0, reverse:0, drift:0, steerAnchor:laneX(checkpoint?.lane??centerLane),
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
  state.countdownEnd=performance.now()+3000;
  state.goTime=0;
  setMode("countdown");
  prepareTrack();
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
  const key=`${state.selected}:${state.difficulty}`;
  const previous=recordFor(state.selected,state.difficulty) ?? {};
  const record={
    progress: Math.max(progress(),previous.progress || 0),
    clear: clear || Boolean(previous.clear),
    gems: Math.max(state.collected.size,previous.gems || 0),
  };
  if(state.difficulty==="sour") records[state.selected]=record;
  else difficultyRecords[key]=record;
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
  if (!["playing","countdown"].includes(state.mode)) return;
  state.countdownRemaining=state.mode==="countdown" ? Math.max(0,state.countdownEnd-performance.now()) : null;
  showDialog("paused", "PAUSE", "一時停止", activeStage().name, "再開");
}
function resume() {
  document.activeElement?.blur();
  unlockAudio();
  if(state.countdownRemaining!==null) {
    state.countdownEnd=performance.now()+state.countdownRemaining;
    setMode("countdown");
    return;
  }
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
  if(state.mode!=="playing") return;
  storeProgress(true);
  burst(state.x, 1, state.z + 3, "#ff85aa", 36, true);
  pulse(state.x, .07, state.z, "#ffe348", .85);
  [523, 659, 784, 1047].forEach((pitch, index) => tone(pitch, .31, "sine", .28, pitch, index * .09));
  const allGems = activeStage().gemCount > 0 && state.collected.size === activeStage().gemCount;
  const next = state.selected < builtInCount - 1 && state.returnMode==="menu";
  const elapsed=state.runTime;
  const crystals=state.collected.size;
  const score=2500 + progress()*100 + crystals*350 + state.gimmickScore + (allGems?2000:0);
  state.result={elapsed,score,crystals,total:activeStage().gemCount};
  const time=formatClock(elapsed);
  showDialog("clear", allGems ? "PERFECT CLEAR" : "RESULT", "曲をクリア！",
    `クリアタイム ${time} ／ スコア ${score} ／ クリスタル ${crystals}`, next ? "次のステージ" : "もう一度", next);
}
function formatClock(seconds,precision=2) {
  const resolution=10**precision;
  const ticks=Math.round(Math.max(0,seconds)*resolution);
  const minutes=Math.floor(ticks/(60*resolution));
  const remainder=ticks%(60*resolution)/resolution;
  return `${minutes}:${remainder.toFixed(precision).padStart(3+precision,"0")}`;
}
ui.start.addEventListener("click", () => { state.returnMode = "menu"; startRun(); });
ui.pause.addEventListener("click", pause);
ui.continue.addEventListener("click", () => {
  if (state.mode === "paused") {
    resume();
  } else if (state.mode === "clear") {
    if (state.selected < builtInCount - 1 && state.returnMode==="menu") selectStage(state.selected + 1);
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
function prepareTrack() {
  ++trackGeneration;
  accumulator = 0;
  if (!state.track) { trackPlayer.pause(); trackPlayer.removeAttribute("src"); trackPlayer.load(); return; }
  trackPlayer.src = state.track.file;
  trackPlayer.currentTime = state.seek;
}
trackPlayer.addEventListener("ended", () => {
  if(state.mode!=="playing" || !state.track) return;
  let remaining=clamp(trackPlayer.currentTime-state.seek-state.elapsed,0,.35);
  while(remaining>=stepSize && state.mode==="playing") {
    update(stepSize);
    remaining-=stepSize;
  }
  if(state.mode==="playing") {
    state.runTime+=remaining;
    finish();
  }
});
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
    if (state.mode === "playing" || state.mode==="countdown") pause();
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
  state.steerAnchor = fraction * steeringEdge;
  state.targetX = state.reverse > 0 ? -state.steerAnchor : state.steerAnchor;
}
canvas.addEventListener("pointerdown", (event) => {
  if (state.mode !== "playing" || event.button !== 0 || input.pointer) return;
  if (event.pointerType === "mouse") {
    steer(event.clientX);
    return;
  }
  canvas.setPointerCapture(event.pointerId);
  input.pointer = { id: event.pointerId, x: event.clientX, start: state.steerAnchor };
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
  state.steerAnchor = clamp(pointer.start+change,-steeringEdge,steeringEdge);
  state.targetX = state.reverse>0 ? -state.steerAnchor : state.steerAnchor;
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
  state.runTime+=realDt;
  state.elapsed+=realDt;
  if (state.goalHeld) {
    updateEffects(realDt);
    if(!state.track) finish();
    return;
  }
  const dt = realDt * state.speed / stage.speed;
  input.jumpBuffer = Math.max(0, input.jumpBuffer - realDt);
  state.z += state.speed * realDt;
  state.animation += state.speed * realDt / ballRadius;
  const steerDirection = Number(input.keys.has("ArrowRight") || input.keys.has("KeyD")) -
    Number(input.keys.has("ArrowLeft") || input.keys.has("KeyA"));
  state.magnet=Math.max(0,state.magnet-realDt);
  const reversed=state.reverse>0;
  state.reverse=Math.max(0,state.reverse-realDt);
  if(reversed && state.reverse===0) state.targetX=state.steerAnchor;
  const currentLane=clamp(Math.round(state.x/laneWidth+centerLane),0,lanes-1);
  const floor=state.grounded ? stage.rows[Math.floor(state.z/tileLength)]?.[currentLane] : null;
  const sticky=floor==="S", ice=floor==="I";
  if(steerDirection) {
    state.steerAnchor=clamp(state.steerAnchor+steerDirection*28*realDt,-steeringEdge,steeringEdge);
    state.targetX=state.reverse>0 ? -state.steerAnchor : state.steerAnchor;
  }
  const oldX=state.x;
  const belt=floor==="L"?-9.1:floor==="R"?9.1:0;
  const response=sticky?6.5:ice?11:60;
  const desired=state.targetX+state.drift;
  state.x=clamp(mix(state.x,desired,1-Math.exp(-response*realDt))+belt*realDt,-steeringEdge,steeringEdge);
  state.drift=ice ? clamp((state.x-oldX)*4.4,-1.5,1.5) : state.drift*Math.exp(-9*realDt);
  if (belt) {
    state.targetX=clamp(state.targetX+belt*realDt,-steeringEdge,steeringEdge);
    state.steerAnchor=state.reverse>0 ? -state.targetX : state.targetX;
  }
  state.lean = mix(state.lean, clamp((state.x - oldX) / realDt * -.035, -.47, .47), 1 - Math.exp(-11 * realDt));
  state.squash = mix(state.squash, state.grounded ? 1 : 1 + clamp(state.vy * .011, -.08, .14), 1 - Math.exp(-18 * realDt));
  state.recoil *= Math.exp(-14 * realDt);
  cameraX = mix(cameraX, state.x * .82, 1 - Math.exp(-14 * realDt));
  const row = Math.floor(state.z / tileLength);
  const lane = clamp(Math.round(state.x / laneWidth + centerLane), 0, lanes - 1);
  let tile = Math.abs(state.x) >= courseEdge ? "-" : stage.rows[row]?.[lane] || "-";
  const rowOffset = state.z - row * tileLength;
  if (updateGimmicks(stage,tile,row,lane,rowOffset)) tile="-";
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
        if(tryImpact(hazardRow*lanes+hazardLane)) return;
      }
    }
  }
  if (collideGimmicks(stage,row)) return;
  if(tile==="*" && Math.abs(rowOffset-tileLength/2)<.83 && state.y>-.33 && state.y<1.45) collectCrystal(row,lane);
  if (tile === "C" && state.grounded && (state.checkpoint?.row ?? -1) < row) {
    state.checkpoint = { row, z: row * tileLength + .2, lane, gems: [...state.collected],
      shield:state.shield,gimmickScore:state.gimmickScore,activated:[...state.activated] };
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
  if (state.z >= stage.finish) {
    if(!state.track) finish();
    else {
      state.z=stage.finish;
      state.goalHeld=true;
      state.y=0;
      state.vy=0;
      updateHud();
      announce("ゴール！ 曲の終了を待っています");
    }
  } else music(stage);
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
  const eye = [cameraX+shake, 9.35+recoil-fall*3, cursor-12.65];
  const target = [cameraX*.76, .70-fall*6.2, cursor+4.8];
  const view = spatial.camera(eye, target, aspect, Math.min(1.69,1.98*aspect),0,.035);
  const currentRow = Math.floor(cursor / tileLength);
  const ball = end?.kind === "impact" ? null
    : { x: state.x, y: state.y, z: state.z, roll: state.animation, squash: state.squash, lean: state.lean,
        radius: ballRadius, trail: state.trail, falling: end?.kind === "fall" };

  courseScene.draw(renderer, view, stage, stage.rows, time, {
    start: Math.max(0,currentRow-8), end: Math.min(stage.rows.length-1,currentRow+21),
    ball, collected: state.collected, effects: state.effects, phase:state.z/tileLength, state,
  });
  canvasUI.draw(renderer,canvas);
}

let previous = 0;
let lastDraw=0, drawMode, drawModeAt=0, editorFrameTime=0;
let accumulator = 0;
const stepSize = 1 / 120;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function frame(now) {
  const dt = previous ? clamp((now - previous) / 1000, 0, .065) : 0;
  if (state.mode==="countdown" && now>=state.countdownEnd) {
    state.goTime=.62;
    setMode("playing");
    if(state.track) playTrack(trackGeneration);
  }
  state.goTime=Math.max(0,(state.goTime ?? 0)-dt);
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
  editorFrameTime+=dt;
  const interval=1000/(state.mode==="playing" ? 60 : 30)-1;
  const frozen=["paused","failed"].includes(state.mode) && now-drawModeAt>375;
  if(drawMode!==state.mode || (now-lastDraw>=interval && (!frozen || canvasUI.needsFrame()))) {
    if(drawMode!==state.mode) {drawMode=state.mode;drawModeAt=now;}
    if (state.mode === "editor") renderEditor(editorFrameTime);
    else render();
    lastDraw=now;
    editorFrameTime=0;
  }
  window.requestAnimationFrame(frame);
}
document.addEventListener("DOMContentLoaded", () => window.requestAnimationFrame(frame), { once: true });
