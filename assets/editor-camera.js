"use strict";

const editorView = byId("course-view");
const editorScene = mountScene(editorView);
const editorCamera = { yaw: -.36, pitch: .84, distance: 23, row: 1 };
const rowOffset = customStartRows.length;
let cameraRow = 1;
let editorTime = 0;
let editorHover = null;
let editorPointer = null;
let orbitMode = false;
let previewKey, previewRows;

function resetEditorCamera(row = 0) {
  Object.assign(editorCamera, { yaw: -.36, pitch: .84, distance: 23, row: row + 1 });
  cameraRow = editorCamera.row;
  editorHover = null;
}

function editorViewpoint() {
  const { yaw, pitch, distance } = editorCamera;
  const aspect = editorView.clientWidth / Math.max(1, editorView.clientHeight);
  const center = [0, 0, (rowOffset + cameraRow + .5) * tileLength];
  const ground = distance * Math.cos(pitch);
  const eye = [Math.sin(yaw)*ground, distance*Math.sin(pitch), center[2]-Math.cos(yaw)*ground];
  const compact = editorView.clientWidth < 775 || editorView.clientHeight < 550;
  return spatial.camera(eye,center,aspect,Math.min(1.60,aspect*2.33),compact ? 0 : -.20,compact ? .20 : 0);
}

function editorRange() {
  return {
    start: Math.max(0, Math.floor(rowOffset+cameraRow)-Math.ceil(editorCamera.distance/tileLength)-9),
    end: Math.min(rowOffset+rows.length+finishRows.length-1, Math.ceil(rowOffset+cameraRow)+Math.ceil(editorCamera.distance/tileLength)+9),
  };
}

function renderEditor(dt) {
  const renderer = editorScene();
  if (!renderer || !editorView.clientWidth) return;
  editorTime += reducedMotion.matches ? 0 : dt;
  cameraRow = reducedMotion.matches ? editorCamera.row : mix(cameraRow,editorCamera.row,1-Math.exp(-14*dt));
  if(previewKey!==ratingKey) {
    previewKey=ratingKey;
    previewRows=customStartRows.concat(rows,finishRows);
  }
  const selection = { row: selectedRow+rowOffset, lane: selectedLane };
  const hover = editorHover && { row: editorHover.row+rowOffset, lane: editorHover.lane };
  courseScene.draw(renderer, editorViewpoint(), themes[studio.theme.value], previewRows, editorTime, {
    ...editorRange(), editor: true, selection, hover, previewBall: true,
  });
  canvasUI.draw(renderer,editorView);
}

