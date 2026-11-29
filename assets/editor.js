"use strict";

const studio = {
  name: byId("course-name"), theme: byId("course-theme"), bpm: byId("course-bpm"), track: byId("course-track"),
  status: byId("editor-status"), musicStatus: byId("music-status"),
  catalogUrl: byId("catalog-url"), courseUrl: byId("course-url"), file: byId("course-file"),
  undo: byId("undo-edit"), remove: byId("remove-row"), add: byId("append-rows"), insert: byId("insert-row"),
};
const tileKinds = [
  { key: ".", name: "足場", icon: "■", className: "floor" },
  { key: "-", name: "穴", icon: "□", className: "gap" },
  { key: "x", name: "低いブロック", icon: "▦", className: "block" },
  { key: "H", name: "高いブロック", icon: "▉", className: "wall" },
  { key: "+", name: "ジャンプ台", icon: "▲", className: "pad" },
  { key: "*", name: "クリスタル", icon: "◆", className: "gem" },
  { key: "C", name: "チェックポイント", icon: "⚑", className: "checkpoint" },
];
const kindsByKey = Object.fromEntries(tileKinds.map((item) => [item.key, item]));
const draftKey = "orbit-drift-editor-v1";
const initialCourse = {
  format: orbitFormat.fileType, version: 1, name: "わたしのコース", theme: "day", bpm: 142,
  rows: [".....", "..*..", ".H.H.", ".....", "..+..", "-----", "..*..", ".....", "CCCCC", ".....", ".....", "....."],
};
let rows = initialCourse.rows.slice();
let preferred = null;
let selectedRow = 0;
let selectedLane = centerLane;
let paint = ".";
let history = [];
let libraryRequest;
let courseRequest;

function notice(target, message, kind = "neutral") {
  target.textContent = message;
  target.dataset.kind = kind;
}
function addOption(select, value, text) {
  const option = document.createElement("option");
  option.value = value;
  option.textContent = text;
  select.append(option);
}
function refreshTrackOptions() {
  for (const select of [trackSelect, studio.track]) {
    select.replaceChildren();
    addOption(select, "", "コース標準曲");
    for (const track of library.tracks) addOption(select, track.id, `${track.title} · ${track.bpm} BPM`);
  }
  if (preferred && preferred.catalog !== library.url) {
    addOption(studio.track, "@saved", `コース指定曲（${preferred.track}）`);
    studio.track.value = "@saved";
  } else {
    studio.track.value = preferred?.track || "";
    if (preferred && !studio.track.value) {
      addOption(studio.track, "@saved", `コース指定曲（${preferred.track}）`);
      studio.track.value = "@saved";
    }
  }
  trackSelect.value = library.selected;
  showBpm();
  const editorTrack = library.tracks.find((item) => item.id === studio.track.value);
  studio.bpm.disabled = Boolean(editorTrack);
  if (editorTrack) studio.bpm.value = editorTrack.bpm;
}
function checkedPreferredTrack() {
  const track = library.tracks.find((item) => item.id === studio.track.value);
  if (track) return { catalog: library.url, track: track.id };
  return studio.track.value === "@saved" ? preferred : null;
}

const repositoryCatalog = "https://raw.githubusercontent.com/Yumenyan/orbit-drift/main/music/tracks.csv";
async function loadLibrary(inputUrl, chooseFirst = false, catalogId = orbitFormat.resource(inputUrl.trim())) {
  const url = orbitFormat.resource(inputUrl.trim());
  if (library.url === catalogId && library.tracks.length) {
    if (chooseFirst) {
      library.selected = library.tracks[0].id;
      refreshTrackOptions();
    }
    return library.tracks;
  }
  libraryRequest?.abort();
  const request = new AbortController();
  libraryRequest = request;
  notice(studio.musicStatus, "曲一覧を読み込んでいます…");
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(6500)]);
    const data = await orbitFormat.read(url, signal);
    const tracks = orbitFormat.catalog(data, url);
    if (libraryRequest !== request) throw new DOMException("Cancelled", "AbortError");
    const saved = activeStage().preferredTrack;
    const selected = chooseFirst ? tracks[0].id :
      saved?.catalog === catalogId && tracks.some((track) => track.id === saved.track) ? saved.track : "";
    Object.assign(library, { url: catalogId, tracks, selected });
    studio.catalogUrl.value = catalogId;
    refreshTrackOptions();
    notice(studio.musicStatus, `${tracks.length}曲を読み込みました。`, "ok");
    return tracks;
  } catch (error) {
    if (error.name !== "AbortError") notice(studio.musicStatus, error.message, "error");
    throw error;
  }
}

async function loadRepositoryLibrary() {
  const localCatalog = /^https?:$/.test(location.protocol) ? new URL("./music/tracks.csv",location.href).href : null;
  if (localCatalog) {
    try { return await loadLibrary(localCatalog, false, repositoryCatalog); }
    catch (error) { if (error.name === "AbortError") throw error; }
  }
  return loadLibrary(repositoryCatalog);
}

