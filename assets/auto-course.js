"use strict";

const autoCourse=(()=>{
  const routes=new WeakMap();
  const yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0));
  const laneOrder=[2,1,3,0,4];

  function clone(run) {
    const oldest=(Math.floor(run.z/tileLength)-1)*lanes;
    return {...run,activated:new Set([...run.activated].filter(key=>key>=oldest)),
      crumbles:new Map([...run.crumbles].filter(([key])=>key>=oldest)),
      ignoredHazards:new Set([...run.ignoredHazards].filter(key=>key>=oldest))};
  }

  function safeLane(stage,run) {
    const row=Math.floor((run.z+tileLength*.40)/tileLength);
    let best=2, penalty=Infinity;
    for(const lane of laneOrder) {
      const tile=stage.rows[row]?.[lane] ?? ".";
      const next=stage.rows[row+1]?.[lane] ?? ".";
      const risk=(tile==="-"?11:"HxMTOD".includes(tile)?8:0) + (next==="-"?2:"HxMTOD".includes(next)?1.6:0);
      const cost=risk+Math.abs(laneX(lane)-run.x)/laneWidth;
      if(cost<penalty) {best=lane;penalty=cost;}
    }
    return best;
  }

  async function plan(stage,cancelled) {
    if(routes.has(stage)) return routes.get(stage);
    await yieldFrame();
    const start=initialCourseRunner(stage);
    const ticks=Math.max(2,Math.round(tileLength/start.speed/stepSize/4));
    const maxSections=Math.ceil(stage.finish/(start.speed*stepSize*ticks))+1;
    let beam=[{run:start,tail:null,cost:0}], steps=0;
    let since=performance.now();
    for(let section=0;section<maxSections && beam.length;section++) {
      const output=new Map();
      for(const option of beam) {
        const row=Math.floor(option.run.z/tileLength);
        const terrain=(stage.rows[row] ?? "")+(stage.rows[row+1] ?? "")+(stage.rows[row+2] ?? "");
        const jumpUseful=(option.run.grounded || option.run.coyote>0) && /[-xHMTD]/.test(terrain);
        for(const lane of laneOrder) {
          for(let hop=0;hop<=(jumpUseful?1:0);hop++) {
            const run=clone(option.run);
            const controls={jumpBuffer:hop ? .13 : 0,anchor:run.reverse>0 ? -laneX(lane) : laneX(lane)};
            let result=null;
            for(let n=0;n<ticks && !result;n++) result=stepCourse(stage,run,controls,stepSize);
            steps+=ticks;
            if(result==="fall" || result==="impact") continue;
            const node={lane,hop:Boolean(hop),ticks,previous:option.tail};
            if(result==="goal") {
              const actions=[];
              for(let point=node;point;point=point.previous) actions.push(point);
              actions.reverse();
              routes.set(stage,actions);
              return actions;
            }
            const key=[Math.round(run.x*1.5),Math.round(run.y*6),Math.round(run.vy*2),run.grounded,
              run.pad,run.shield,Math.round(run.reverse*12),run.crumbles.size,lane].join("/");
            const cost=option.cost+Math.abs(option.run.x-laneX(lane))*.11+hop*.48;
            const next={run,tail:node,cost};
            if(!output.has(key) || output.get(key).cost>cost) output.set(key,next);
          }
        }
      }
      const candidates=[...output.values()];
      for(const node of candidates) {
        node.rank=node.cost+(node.run.y<0?6:0)+Math.abs(node.run.x)*.027+
          (node.tail.lane===safeLane(stage,node.run)?0:.14);
      }
      beam=candidates.sort((a,b)=>a.rank-b.rank).slice(0,16);
      if(steps>=750000 || cancelled()) return null;
      if(performance.now()-since>8) {
        await yieldFrame();
        if(cancelled()) return null;
        since=performance.now();
      }
    }
    routes.set(stage,null);
    return null;
  }

  function apply(stage,run,controls) {
    const auto=run.auto;
    const action=auto.route?.[auto.index];
    if(action) {
      if(auto.tick===0) {
        controls.jumpBuffer=action.hop ? .13 : 0;
        controls.anchor=run.reverse>0 ? -laneX(action.lane) : laneX(action.lane);
      }
      if(++auto.tick>=action.ticks) {auto.index++;auto.tick=0;}
      return;
    }
    controls.jumpBuffer=0;
    const x=laneX(safeLane(stage,run));
    controls.anchor=run.reverse>0 ? -x : x;
  }

  function recover(stage,run,result) {
    run.auto.route=null;
    run.auto.assisted=true;
    if(result==="fall") {
      run.y=.14;
      run.vy=5;
      run.grounded=false;
      run.coyote=0;
    } else {
      const row=Math.floor(run.z/tileLength);
      for(let r=Math.max(0,row-1);r<=row+1;r++) {
        for(let lane=0;lane<lanes;lane++) run.ignoredHazards.add(r*lanes+lane);
      }
    }
  }

  return {plan,apply,recover};
})();