function hitCell(event) {
  const rect = editorView.getBoundingClientRect();
  const view = editorViewpoint();
  const ray = spatial.ray(view,(event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
  const floor = ray[1] < 0 ? -view.eye[1]/ray[1] : Infinity;
  const { start, end } = editorRange();
  let best = Infinity;
  let result = null;
  for (let visible = start; visible <= end; visible++) {
    const row = visible-rowOffset;
    if (!rows[row]) continue;
    const z = (visible+.5)*tileLength;
    for (let lane = 0; lane < lanes; lane++) {
      const kind = rows[row][lane];
      if (kind !== "H" && kind !== "x" && kind !== "*") continue;
      const x = laneX(lane);
      const extent = kind === "*" ? .34 : hazardHalfWidth;
      const depth = kind === "*" ? .34 : hazardHalfDepth;
      const top = kind === "*" ? 1.58 : obstacleHeight(kind);
      const hit = spatial.hitBox(view.eye,ray,[x-extent,0,z-depth],[x+extent,top,z+depth]);
      if (hit < best && hit < floor) {
        best = hit;
        result = { row, lane };
      }
    }
  }
  if (result || !Number.isFinite(floor)) return result;
  const row = Math.floor((view.eye[2]+floor*ray[2])/tileLength)-rowOffset;
  const lane = Math.floor((view.eye[0]+floor*ray[0])/laneWidth+centerLane+.5);
  return row >= 0 && row < rows.length && lane >= 0 && lane < lanes ? { row, lane } : null;
}

function zoomEditor(delta) {
  editorCamera.distance = clamp(editorCamera.distance*Math.exp(delta), 7, 44);
}

function moveEditor(delta) {
  editorCamera.row = clamp(editorCamera.row+delta, -rowOffset, rows.length+finishRows.length-1);
}

editorView.addEventListener("contextmenu", (event) => event.preventDefault());
editorView.addEventListener("wheel", (event) => {
  event.preventDefault();
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? editorView.clientHeight : 1;
  if (event.shiftKey) moveEditor(Math.sign(event.deltaY));
  else zoomEditor(clamp(event.deltaY*units,-240,240)*.00145);
  editorHover = null;
}, { passive: false });
editorView.addEventListener("pointerdown", (event) => {
  if (editorPointer || ![0,1,2].includes(event.button)) return;
  event.preventDefault();
  editorView.focus({ preventScroll: true });
  editorView.setPointerCapture(event.pointerId);
  const orbit = event.button === 2 || orbitMode;
  const pan = event.button === 1 || event.shiftKey;
  editorPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, orbit, pan, edited: false };
  if (!orbit && !pan) {
    editorHover = hitCell(event);
    if (editorHover) editorPointer.edited = paintCell(editorHover);
  }
});
editorView.addEventListener("pointermove", (event) => {
  const drag = editorPointer;
  if (drag?.id === event.pointerId) {
    const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.pan) { moveEditor(dy*.035); editorHover = null; return; }
    if (drag.orbit) {
      editorCamera.yaw -= dx*.008;
      editorCamera.pitch = clamp(editorCamera.pitch+dy*.007,.26,1.51);
      editorHover = null;
      return;
    }
  }
  editorHover = hitCell(event);
  if (drag?.id === event.pointerId && editorHover && paintCell(editorHover,!drag.edited)) drag.edited = true;
});
for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
  editorView.addEventListener(name, (event) => {
    if (editorPointer?.id === event.pointerId) editorPointer = null;
    if (event.pointerType !== "mouse") editorHover = null;
  });
}
editorView.addEventListener("pointerleave", () => { editorHover = null; });
byId("camera-mode").addEventListener("click", (event) => {
  orbitMode = !orbitMode;
  event.currentTarget.setAttribute("aria-pressed", orbitMode);
  editorView.dataset.tool = orbitMode ? "orbit" : "paint";
  editorView.focus({ preventScroll: true });
});
for (const [id, change] of [
  ["view-previous", () => moveEditor(-2)], ["view-next", () => moveEditor(2)],
  ["zoom-in", () => zoomEditor(-.19)], ["zoom-out", () => zoomEditor(.19)],
  ["recenter-view", () => resetEditorCamera(selectedRow)],
]) {
  byId(id).addEventListener("click", () => { change(); editorView.focus({ preventScroll: true }); });
}
editorView.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const index = /^Digit([1-7])$/.exec(event.code)?.[1];
  if (index) {
    event.preventDefault();
    const tile=tileKinds[palettePage*paletteSize+Number(index)-1];
    if(tile) setPaint(tile.key);
    return;
  }
  const actions = {
    ArrowUp: () => selectByKeyboard(selectedRow+1,selectedLane),
    ArrowDown: () => selectByKeyboard(selectedRow-1,selectedLane),
    ArrowLeft: () => selectByKeyboard(selectedRow,selectedLane-1),
    ArrowRight: () => selectByKeyboard(selectedRow,selectedLane+1),
    KeyW: () => moveEditor(1), KeyS: () => moveEditor(-1),
    KeyA: () => { editorCamera.yaw -= .11; }, KeyD: () => { editorCamera.yaw += .11; },
    KeyQ: () => zoomEditor(-.13), KeyE: () => zoomEditor(.13),
    KeyF: () => resetEditorCamera(selectedRow),
    Home: () => selectByKeyboard(0,selectedLane),
    End: () => selectByKeyboard(rows.length-1,selectedLane),
    PageUp: () => movePalette(-1),
    PageDown: () => movePalette(1),
    Space: () => paintCell({ row: selectedRow, lane: selectedLane }),
    Enter: () => paintCell({ row: selectedRow, lane: selectedLane }),
  };
  if (Object.hasOwn(actions,event.code)) {
    event.preventDefault();
    editorHover = null;
    actions[event.code]();
  }
});

function selectByKeyboard(row, lane) {
  selectedRow = clamp(row,0,rows.length-1);
  selectedLane = clamp(lane,0,lanes-1);
  editorCamera.row = selectedRow+1;
  updateTools();
}