byId("music-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!studio.catalogUrl.value.trim()) {
    notice(studio.musicStatus, "曲一覧のURLを入力してください。", "error");
    return;
  }
  loadLibrary(studio.catalogUrl.value, true).catch((error) => {
    if (error.name !== "AbortError") notice(studio.musicStatus, error.message, "error");
  });
});
studio.track.addEventListener("change", () => {
  preferred = checkedPreferredTrack();
  refreshTrackOptions();
  saveDraft();
});

function currentCourse() {
  const music = checkedPreferredTrack();
  return orbitFormat.course({
    format: orbitFormat.fileType, version: 1, name: studio.name.value, theme: studio.theme.value, bpm: studio.bpm.value,
    rows, ...(music ? { music } : {}),
  });
}
function saveDraft() {
  try { localStorage.setItem(draftKey, JSON.stringify(currentCourse())); } catch { /* An incomplete draft can keep being edited. */ }
}
function updateTools() {
  const kind = kindsByKey[rows[selectedRow][selectedLane]];
  byId("row-count").textContent = `${selectedRow+1} / ${rows.length} 行 · レーン ${selectedLane+1} · ${kind.name}`;
  studio.undo.disabled = history.length === 0;
  studio.remove.disabled = rows.length <= 4;
  studio.add.disabled = studio.insert.disabled = rows.length >= orbitFormat.limits.maxRows;
}
function snapshot() {
  history.push({ rows: rows.slice(), selectedRow, selectedLane });
  if (history.length > 70) history.shift();
}
function editRows(change) {
  snapshot();
  change();
  editorHover = null;
  editorCamera.row = selectedRow+1;
  updateTools();
  saveDraft();
}
const palette = byId("palette");
function setPaint(key) {
  paint = key;
  for (const item of palette.children) item.setAttribute("aria-pressed",item.dataset.tile === key);
}
for (const [index,tile] of tileKinds.entries()) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `tile-${tile.className}`;
  button.dataset.tile = tile.key;
  const glyph = document.createElement("span");
  glyph.textContent = tile.icon;
  glyph.setAttribute("aria-hidden","true");
  const key = document.createElement("kbd");
  key.textContent = index+1;
  key.setAttribute("aria-hidden","true");
  button.append(glyph,document.createTextNode(tile.name),key);
  button.addEventListener("click", () => { setPaint(tile.key); editorView.focus({ preventScroll: true }); });
  palette.append(button);
}
setPaint(paint);

function paintCell({ row, lane }, remember = true) {
  const value = rows[row];
  const changed = value[lane] !== paint;
  if (changed && remember) snapshot();
  selectedRow = row;
  selectedLane = lane;
  if (changed) {
    rows[row] = value.slice(0,lane)+paint+value.slice(lane+1);
    saveDraft();
  }
  updateTools();
  return changed;
}
window.addEventListener("keydown", (event) => {
  if (state.mode !== "editor" || !(event.ctrlKey || event.metaKey) || event.shiftKey ||
      event.code !== "KeyZ" || event.target.matches("input, textarea, [contenteditable]")) return;
  event.preventDefault();
  studio.undo.click();
});
studio.undo.addEventListener("click", () => {
  const previous = history.pop();
  if (!previous) return;
  ({ rows, selectedRow, selectedLane } = previous);
  editorCamera.row = selectedRow+1;
  editorHover = null;
  updateTools();
  saveDraft();
});
studio.remove.addEventListener("click", () => editRows(() => {
  rows.splice(selectedRow, 1);
  selectedRow = Math.min(rows.length - 1, selectedRow);
}));
studio.insert.addEventListener("click", () => editRows(() => rows.splice(selectedRow, 0, ".....")));
studio.add.addEventListener("click", () => {
  editRows(() => {
    selectedRow = rows.length;
    const count = Math.min(4, orbitFormat.limits.maxRows - rows.length);
    rows.push(...Array(count).fill("....."));
  });
});
for (const field of [studio.name, studio.theme, studio.bpm]) field.addEventListener("input", saveDraft);
function syncEditorTheme() {
  if (state.mode === "editor") document.documentElement.style.setProperty("--accent", themes[studio.theme.value].color);
}
studio.theme.addEventListener("change", syncEditorTheme);

