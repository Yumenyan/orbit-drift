"use strict";

const courseScene = (() => {
  function outline(g, x, y, z, w, d, thickness, color) {
    g.box(x-w,y,z,thickness,.009,d,color,1);
    g.box(x+w,y,z,thickness,.009,d,color,1);
    g.box(x,y,z-d,w,.009,thickness,color,1);
    g.box(x,y,z+d,w,.009,thickness,color,1);
  }

  function pulseRing(g, x, y, z, rx, rz, width, shade) {
    for (let i = 0; i < 22; i++) {
      const a = i * Math.PI / 11, b = (i + 1) * Math.PI / 11;
      const point = (angle, factor) => [x + Math.cos(angle)*rx*factor,y,z + Math.sin(angle)*rz*factor];
      const outerA = point(a,1), outerB = point(b,1);
      const innerA = point(a,1-width), innerB = point(b,1-width);
      g.triangle(outerA, innerA, outerB, shade, .9);
      g.triangle(innerA,innerB,outerB,shade,.9);
    }
  }

  function gimmickTile(g,kind,x,z,row,lane,time,phase) {
    const gimmick=orbitChart.kinds[kind];
    if(!gimmick) return;
    const color=gimmick.color, white="#fffaf3";
    const plate=(paint,w=1.30,d=1.26)=>g.box(x,.041,z,w,.029,d,paint,.30);
    const arrow=(side,zOffset)=>{
      const y=.091, xx=x+side*.19, zz=z+zOffset;
      g.triangle([xx+side*.66,y,zz],[xx-side*.46,y,zz-.39],[xx-side*.46,y,zz+.39],white,.92);
    };
    if(kind==="M"){
      outline(g,x,.061,z,1.34,.77,.047,color);
      const moving=movingBarrierX(row,lane,phase);
      g.box(moving,.83,z,.94,.83,.56,color,.32);
      g.box(moving,1.65,z,.99,.10,.61,white,.54);
      g.box(moving,.84,z-.562,.74,.06,.014,white,.87);
    } else if(kind==="T"){
      const on=laserOn(row,phase);
      plate("#f69ab4",1.28,.26);
      for(const sign of [-1,1]) g.box(x+sign*1.27,.54,z,.112,.54,.22,color,.40);
      if(on) g.box(x,.71,z,1.28,.054,.066,color,1);
      else g.box(x,.17,z,1.26,.020,.029,white,.24);
    } else if(kind==="O"){
      for(const sign of [-1,1]) g.box(x+sign*1.18,1.02,z,.13,1.02,.88,color,.22);
      g.box(x,2.12,z,1.33,.22,.94,color,.30);
      g.box(x,2.31,z,1.33,.052,.91,white,.61);
      outline(g,x,.065,z,1.27,.91,.041,color);
    } else if(kind==="P"){
      plate("#d9c5ff",1.17,1.09);
      for(let i=0;i<3;i++){
        const size=.36+i*.29+(Math.sin(time*4+i)*.038);
        pulseRing(g,x,.079+i*.008,z,size,size*.93,.13,i===1?white:color);
      }
      g.diamond(x,.49+Math.sin(time*3)*.11,z,.17,time*2.8,white,.86);
    } else if(kind==="K" || kind==="V" || kind==="B"){
      plate(color,1.04,1.00);
      pulseRing(g,x,.10,z,.65,.66,.2,white);
      const y=.53+Math.sin(time*4+row)*.085;
      if(kind==="K"){
        g.diamond(x,y,z,.25,time*2,color,.84);
        outline(g,x,.12,z,.78,.78,.036,white);
      } else if(kind==="V"){
        for(const sign of [-1,1]) g.box(x+sign*.26,y,z,.10,.23,.11,sign<0?"#e4546a":"#6dbcf5",.63);
        g.box(x,y-.19,z,.35,.07,.11,white,.72);
      } else g.diamond(x,y,z,.27,time*3,"#fff383",.90);
    } else if(kind==="L" || kind==="R" || kind==="F"){
      plate(color);
      for(let i=-1;i<=1;i++) arrow(kind==="L"?-1:kind==="R"?1:(i===0?1:-1),i*.62);
    } else if(kind==="D"){
      plate(color);
      for(const dx of [-.82,0,.82]) {
        const height= .095+Math.sin(time*8+dx*2)*.027;
        g.box(x+dx,height,z,.34,.025,1.03,"#ffc0bc",.57);
      }
    } else if(kind==="I"){
      plate("#85ddf0");
      for(const dx of [-.81,0,.81]) g.diamond(x+dx,.28,z+dx*.67,.13,time*.6,white,.78);
    } else if(kind==="S"){
      plate("#baa2dd");
      for(const dx of [-.74,0,.74]) for(const dz of [-.67,.67]) {
        g.orb(x+dx,.073,z+dz,.32,.09,.24,color,.30);
      }
    }
  }

  function tile(g, stage, kind, x, z, lane, row, time, editor, collected, phase, broken) {
    const half = laneWidth / 2, depth = tileLength / 2;
    const [plate, inset, chassis, alternate] = stage.deck;
    if (kind === "-" || broken) {
      if (editor) outline(g,x,-.02,z,half-.06,depth-.07,.014,"#a87aba");
      return;
    }

    g.box(x,-.35,z,half-.06,.24,depth-.08,chassis);
    g.box(x,-.105,z,half-.031,.105,depth-.043,plate);
    g.box(x,.008,z,half-.13,.008,depth-.15,(row+lane)%2 ? inset : alternate);
    g.box(x,.018,z+depth-.26,half-.27,.012,.036,"#fff5ed",.54);
    const edge = lane === 0 ? x-half+.07 : lane === lanes-1 ? x+half-.07 : null;
    if (edge !== null) {
      g.box(edge,.03,z,.025,.022,depth-.13,stage.color,.9);
      g.box(edge,-.27,z,.055,.024,depth-.16,stage.color,.63);
    }
    if ((row + lane) % 2 === 0) {
      for (const direction of [-1,1]) g.box(x+direction*(half-.16),.022,z-depth+.24,.045,.012,.09,"#ffffff",.3);
    }
    if (kind === "H" || kind === "x") {
      const top = obstacleHeight(kind);
      const high = kind === "H";
      const paint = high ? "#ec6399" : "#fda646";
      const icing = high ? "#ffbbda" : "#fff19e";
      const w = hazardHalfWidth, d = hazardHalfDepth;
      g.box(x,top*.5,z,w,top*.5,d,paint);
      g.box(x,top-.11,z,w+.035,.11,d+.035,icing,.31);
      g.box(x,top*.52,z,w+.017,top*.11,d+.017,icing,.49);
      for (let i=-1;i<=1;i++) {
        g.diamond(x+i*w*.53,top*.78,z-d-.023,.068,time*.85,"#fff7ed",.66);
        g.diamond(x+i*w*.53,top*.25,z-d-.023,.057,time*.85,icing,.38);
      }
    }
    if (kind === "+") {
      g.box(x,.028,z,half-.25,.032,1.45,"#37b998");
      outline(g,x,.067,z,half-.32,1.39,.052,"#fffacb");
      for (let i = -1; i <= 1; i++) {
        const z1 = z + i*.67, y = .079;
        const tip = [x,y,z1+.41], inner = [x,y,z1+.23];
        const glow = (Math.floor(time*7) + row + i) % 3 === 0 ? "#ffffff" : "#a8ffd0";
        g.triangle([x-.77,y,z1],inner,tip,glow,.93);
        g.triangle(tip,inner,[x+.77,y,z1],glow,.93);
      }
    }
    if (kind === "C" || kind === "=") {
      const gateColor = kind === "C" ? "#a576e8" : "#ffb849";
      outline(g,x,.041,z,half-.11,depth-.19,.032,gateColor);
      for (let i=-1;i<=1;i++) g.box(x+i*.28,.043,z,.047,.018,1.12,gateColor,.82);
    }
    if (kind === "*" && !collected) {
      pulseRing(g,x,.04,z,.45,.51,.17,"#e5a857");
      g.diamond(x,.91+Math.sin(time*3.2+row)*.15,z,.34,time*1.7+lane,"#ffcf68",.43);
      const orbit = time*1.95+lane;
      g.diamond(x+Math.cos(orbit)*.51,1.06+Math.sin(orbit*1.8)*.17,z+Math.sin(orbit)*.50,.064,orbit,"#fff4b4",.8);
    }
    gimmickTile(g,kind,x,z,row,lane,time,phase);
  }

  function arch(g, z, end) {
    const x = laneWidth * 2.66, height = end ? 4.25 : 3.65;
    const glow = end ? "#ffb849" : "#a576e8";
    for (const side of [-1,1]) {
      g.box(side*x,height*.46,z,.18,height*.54,.25,"#fff4d4");
      g.box(side*(x-.14),height*.5,z-.229,.026,height*.46,.043,glow,.85);
      g.box(side*(x+.28),.28,z,.54,.28,.6,"#faabc8");
    }
    g.box(0,height,z,x+.17,.18,.25,"#fff4d4");
    g.box(0,height-.057,z-.252,x-.10,.04,.024,glow,.96);
    g.diamond(0,height+.43,z,.37,.78,glow,.92);
  }

  function landscape(g,stage,start,end,time) {
    for(let row=Math.floor(start/4)*4;row<=end+9;row+=4) {
      const z=(row+.9)*tileLength;
      for(const side of [-1,1]) {
        const seed=Math.abs((47*row+13*side)%31);
        const x=side*(11.2+seed*.15), y=-2.9+seed*.04;
        switch(stage.world) {
          case "garden":
            g.orb(x,y-1.2,z,3.5,.83,3.1,"#5b9966",.24);
            g.box(x,y+.28,z,.15,1.4,.15,"#93704c",.18);
            g.orb(x,y+1.72,z,.99,1.38,1.06,seed%2?"#78be65":"#babf72",.29);
            g.diamond(x+Math.cos(time+seed)*1.4,y+2.5+Math.sin(time*2)*.26,z,.15,time,stage.candy,.75);
            break;
          case "glacier":
            g.diamond(x,y+.1,z,2.6+seed*.016,.62,"#acd6f5",.35);
            g.diamond(x-side*2.2,y-.7,z+.72,1.48,.21,"#dfedff",.53);
            break;
          case "lava":
            g.orb(x,y-1.4,z,3.4,1.62,2.72,"#875064",.22);
            g.orb(x,y-.25,z,2.14,.25,1.72,"#ffad61",.71);
            for(let i=0;i<3;i++) {
              g.diamond(x+(i-1)*.83,y+((time*1.3+i*.83+seed)%3.8),z+i*.42,.16,time+i,"#ffbb70",.9);
            }
            break;
          case "deep":
            for(let i=0;i<3;i++) {
              const xx=x+(i-1)*.88;
              g.diamond(xx,y-.17+i*.27,z+i*.63,.67+i*.08,time*.08+i,
                i===1?"#aa85c9":"#db8eaf",.30);
              const bob=(time*.64+i*.86+seed)%3.4;
              g.orb(xx,y+bob,z+i*.66,.14,.14,.14,"#d3f6fa",.72);
            }
            break;
        }
      }
    }
  }

  function environment(g, stage, start, end, time) {
    if(stage.world) { landscape(g,stage,start,end,time); return; }
    for (let row = start-9; row <= end+9; row++) {
      if (row%4 !== 0) continue;
      for (const side of [-1,1]) {
        const n = Math.abs((row*47+side*13)%39);
        const x = side*(11.5+n*.6), z = row*tileLength+side*n*.28;
        const bob = Math.sin(time*.8+n)*.55;
        const width = 1.45+n%6*.36;
        const y = (n%8)*.74-4.7+bob;
        const pastel = (n%3 ? "#fffaf7" : stage.sky[1]);
        g.orb(x,y,z,width*1.45,.84,width*.80,pastel,.48);
        g.orb(x-width*.7,y+.25,z,width*.78,.94,width*.67,pastel,.52);
        g.orb(x+width*.10,y+.56,z,width*.86,1.15,width*.72,pastel,.56);
        g.orb(x+width*.90,y+.23,z,width*.67,.75,width*.57,pastel,.53);
        if (row%12 === 0) {
          const float = Math.sin(time*1.2+n)*.65;
          g.orb(x+side*1.50,y+4.3+float,z,.74,.88,.74,stage.candy,.26);
          g.orb(x+side*1.47,y+3.53+float,z,.13,.15,.13,stage.candy,.26);
          g.diamond(x-side*2.7,y+2.1+float,z+2,.30,time*.7+n,"#fff09a",.77);
        }
      }
    }
  }

  const staticGeometry=new WeakMap();
  function draw(g, view, stage, rows, time, options) {
    const { start, end, editor, ball, collected, selection, hover, effects, previewBall, phase=time*3, state:run } = options;
    g.begin(view, stage);
    if (!editor || stage.world) environment(g,stage,start,end,time);
    let cachedStage=staticGeometry.get(g);
    if(cachedStage?.stage!==stage) { cachedStage={stage,rows:new Map()}; staticGeometry.set(g,cachedStage); }
    const cache=cachedStage.rows;
    for (let row = start; row <= end; row++) {
      const segment = rows[row];
      if (!segment) continue;
      const z = (row+.5)*tileLength;
      if(!/[^.xH=C-]/.test(segment)) {
        const id=`${row}:${segment}:${editor}`;
        const cached=cache.get(id);
        if(cached) g.replay(cached);
        else {
          if(cache.size>=64) cache.delete(cache.keys().next().value);
          const vertices=g.capture(()=>{
            for(let lane=0;lane<lanes;lane++) tile(g,stage,segment[lane],laneX(lane),z,lane,row,0,editor,false,phase,false);
          });
          cache.set(id,vertices);
        }
      } else for (let lane = 0; lane < lanes; lane++) {
        const key=row*lanes+lane;
        const broken=run?.crumbles?.has(key) && run.elapsed>=run.crumbles.get(key);
        tile(g,stage,segment[lane],laneX(lane),z,lane,row,time,editor,collected?.has(key),phase,broken);
      }
      if (segment === "=====" && rows[row-1] !== segment) arch(g,z,true);
      if (segment === "CCCCC" && rows[row-1] !== segment) arch(g,z,false);
    }

    if (selection) {
      for (const [cell, color] of [[selection,"#f64a94"],[hover,"#fff29b"]]) {
        if (!cell) continue;
        const x = laneX(cell.lane), z = (cell.row+.5)*tileLength;
        outline(g,x,.112,z,laneWidth*.48,tileLength*.48,.051,color);
        for (const side of [-1,1]) {
          for (const end of [-1,1]) g.box(x+side*(laneWidth*.46),.12,z+end*1.61,.063,.085,.07,color,.94);
        }
      }
    }
    if (previewBall) g.ball(0,ballRadius,1.2,ballRadius,0,1,0,stage.color);
    if (ball) {
      const { x, y, z, roll, squash, lean, radius } = ball;
      for (const [i, point] of (ball.trail ?? []).entries()) {
        const size = (ball.falling ? .24 : .115) * (1-i/12);
        g.diamond(point.x,point.y+radius*.48,point.z,size,time*7+i*.4,i%2 ? "#fff5a9" : stage.candy,.86);
      }
      if (y > -.07 && rows[Math.floor(z/tileLength)]?.[Math.round(x/laneWidth+centerLane)] !== "-") {
        const extent = radius*1.23 + .09*Math.max(0,y);
        pulseRing(g,x,.048,z,extent,extent*.88,.66,stage.deck[2]);
      }
      g.ball(x,y+radius*squash,z,radius,roll,squash,lean,stage.color);
      if(run?.shield || run?.magnet>0) {
        const shade=run.shield?"#57d9bc":"#ffab78";
        pulseRing(g,x,y+radius*.8,z,radius*1.31,radius*.76,.14,shade);
        for(let i=0;i<4;i++) {
          const a=time*3+i*Math.PI/2;
          g.diamond(x+Math.cos(a)*radius*1.31,y+radius*(1+.32*Math.sin(a)),z+Math.sin(a)*radius,.089,a,shade,.8);
        }
      }
    }
    for (const effect of effects ?? []) {
      const fraction = effect.life/effect.duration;
      if (effect.ring) {
        const r = .38+(1-fraction)*2.8;
        pulseRing(g,effect.x,effect.y,effect.z,r,r,.20*fraction,effect.color);
      } else {
        g.diamond(effect.x,effect.y,effect.z,effect.size*fraction,time*9+effect.phase,effect.color,.91);
      }
    }
    g.draw(time,Boolean(editor));
  }

  function lobby(g, view, stage, time, screen, compact) {
    g.begin(view, stage);
    const air = ["#ff91bb","#fff18a","#92ebd4","#a6a2f7","#70dbf1"];
    if(stage.world) landscape(g,stage,-3,13,time);
    for (let i=0;!stage.world && i<10;i++) {
      const side=i%2 ? 1 : -1;
      const x=side*(5+i*.82)+Math.sin(time*.52+i)*.55;
      const z=1+(i%6)*5.8;
      const y=-2.9+(i*13%8)*.62+Math.sin(time*.73+i)*.38;
      const scale=1+(i%4)*.19;
      for (const [dx,dy,sx,sy] of [[-.74,0,1.03,.39],[.24,.19,1.21,.53],[1.13,.04,.83,.34]]) {
        g.orb(x+dx*scale,y+dy*scale,z,sx*scale,sy*scale,.74*scale,"#fff9fa",.53);
      }
      const drift=Math.sin(time*.9+i)*.61;
      if (i%2===0 || i%3===0) {
        g.orb(x-.5,y+3.6+drift,z,.46,.54,.46,air[i%air.length],.24);
        g.orb(x-.5,y+3.08+drift,z,.10,.10,.10,air[i%air.length],.36);
      } else {
        g.diamond(x,y+3.1+drift,z,.32,time*1.2+i,air[i%air.length],.68);
      }
    }
    if (screen!=="courses") {
      const launch=screen==="title";
      const x=launch ? (compact ? 3.1 : 6.05) : screen==="modes" && !compact ? -4.15 : 0;
      const z=launch ? 6.1 : 3.45;
      const radius=launch ? 1.32 : 1.94;
      const bob=.21*Math.sin(time*1.77);
      const baseY=launch ? -.93 : -.81;
      g.orb(x,baseY-.24,z,radius*2.17,.65,radius*1.64,stage.deck[0],.24);
      g.orb(x,baseY+.02,z,radius*1.99,.49,radius*1.52,stage.deck[3],.31);
      pulseRing(g,x,baseY+.48,z,radius*1.41,radius*1.10,.038,"#fff7be");
      g.orb(x,baseY+.49,z,radius*.83,.10,radius*.68,stage.deck[2],.36);
      g.ball(x,baseY+radius+.72+bob,z,radius,time*.84,1+.025*Math.sin(time*1.88),-.26,stage.color);
      for (let i=0;i<6;i++) {
        const theta=i*Math.PI/3+time*.64;
        const ring=radius*1.94;
        g.diamond(x+Math.cos(theta)*ring,baseY+1.82+Math.sin(theta*1.6)*.53,z+Math.sin(theta)*ring*.74,
          .18+(i%3)*.043,theta,air[i%5],.77);
      }
    }
    g.draw(time,false);
  }

  return { draw, lobby };
})();
