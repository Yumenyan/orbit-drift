"use strict";

const studio = {
  name: byId("course-name"), theme: byId("course-theme"), bpm: byId("course-bpm"), track: byId("course-track"),
  board: byId("board"), scroll: byId("board-scroll"), status: byId("editor-status"), musicStatus: byId("music-status"),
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

async function loadLibrary(inputUrl, chooseFirst = false) {
  const url = orbitFormat.resource(inputUrl.trim());
  if (library.url === url && library.tracks.length) {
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
    const data = await orbitFormat.read(url, request.signal);
    const tracks = orbitFormat.catalog(data, url);
    if (libraryRequest !== request) throw new DOMException("Cancelled", "AbortError");
    Object.assign(library, { url, tracks, selected: chooseFirst ? tracks[0].id : "" });
    studio.catalogUrl.value = inputUrl;
    refreshTrackOptions();
    notice(studio.musicStatus, `${tracks.length}曲を読み込みました。`, "ok");
    return tracks;
  } catch (error) {
    if (error.name !== "AbortError") notice(studio.musicStatus, error.message, "error");
    throw error;
  }
}

byId("music-form").addEventListener("submit", (event) => {
  event.preventDefault();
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
function renderCell(cell, key, row, lane) {
  const kind = kindsByKey[key];
  cell.className = `cell tile-${kind.className}`;
  cell.textContent = kind.icon;
  cell.title = kind.name;
  cell.setAttribute("aria-label", `${row + 1}行 ${lane + 1}レーン ${kind.name}`);
}
function renderBoard() {
  const fragment = document.createDocumentFragment();
  rows.forEach((line, row) => {
    const tr = document.createElement("tr");
    tr.classList.toggle("selected-row", row === selectedRow);
    const index = document.createElement("th");
    index.scope = "row";
    const label = document.createElement("button");
    label.type = "button";
    label.className = "row-index";
    label.dataset.row = row;
    label.textContent = row + 1;
    label.setAttribute("aria-label", `${row + 1}行を選択`);
    index.append(label);
    tr.append(index);
    for (const [lane, key] of [...line].entries()) {
      const td = document.createElement("td");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.row = row;
      button.dataset.lane = lane;
      renderCell(button, key, row, lane);
      td.append(button);
      tr.append(td);
    }
    fragment.append(tr);
  });
  studio.board.replaceChildren(fragment);
  updateTools();
}
function selectRow(row) {
  studio.board.rows[selectedRow]?.classList.remove("selected-row");
  selectedRow = row;
  studio.board.rows[selectedRow]?.classList.add("selected-row");
  updateTools();
}
function updateTools() {
  byId("row-count").textContent = `${rows.length}行 · ${selectedRow + 1}行目を選択中`;
  studio.undo.disabled = history.length === 0;
  studio.remove.disabled = rows.length <= 4;
  studio.add.disabled = studio.insert.disabled = rows.length >= orbitFormat.limits.maxRows;
}
function snapshot() {
  history.push({ rows: rows.slice(), selectedRow });
  if (history.length > 70) history.shift();
}
function editRows(change) {
  snapshot();
  change();
  renderBoard();
  saveDraft();
}
const palette = byId("palette");
for (const tile of tileKinds) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `tile-${tile.className}`;
  button.textContent = `${tile.icon} ${tile.name}`;
  button.setAttribute("aria-pressed", tile.key === paint);
  button.addEventListener("click", () => {
    paint = tile.key;
    for (const item of palette.children) item.setAttribute("aria-pressed", item === button);
  });
  palette.append(button);
}
function cellAt(target) {
  const cell = target.closest("[data-row]");
  return cell && studio.board.contains(cell) ? cell : null;
}
function paintCell(cell, remember = true) {
  const row = Number(cell.dataset.row);
  selectRow(row);
  if (cell.dataset.lane === undefined) return false;
  const lane = Number(cell.dataset.lane);
  const value = rows[row];
  if (value[lane] === paint) return false;
  if (remember) snapshot();
  rows[row] = value.slice(0, lane) + paint + value.slice(lane + 1);
  renderCell(cell, paint, row, lane);
  updateTools();
  saveDraft();
  return true;
}
let stroke = null;
studio.board.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || event.pointerType !== "mouse") return;
  const cell = cellAt(event.target);
  if (!cell) return;
  stroke = { edited: paintCell(cell) };
});
studio.board.addEventListener("pointerover", (event) => {
  if (!stroke || event.buttons !== 1) return;
  const cell = cellAt(event.target);
  if (cell && paintCell(cell, !stroke.edited)) stroke.edited = true;
});
window.addEventListener("pointerup", () => { stroke = null; });
window.addEventListener("pointercancel", () => { stroke = null; });
studio.board.addEventListener("click", (event) => {
  const cell = cellAt(event.target);
  if (cell) paintCell(cell);
});
studio.undo.addEventListener("click", () => {
  const previous = history.pop();
  if (!previous) return;
  ({ rows, selectedRow } = previous);
  renderBoard();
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
  studio.scroll.scrollTop = studio.scroll.scrollHeight;
});
for (const field of [studio.name, studio.theme, studio.bpm]) field.addEventListener("input", saveDraft);

function showCourse(course) {
  rows = [...course.rows];
  selectedRow = 0;
  history = [];
  studio.name.value = course.name;
  studio.theme.value = course.theme;
  studio.bpm.value = course.bpm;
  preferred = course.music ?? null;
  refreshTrackOptions();
  renderBoard();
  studio.scroll.scrollTop = 0;
}
function parseCourse(text, base) {
  if (text.length > 1024 * 1024) throw new Error("コースファイルは1MB以下にしてください。");
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("コースファイルの内容を読み取れませんでした。"); }
  return orbitFormat.course(data, base);
}
async function activateCourse(course) {
  let warning = "";
  if (course.music) {
    try {
      const tracks = await loadLibrary(course.music.catalog);
      if (!tracks.some((track) => track.id === course.music.track)) throw new Error("指定された曲IDがありません。");
    } catch (error) {
      warning = `曲一覧を使えないため、コースの標準曲を使います。 ${error.message}`;
    }
  }
  installCourse(course);
  if (warning) notice(studio.musicStatus, warning, "error");
  return warning;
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
      const warning = await activateCourse(course);
      if (warning) byId("music-source").open = true;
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
    if (course.music && course.music.catalog !== library.url) {
      const warning = await activateCourse(course);
      setMode("menu");
      window.scrollTo(0, 0);
      if (warning) byId("music-source").open = true;
      notice(studio.musicStatus, warning || "カスタムコースを用意しました。プレイを押して開始します。", warning ? "error" : "ok");
      return;
    }
    installCourse(course);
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
  if (music) {
    byId("music-source").open = true;
    if (course) ui.start.disabled = true;
    try { await loadLibrary(music, true); }
    catch (error) { notice(studio.musicStatus, error.message, "error"); }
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
