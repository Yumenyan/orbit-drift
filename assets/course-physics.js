"use strict";

function initialCourseRunner(stage,checkpoint) {
  const x=laneX(checkpoint?.lane ?? centerLane);
  return {z:checkpoint?.z ?? 0,x,targetX:x,steerAnchor:x,elapsed:0,speed:courseSpeed(stage.bpm),
    y:0,vy:0,grounded:true,coyote:0,pad:-1,
    gimmickScore:checkpoint?.gimmickScore ?? 0,activated:new Set(checkpoint?.activated),crumbles:new Map(),
    ignoredHazards:new Set(),shield:checkpoint?.shield ?? false,magnet:0,reverse:0,drift:0,
    collected:new Set(checkpoint?.gems)};
}

function stepCourse(stage,run,controls,realDt,steerDirection=0,emit) {
  run.elapsed+=realDt;
  const dt = realDt * run.speed / stage.speed;
  controls.jumpBuffer = Math.max(0, controls.jumpBuffer - realDt);
  run.z += run.speed * realDt;
  run.magnet=Math.max(0,run.magnet-realDt);
  const reversed=run.reverse>0;
  run.reverse=Math.max(0,run.reverse-realDt);
  if(reversed && run.reverse===0) run.targetX=run.steerAnchor;
  const currentLane=clamp(Math.round(run.x/laneWidth+centerLane),0,lanes-1);
  const floor=run.grounded ? stage.rows[Math.floor(run.z/tileLength)]?.[currentLane] : null;
  const sticky=floor==="S", ice=floor==="I";
  if(controls.anchor!==undefined) {
    run.steerAnchor=controls.anchor;
    run.targetX=run.reverse>0 ? -controls.anchor : controls.anchor;
  }
  if(steerDirection) {
    run.steerAnchor=clamp(run.steerAnchor+steerDirection*28*realDt,-steeringEdge,steeringEdge);
    run.targetX=run.reverse>0 ? -run.steerAnchor : run.steerAnchor;
  }
  const oldX=run.x;
  const belt=floor==="L"?-9.1:floor==="R"?9.1:0;
  const response=sticky?6.5:ice?11:60;
  const desired=run.targetX+run.drift;
  run.x=clamp(mix(run.x,desired,1-Math.exp(-response*realDt))+belt*realDt,-steeringEdge,steeringEdge);
  run.drift=ice ? clamp((run.x-oldX)*4.4,-1.5,1.5) : run.drift*Math.exp(-9*realDt);
  if (belt) {
    run.targetX=clamp(run.targetX+belt*realDt,-steeringEdge,steeringEdge);
    run.steerAnchor=run.reverse>0 ? -run.targetX : run.targetX;
  }
  emit?.("steer",(run.x-oldX)/realDt,realDt);
  const row = Math.floor(run.z / tileLength);
  const lane = clamp(Math.round(run.x / laneWidth + centerLane), 0, lanes - 1);
  let tile = Math.abs(run.x) >= courseEdge ? "-" : stage.rows[row]?.[lane] || "-";
  const rowOffset = run.z - row * tileLength;
  if (updateGimmicks(stage,run,tile,row,lane,rowOffset,emit)) tile="-";
  if (run.grounded && tile === "+" && rowOffset > tileLength * .48 && run.pad !== row) {
    run.pad = row;
    run.vy = 12.6;
    run.grounded = false;
    run.coyote = 0;
    controls.jumpBuffer = 0;
    emit?.("pad");
  } else if (controls.jumpBuffer > 0 && (run.grounded || run.coyote > 0)) {
    run.vy = 8.7;
    run.grounded = false;
    run.coyote = 0;
    controls.jumpBuffer = 0;
    emit?.("jump");
  }
  if (run.grounded && tile === "-") {
    run.grounded = false;
    run.coyote = .09;
  }
  run.coyote = Math.max(0, run.coyote - dt);
  if (!run.grounded) {
    run.vy -= 22 * dt;
    run.y += run.vy * dt;
    if (run.y <= 0 && run.y > -.38 && tile !== "-" && run.vy < 0) {
      if(run.vy < -4) emit?.("land");
      run.y = 0;
      run.vy = 0;
      run.grounded = true;
    }
  }
  if (run.y < -.64) {
    return "fall";
  }
  for (let hazardRow = Math.max(0, row - 1); hazardRow <= row + 1; hazardRow++) {
    const distance = Math.abs(run.z - (hazardRow + .5) * tileLength);
    if (distance > hazardHalfDepth + ballRadius) continue;
    const hazardTiles = stage.rows[hazardRow] || newRow;
    for (let hazardLane = 0; hazardLane < lanes; hazardLane++) {
      const kind = hazardTiles[hazardLane];
      if (kind !== "H" && kind !== "x") continue;
      const height = obstacleHeight(kind);
      if (Math.abs(run.x - laneX(hazardLane)) < hazardHalfWidth + ballRadius && run.y < height && run.y + ballRadius * 2 > 0) {
        if(tryImpact(run,hazardRow*lanes+hazardLane,emit)) return "impact";
      }
    }
  }
  if (collideGimmicks(stage,run,row,emit)) return "impact";
  if(tile==="*" && Math.abs(rowOffset-tileLength/2)<.83 && run.y>-.33 && run.y<1.45) collectCrystal(run,row,lane,emit);
  if(tile==="C" && run.grounded) emit?.("checkpoint",row,lane);
  return run.z>=stage.finish ? "goal" : null;
}
