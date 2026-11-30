"use strict";

const studio = {
  name: byId("course-name"), theme: byId("course-theme"), bpm: byId("course-bpm"), track: byId("course-track"),
  status: byId("editor-status"), musicStatus: byId("music-status"),
  catalogUrl: byId("catalog-url"), courseUrl: byId("course-url"), file: byId("course-file"),
  audioFile:byId("chart-audio"), jacketFile:byId("chart-jacket"), chartTitle:byId("chart-title"), chartOffset:byId("chart-offset"),
  jumpRow:byId("chart-jump-row"), generationBpm:byId("generation-bpm"),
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
  ...orbitChart.gimmicks,
];
const kindsByKey = Object.fromEntries(tileKinds.map((item) => [item.key, item]));
const draftKey = "orbit-drift-editor-v1";
const initialCourse = {
  format: orbitFormat.fileType, version: 1, name: "わたしのコース", theme: "day", bpm: 142,
  rows: [".....", "..*..", ".H.H.", ".....", "..+..", "-----", "..*..", ".....", "CCCCC", ".....", ".....", "....."],
};
let rows = initialCourse.rows.slice();
let editDifficulty="sour";
let editorCharts=orbitChart.variants(rows,initialCourse.theme);
let editorSessions={};
let preferred = null;
let boundChart = null;
let palettePage=0;
const paletteSize=7;
let generating=false;
let mediaVersion=0;
let editorRating;
let ratingKey;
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
  studio.track.replaceChildren();
  addOption(studio.track,"","コース標準曲");
  for (const track of library.tracks) addOption(studio.track,track.id,`${track.title} · ${track.bpm} BPM`);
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
  studio.track.disabled = Boolean(boundChart?.audio);
  const editorTrack = library.tracks.find((item) => item.id === studio.track.value);
  studio.bpm.disabled = Boolean(editorTrack);
  if (editorTrack) studio.bpm.value = editorTrack.bpm;
}
function checkedPreferredTrack() {
  const track = library.tracks.find((item) => item.id === studio.track.value);
  if (boundChart?.audio) return null;
  if (track) return { catalog: library.url, track: track.id };
  return studio.track.value === "@saved" ? preferred : null;
}

function syncChartFields() {
  studio.chartTitle.value=boundChart?.title ?? "";
  studio.chartOffset.value=Math.round((boundChart?.offset ?? 0)*1000);
  studio.chartOffset.disabled=!boundChart?.audio;
}
async function resolveAssets(course) {
  const assets={};
  let warning="";
  if(course.chart?.audio) assets.file=await orbitMedia.url(course.chart.audio);
  if(course.chart?.jacket) {
    try { assets.jacket=await orbitMedia.url(course.chart.jacket); }
    catch(error) { warning=error.message; }
  }
  if(course.music && !assets.file) {
    try {
      const tracks=await loadLibrary(course.music.catalog);
      assets.track=tracks.find(item=>item.id===course.music.track);
      if(!assets.track) throw new Error("指定された曲IDがありません。");
    } catch(error) { warning=`コースの標準曲を使います。 ${error.message}`; }
  }
  return { assets,warning };
}
async function catalogStages(tracks,signal) {
  const entries=[];
  const source=stages[0];
  for(let start=0;start<tracks.length;start+=8) {
    const batch=tracks.slice(start,start+8);
    const result=await Promise.all(batch.map(async track=>{
      const fallback={name:track.title.slice(0,40),theme:source.themeId,rows:source.editRows,bpm:track.bpm};
      if(!track.course) return chartStage(fallback,{track});
      try {
        const course=parseCourse(await orbitFormat.read(track.course,signal,orbitChart.limits.maxPackage),track.course);
        const jacket=track.jacket ?? (course.chart?.jacket?.data ? await orbitMedia.url(course.chart.jacket) : null);
        return chartStage(course,{track,jacket});
      } catch(error) {
        if (signal.aborted) throw error;
        return null;
      }
    }));
    entries.push(...result.filter(Boolean));
  }
  return entries;
}