function showCourse(course) {
  rows = [...course.rows];
  selectedRow = 0;
  selectedLane = centerLane;
  resetEditorCamera();
  history = [];
  studio.name.value = course.name;
  studio.theme.value = course.theme;
  syncEditorTheme();
  studio.bpm.value = course.bpm;
  preferred = course.music ?? null;
  refreshTrackOptions();
  updateTools();
}
function parseCourse(text, base) {
  if (text.length > 1024 * 1024) throw new Error("コースファイルは1MB以下にしてください。");
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("コースファイルの内容を読み取れませんでした。"); }
  return orbitFormat.course(data, base);
}
async function prepareCourseMusic(course) {
  if (!course.music) return "";
  try {
    const tracks = await loadLibrary(course.music.catalog);
    if (!tracks.some((track) => track.id === course.music.track)) throw new Error("指定された曲IDがありません。");
    return "";
  } catch (error) {
    return `曲一覧を使えないため、コースの標準曲を使います。 ${error.message}`;
  }
}
async function loadCourseUrl(inputUrl, fromLink = false) {
  const url = orbitFormat.resource(inputUrl.trim());
  courseRequest?.abort();
  const request = new AbortController();
  courseRequest = request;
  notice(studio.status, "コースを読み込んでいます…");
  if (fromLink) ui.start.disabled = true;
  try {
    const course = parseCourse(await orbitFormat.read(url, request.signal), url);
    if (request !== courseRequest) return;
    showCourse(course);
    saveDraft();
    if (fromLink) {
      const warning = await prepareCourseMusic(course);
      if (request !== courseRequest) return;
      installCourse(course);
      if (warning) {
        notice(studio.musicStatus, warning, "error");
        byId("music-source").open = true;
      }
    }
    studio.courseUrl.value = inputUrl;
    notice(studio.status, `「${course.name}」を開きました。`, "ok");
  } catch (error) {
    if (error.name !== "AbortError") {
      notice(studio.status, error.message, "error");
      if (fromLink) {
        notice(studio.musicStatus, `コースを開けませんでした。 ${error.message}`, "error");
        byId("music-source").open = true;
      }
    }
  } finally {
    if (fromLink) ui.start.disabled = false;
  }
}
byId("course-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!studio.courseUrl.value.trim()) {
    notice(studio.status, "コースのURLを入力してください。", "error");
    return;
  }
  loadCourseUrl(studio.courseUrl.value).catch((error) => notice(studio.status, error.message, "error"));
});
studio.file.addEventListener("change", async () => {
  const file = studio.file.files[0];
  if (!file) return;
  courseRequest?.abort();
  try {
    if (file.size > 1024 * 1024) throw new Error("コースファイルは1MB以下にしてください。");
    const course = parseCourse(await file.text());
    showCourse(course);
    studio.courseUrl.value = "";
    saveDraft();
    notice(studio.status, `「${course.name}」を開きました。`, "ok");
  } catch (error) {
    notice(studio.status, error.message, "error");
  } finally {
    studio.file.value = "";
  }
});
const templateStage = byId("template-stage");
for (const [index, stage] of stages.entries()) addOption(templateStage, index, stage.name);
byId("copy-stage").addEventListener("click", () => {
  courseRequest?.abort();
  const stage = stages[Number(templateStage.value)];
  showCourse({
    name: `${stage.name}のコピー`, theme: stage.themeId, bpm: stage.bpm, rows: stage.editRows,
  });
  studio.courseUrl.value = "";
  saveDraft();
  notice(studio.status, "組み込みステージを複製しました。", "ok");
});
byId("save-course").addEventListener("click", () => {
  try {
    const course = currentCourse();
    const blob = new Blob([JSON.stringify(course, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.download = `${course.name.replace(/[\\/:*?"<>|]/g, "-")}.orbit`;
    download.href = url;
    document.body.append(download);
    download.click();
    download.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice(studio.status, ".orbitファイルを保存しました。", "ok");
  } catch (error) {
    notice(studio.status, error.message, "error");
  }
});
const testButton = byId("test-course");
testButton.addEventListener("click", async () => {
  testButton.disabled = true;
  try {
    const course = currentCourse();
    saveDraft();
    const warning = await prepareCourseMusic(course);
    if (state.mode !== "editor") return;
    installCourse(course);
    if (warning) notice(studio.status, warning, "error");
    state.returnMode = "editor";
    window.scrollTo(0, 0);
    startRun();
  } catch (error) {
    notice(studio.status, error.message, "error");
  } finally {
    testButton.disabled = false;
  }
});
byId("editor-button").addEventListener("click", () => {
  setMode("editor");
  window.scrollTo(0, 0);
});
byId("close-editor").addEventListener("click", () => {
  setMode("menu");
  window.scrollTo(0, 0);
});
let restored = initialCourse;
try {
  const previous = localStorage.getItem(draftKey);
  if (previous) restored = parseCourse(previous);
} catch { /* The default course remains available. */ }
showCourse(restored);
const pageParams = new URLSearchParams(location.search);
(async () => {
  const music = pageParams.get("music");
  const course = pageParams.get("course");
  if (course) ui.start.disabled = true;
  try {
    if (music) await loadLibrary(music, true);
    else await loadRepositoryLibrary();
  } catch (error) {
    if (error.name !== "AbortError") notice(studio.musicStatus, error.message, "error");
  }
  if (course) {
    try {
      await loadCourseUrl(course, true);
      if (music && !activeStage().preferredTrack && library.tracks.length) {
        library.selected = library.tracks[0].id;
        refreshTrackOptions();
      }
    } catch (error) {
      notice(studio.musicStatus, error.message, "error");
      byId("music-source").open = true;
    } finally {
      ui.start.disabled = false;
    }
  }
})();
