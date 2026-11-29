"use strict";

function movingBarrierX(row,lane,phase) {
  return laneX(lane)+Math.sin(phase*1.24+row*.61)*laneWidth*.52;
}
function laserOn(row,phase) {
  return Math.sin((phase-row)*Math.PI/2+row*.78)>.05;
}
function collectCrystal(row,lane) {
  const key=row*lanes+lane;
  if(state.collected.has(key)) return;
  state.collected.add(key);
  const x=laneX(lane), z=(row+.5)*tileLength;
  burst(x,.92,z,"#ffcc42",19);
  pulse(x,.07,z,"#ffd050");
  tone(720,.2,"sine",.30,1080);
}
function tryImpact(key) {
  if (state.ignoredHazards.has(key)) return false;
  if (state.shield) {
    state.shield=false;
    state.ignoredHazards.add(key);
    burst(state.x,ballRadius,state.z,"#57d9bc",22);
    announce("シールドでガード");
    return false;
  }
  fail("impact");
  return true;
}
function updateGimmicks(stage,tile,row,lane,rowOffset) {
  const key=row*lanes+lane;
  if(tile==="D" && state.grounded && !state.crumbles.has(key)) {
    state.crumbles.set(key,state.elapsed+.066);
    burst(state.x,.08,state.z,"#ee7986",9);
  }
  if (state.grounded && rowOffset>=tileLength*.43 && "BPKVF".includes(tile) && !state.activated.has(key)) {
    state.activated.add(key);
    const gimmick=orbitChart.kinds[tile];
    if(tile==="B") state.gimmickScore+=750;
    if(tile==="K") state.shield=true;
    if(tile==="V") state.magnet=2.1;
    if(tile==="F") {
      state.reverse=1.48;
      state.targetX=-state.steerAnchor;
    }
    if(tile==="P") {
      const preferredLane=lanes-1-lane===lane ? lane+1 : lanes-1-lane;
      const landing = stage.rows[row][preferredLane];
      if(!"-HxMTDO".includes(landing)) state.x=state.targetX=laneX(preferredLane);
    }
    pulse(state.x,.055,state.z,gimmick.color,.44);
    burst(state.x,.23,state.z,gimmick.color,17);
    announce(gimmick.name);
    tone(458,.19,"triangle",.33,825);
  }
  if(state.magnet>0 && state.y>-.4) {
    for(let next=row-1;next<=row+1;next++) {
      if(Math.abs(state.z-(next+.5)*tileLength)>4.7) continue;
      for(let j=0;j<lanes;j++){
        if(stage.rows[next]?.[j]==="*" && Math.abs(state.x-laneX(j))<=laneWidth*1.43) collectCrystal(next,j);
      }
    }
  }
  return tile==="D" && state.crumbles.has(key) && state.elapsed>=state.crumbles.get(key);
}
function collideGimmicks(stage,row) {
  const phase=state.z/tileLength;
  for(let r=Math.max(0,row-1);r<=row+1;r++){
    const tiles=stage.rows[r];
    const delta=Math.abs(state.z-(r+.5)*tileLength);
    if (!tiles || delta>hazardHalfDepth+ballRadius) continue;
    for(let lane=0;lane<lanes;lane++){
      const kind=tiles[lane];
      if(!"MTO".includes(kind)) continue;
      const x=kind==="M"?movingBarrierX(r,lane,phase):laneX(lane);
      const width=kind==="O"?laneWidth*.39:hazardHalfWidth;
      if(Math.abs(state.x-x)>width+ballRadius*.7 || state.y<-.40) continue;
      const hit=kind==="M" ? state.y<1.62 :
        kind==="T" ? delta<.18+ballRadius && state.y<1.02 && laserOn(r,phase) :
        delta<.94+ballRadius && state.y>.51;
      if(hit && tryImpact(r*lanes+lane)) return true;
    }
  }
  return false;
}