const repositoryCatalog = "https://raw.githubusercontent.com/Yumenyan/orbit-drift/main/music/tracks.csv";
async function loadLibrary(inputUrl, chooseFirst = false, catalogId = orbitFormat.resource(inputUrl.trim())) {
  const url = orbitFormat.resource(inputUrl.trim());
  if (library.url === catalogId && library.tracks.length) {
    if (chooseFirst && library.catalogCount) selectStage(builtInCount);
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
    const entries=await catalogStages(tracks,signal);
    if (libraryRequest!==request) throw new DOMException("Cancelled","AbortError");
    Object.assign(library,{url:catalogId,tracks,catalogCount:entries.length});
    replaceCatalogStages(entries,chooseFirst);
    studio.catalogUrl.value = catalogId;
    refreshTrackOptions();
    const missing=tracks.length-entries.length;
    const summary=`${entries.length}曲を読み込みました。`;
    notice(studio.musicStatus,missing ? `${summary} ${missing}曲のコースを取得できませんでした。` : summary,missing ? "error" : "ok");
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

for(const [id,label] of Object.entries(orbitFormat.themes)) addOption(studio.theme,id,label);
function rememberVariant() {
  editorCharts[editDifficulty]={rows,theme:studio.theme.value};
  editorSessions[editDifficulty]={selectedRow,selectedLane,history};
}
function switchEditorDifficulty(key) {
  if(key===editDifficulty || !Object.hasOwn(editorCharts,key)) return;
  rememberVariant();
  editDifficulty=key;
  rows=editorCharts[key].rows;
  studio.theme.value=editorCharts[key].theme;
  ({selectedRow,selectedLane,history}=editorSessions[key] ?? {selectedRow:0,selectedLane:centerLane,history:[]});
  resetEditorCamera(selectedRow);
  syncEditorTheme();
  updateTools();
  saveDraft();
}
function currentCourse() {
  rememberVariant();
  const music = checkedPreferredTrack();
  return orbitFormat.course({
    format: orbitFormat.fileType, version: 2, name: studio.name.value, bpm: studio.bpm.value,
    charts:editorCharts, ...(music ? { music } : {}), ...(boundChart ? {chart:boundChart} : {}),
  });
}
let draftTimer;
function saveDraft() {
  clearTimeout(draftTimer);
  draftTimer=undefined;
  try { localStorage.setItem(draftKey, JSON.stringify(currentCourse())); } catch { /* An incomplete draft can keep being edited. */ }
}
function scheduleDraft() {
  clearTimeout(draftTimer);
  draftTimer=setTimeout(saveDraft,160);
}
window.addEventListener("pagehide",()=>{ if(draftTimer!==undefined) saveDraft(); });
function updateTools() {
  const kind = kindsByKey[rows[selectedRow][selectedLane]];
  const nextKey=editDifficulty+":"+studio.bpm.value+":"+rows.join("");
  if(ratingKey!==nextKey) {
    editorRating=orbitChart.chartRating(rows,Number(studio.bpm.value)||120,editDifficulty);
    ratingKey=nextKey;
  }
  const rowTime=(selectedRow+4.5)*30/orbitChart.playbackBpm(Number(studio.bpm.value)||120)+(boundChart?.offset ?? 0);
  const position=formatClock(rowTime,1);
  byId("row-count").textContent = `${selectedRow+1} / ${rows.length} 行 · ${position} · ${kind.name}`;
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
  palettePage=Math.floor(tileKinds.findIndex(tile=>tile.key===key)/paletteSize);
  for (const item of palette.children) item.setAttribute("aria-pressed",item.dataset.tile === key);
}
function movePalette(delta) {
  palettePage=clamp(palettePage+delta,0,Math.ceil(tileKinds.length/paletteSize)-1);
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
  key.textContent = index%paletteSize+1;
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
    scheduleDraft();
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
  if(previous.metadata) {
    ({preferred,boundChart,editorCharts,editDifficulty}=previous.metadata);
    editorSessions={};
    studio.name.value=previous.metadata.name;
    studio.theme.value=previous.metadata.theme;
    studio.bpm.value=previous.metadata.bpm;
    syncChartFields();
    syncEditorTheme();
    refreshTrackOptions();
  }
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
for (const field of [studio.name, studio.theme, studio.bpm]) field.addEventListener("input", () => { updateTools(); saveDraft(); });
function syncEditorTheme() {
  if (state.mode === "editor") document.documentElement.style.setProperty("--accent", themes[studio.theme.value].color);
}
studio.theme.addEventListener("change", syncEditorTheme);

function showCourse(course) {
  mediaVersion++;
  const variants=course.charts ?? orbitChart.variants(course.rows,course.theme);
  editorCharts=Object.fromEntries(orbitChart.difficulties.map(key=>[key,{theme:variants[key].theme,rows:[...variants[key].rows]}]));
  editorSessions={};
  editDifficulty="sour";
  rows=editorCharts.sour.rows;
  selectedRow = 0;
  selectedLane = centerLane;
  resetEditorCamera();
  history = [];
  studio.name.value = course.name;
  studio.theme.value = editorCharts.sour.theme;
  syncEditorTheme();
  studio.bpm.value = course.bpm;
  preferred = course.music ?? null;
  boundChart = course.chart ?? null;
  syncChartFields();
  refreshTrackOptions();
  updateTools();
}
function parseCourse(text, base) {
  if (text.length > orbitChart.limits.maxPackage) throw new Error("コースファイルは35 MB以下にしてください。");
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("コースファイルの内容を読み取れませんでした。"); }
  return orbitFormat.course(data, base);
}
async function localizeCourse(course){
  if(course.chart) course.chart=await orbitMedia.importChart(course.chart);
  return course;
}
async function loadCourseUrl(inputUrl, fromLink = false) {
  const url = orbitFormat.resource(inputUrl.trim());
  courseRequest?.abort();
  const request = new AbortController();
  courseRequest = request;
  notice(studio.status, "コースを読み込んでいます…");
  if (fromLink) ui.start.disabled = true;
  try {
    const course = await localizeCourse(parseCourse(await orbitFormat.read(url, request.signal,orbitChart.limits.maxPackage), url));
    if (request !== courseRequest) return;
    showCourse(course);
    saveDraft();
    if (fromLink) {
      const {assets,warning} = await resolveAssets(course);
      if (request !== courseRequest) return;
      installCourse(course,assets);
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
    if (file.size > orbitChart.limits.maxPackage) throw new Error("コースファイルは35 MB以下にしてください。");
    const requested=++mediaVersion;
    const course = await localizeCourse(parseCourse(await file.text()));
    if(requested!==mediaVersion) return;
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
    name: `${stage.name}のコピー`, bpm: stage.bpm,
    charts:Object.fromEntries(orbitChart.difficulties.map(key=>[key,{theme:stage.variants[key].themeId,rows:stage.variants[key].editRows}])),
  });
  studio.courseUrl.value = "";
  saveDraft();
  notice(studio.status, "組み込みステージを複製しました。", "ok");
});
byId("save-course").addEventListener("click", async () => {
  try {
    const course = currentCourse();
    if(course.chart) {
      for(const field of ["audio","jacket"]) if(course.chart[field]?.key) {
        course.chart[field]=await orbitMedia.embed(course.chart[field]);
      }
    }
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
async function testCourse(auto) {
  if(testButton.disabled) return;
  testButton.disabled = true;
  try {
    const course = currentCourse();
    saveDraft();
    const {assets,warning} = await resolveAssets(course);
    if (state.mode !== "editor") return;
    installCourse(course,assets,true,editDifficulty);
    if (warning) notice(studio.status, warning, "error");
    state.returnMode = "editor";
    window.scrollTo(0, 0);
    if(auto) await startAutoRun();
    else startRun();
  } catch (error) {
    notice(studio.status, error.message, "error");
  } finally {
    testButton.disabled = false;
  }
}
testButton.addEventListener("click",()=>testCourse(false));
byId("auto-test-course").addEventListener("click",()=>testCourse(true));
byId("editor-button").addEventListener("click", () => {
  setMode("editor");
  window.scrollTo(0, 0);
});
byId("close-editor").addEventListener("click", () => {
  setMode("menu");
  window.scrollTo(0, 0);
});
function setChartMetadata() {
  if(!boundChart) return;
  const title=studio.chartTitle.value.trim();
  const offset=Number(studio.chartOffset.value)/1000;
  if (title) boundChart.title=title;
  if (!studio.chartOffset.disabled && Number.isFinite(offset) && offset>=0 && offset<=30 && offset<boundChart.duration) boundChart.offset=offset;
  updateTools();
  saveDraft();
}
studio.chartTitle.addEventListener("input",setChartMetadata);
studio.chartOffset.addEventListener("change",()=>{
  setChartMetadata();
  syncChartFields();
});
function detachAudio() {
  if(!boundChart?.audio) return;
  const {title,jacket}=boundChart;
  boundChart=jacket?{title,jacket,duration:null,offset:0}:null;
  syncChartFields();
  refreshTrackOptions();
  updateTools();
  saveDraft();
}
function chooseCourseAudio() {
  try {
    orbitFormat.bpm(studio.generationBpm.value);
    studio.audioFile.click();
  } catch(error) {
    notice(studio.status,error.message,"error");
    studio.generationBpm.focus({preventScroll:true});
  }
}
studio.audioFile.addEventListener("change",async()=>{
  const file=studio.audioFile.files[0];
  studio.audioFile.value="";
  if(!file) return;
  courseRequest?.abort();
  const version=++mediaVersion;
  generating=true;
  notice(studio.status,"指定BPMで曲の音の立ち上がりを確認中…");
  try {
    const analysis=await orbitChart.analyze(file,studio.generationBpm.value);
    const mime=/^audio\//.test(file.type)?file.type:"application/octet-stream";
    const audio=await orbitMedia.save(new Blob([file],{type:mime}));
    if(version!==mediaVersion) return;
    rememberVariant();
    const backup={
      rows:rows.slice(),selectedRow,selectedLane,
      metadata:{name:studio.name.value,theme:studio.theme.value,bpm:studio.bpm.value,preferred,boundChart,editorCharts,editDifficulty},
    };
    const title=file.name.replace(/\.[^.]+$/,"").slice(0,90).trim() || "アップロード曲";
    const chart={title,duration:analysis.duration,offset:analysis.offset,audio,jacket:boundChart?.jacket};
    showCourse({name:[...title].slice(0,40).join("").slice(0,40),theme:studio.theme.value,bpm:analysis.bpm,charts:orbitChart.variants(analysis.rows,studio.theme.value,true),chart});
    history.push(backup);
    updateTools();
    saveDraft();
    const storage=audio.persistent ? "" : " 音源を残すには .orbit で保存してください。";
    notice(studio.status,`${analysis.bpm} BPM · 3難易度（各${analysis.rows.length}行）を生成しました。${storage}`,"ok");
  } catch(error) {
    if(version===mediaVersion) notice(studio.status,error.message,"error");
  } finally { generating=false; }
});
studio.jacketFile.addEventListener("change",async()=>{
  const file=studio.jacketFile.files[0];
  studio.jacketFile.value="";
  if(!file) return;
  const version=mediaVersion;
  try {
    if(!/^image\/(png|jpeg|webp)$/.test(file.type) || !file.size || file.size>orbitChart.limits.maxJacket) {
      throw new Error("ジャケットは1 MB以下の PNG、JPEG、WebP を選んでください。");
    }
    const preview=await createImageBitmap(file);
    preview.close();
    const jacket=await orbitMedia.save(file);
    if(version!==mediaVersion) return;
    boundChart={title:studio.name.value.trim()||"オリジナル曲",duration:null,offset:0,...boundChart,jacket};
    syncChartFields();
    saveDraft();
    notice(studio.status,jacket.persistent?"ジャケットを設定しました。":"ジャケットを残すには .orbit で保存してください。","ok");
  } catch(error) { notice(studio.status,error.message,"error"); }
});
async function addDraftChart() {
  try {
    const course=currentCourse();
    const {assets,warning}=await resolveAssets(course);
    installCourse(course,assets,true,editDifficulty);
    saveDraft();
    notice(studio.status,warning || "コース選択にコースを追加しました。",warning?"error":"ok");
  } catch(error) { notice(studio.status,error.message,"error"); }
}
let restored = initialCourse;
try {
  const previous = localStorage.getItem(draftKey);
  if (previous) restored = parseCourse(previous);
} catch { /* The default course remains available. */ }
showCourse(restored);
const initialMediaVersion=mediaVersion;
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
  if(!course && restored.chart?.audio) {
    try {
      const {assets}=await resolveAssets(restored);
      if(!customStage && mediaVersion===initialMediaVersion) installCourse(restored,assets,false);
    } catch(error) { notice(studio.status,error.message,"error"); }
  }
  if (course) {
    try {
      await loadCourseUrl(course, true);

    } catch (error) {
      notice(studio.musicStatus, error.message, "error");
      byId("music-source").open = true;
    } finally {
      ui.start.disabled = false;
    }
  }
})();
