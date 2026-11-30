"use strict";

function movingBarrierX(row,lane,phase) {
  return laneX(lane)+Math.sin(phase*1.24+row*.61)*laneWidth*.52;
}
function laserOn(row,phase) {
  return Math.sin((phase-row)*Math.PI/2+row*.78)>.05;
}
function collectCrystal(run,row,lane,emit) {
  if(!emit) return;
  const key=row*lanes+lane;
  if(run.collected.has(key)) return;
  run.collected.add(key);
  emit("crystal",row,lane);
}
function tryImpact(run,key,emit) {
  if (run.ignoredHazards.has(key)) return false;
  if (run.shield) {
    run.shield=false;
    run.ignoredHazards.add(key);
    emit?.("guard");
    return false;
  }
  return true;
}
function updateGimmicks(stage,run,tile,row,lane,rowOffset,emit) {
  const key=row*lanes+lane;
  if(tile==="D" && run.grounded && !run.crumbles.has(key)) {
    run.crumbles.set(key,run.elapsed+.066);
    emit?.("crumble");
  }
  if (run.grounded && rowOffset>=tileLength*.43 && "BPKVF".includes(tile) && !run.activated.has(key)) {
    run.activated.add(key);
    if(tile==="B") run.gimmickScore+=750;
    if(tile==="K") run.shield=true;
    if(tile==="V") run.magnet=2.1;
    if(tile==="F") {
      run.reverse=1.48;
      run.targetX=-run.steerAnchor;
    }
    if(tile==="P") {
      const preferredLane=lanes-1-lane===lane ? lane+1 : lanes-1-lane;
      const landing = stage.rows[row][preferredLane];
      if(!"-HxMTDO".includes(landing)) run.x=run.targetX=laneX(preferredLane);
    }
    emit?.("gimmick",tile);
  }
  if(emit && run.magnet>0 && run.y>-.4) {
    for(let next=row-1;next<=row+1;next++) {
      if(Math.abs(run.z-(next+.5)*tileLength)>4.7) continue;
      for(let j=0;j<lanes;j++){
        if(stage.rows[next]?.[j]==="*" && Math.abs(run.x-laneX(j))<=laneWidth*1.43) collectCrystal(run,next,j,emit);
      }
    }
  }
  return tile==="D" && run.crumbles.has(key) && run.elapsed>=run.crumbles.get(key);
}
function collideGimmicks(stage,run,row,emit) {
  const phase=run.z/tileLength;
  for(let r=Math.max(0,row-1);r<=row+1;r++){
    const tiles=stage.rows[r];
    const delta=Math.abs(run.z-(r+.5)*tileLength);
    if (!tiles || delta>hazardHalfDepth+ballRadius) continue;
    for(let lane=0;lane<lanes;lane++){
      const kind=tiles[lane];
      if(!"MTO".includes(kind)) continue;
      const x=kind==="M"?movingBarrierX(r,lane,phase):laneX(lane);
      const width=kind==="O"?laneWidth*.39:hazardHalfWidth;
      if(Math.abs(run.x-x)>width+ballRadius*.7 || run.y<-.40) continue;
      const hit=kind==="M" ? run.y<1.62 :
        kind==="T" ? delta<.18+ballRadius && run.y<1.02 && laserOn(r,phase) :
        delta<.94+ballRadius && run.y>.51;
      if(hit && tryImpact(run,r*lanes+lane,emit)) return true;
    }
  }
  return false;
}
