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

  function tile(g, stage, kind, x, z, lane, row, time, editor, collected) {
    const half = laneWidth / 2, depth = tileLength / 2;
    const [plate, inset, chassis] = stage.deck;
    if (kind === "-") {
      if (editor) outline(g,x,-.02,z,half-.06,depth-.07,.014,"#556583");
      return;
    }

    g.box(x,-.35,z,half-.06,.24,depth-.08,chassis);
    g.box(x,-.105,z,half-.031,.105,depth-.043,plate);
    g.box(x,.008,z,half-.12,.008,depth-.15,inset);
    const edge = lane === 0 ? x-half+.07 : lane === lanes-1 ? x+half-.07 : null;
    if (edge !== null) {
      g.box(edge,.03,z,.025,.022,depth-.13,stage.color,.9);
      g.box(edge,-.27,z,.055,.024,depth-.16,stage.color,.63);
    }
    if ((row + lane) % 2 === 0) {
      for (const direction of [-1,1]) g.box(x+direction*(half-.16),.022,z-depth+.24,.045,.012,.09,"#7a92ae",.3);
    }
    if (kind === "H" || kind === "x") {
      const top = obstacleHeight(kind);
      const paint = kind === "H" ? "#b43872" : "#c4683b";
      const glow = kind === "H" ? "#ff639e" : "#ffd17c";
      g.box(x,top*.5,z,.55,top*.5,.55,paint);
      g.box(x,top-.07,z,.59,.07,.59,glow,.38);
      g.box(x,top*.51,z,.56,top*.25,.56,"#2a253c");
      for (const face of [-1,1]) {
        g.box(x,top*.64,z+face*.57,.42,.024,.017,glow,.83);
        g.box(x,top*.38,z+face*.57,.42,.024,.017,glow,.71);
        g.box(x+face*.57,top*.51,z,.016,top*.11,.43,glow,.66);
      }
    }
    if (kind === "+") {
      g.box(x,.027,z,.67,.031,1.45,"#24514b");
      outline(g,x,.067,z,.63,1.39,.034,"#66fbd6");
      for (let i = -1; i <= 1; i++) {
        const z1 = z + i*.67, y = .079;
        const tip = [x,y,z1+.41], inner = [x,y,z1+.23];
        const glow = (Math.floor(time*7) + row + i) % 3 === 0 ? "#caffee" : "#55daca";
        g.triangle([x-.48,y,z1],inner,tip,glow,.93);
        g.triangle(tip,inner,[x+.48,y,z1],glow,.93);
      }
    }
    if (kind === "C" || kind === "=") {
      const gateColor = kind === "C" ? "#a5a1ff" : "#ffdb83";
      outline(g,x,.041,z,half-.11,depth-.19,.032,gateColor);
      for (let i=-1;i<=1;i++) g.box(x+i*.28,.043,z,.047,.018,1.12,gateColor,.82);
    }
    if (kind === "*" && !collected) {
      pulseRing(g,x,.04,z,.45,.51,.17,"#e5a857");
      g.diamond(x,.91+Math.sin(time*3.2+row)*.15,z,.34,time*1.7+lane,"#ffcf68",.43);
      g.diamond(x,1.01+Math.sin(time*3.2+row)*.15,z,.12,time*1.7+lane,"#fff3bf",.77);
    }
  }

  function arch(g, z, end) {
    const x = laneWidth * 2.66, height = end ? 4.25 : 3.65;
    const glow = end ? "#ffdb83" : "#a5a1ff";
    for (const side of [-1,1]) {
      g.box(side*x,height*.46,z,.18,height*.54,.25,"#405775");
      g.box(side*(x-.14),height*.5,z-.229,.026,height*.46,.043,glow,.85);
      g.box(side*(x+.28),.28,z,.54,.28,.6,"#354260");
    }
    g.box(0,height,z,x+.17,.18,.25,"#405775");
    g.box(0,height-.057,z-.252,x-.10,.04,.024,glow,.96);
    g.diamond(0,height+.43,z,.37,.78,glow,.92);
  }

  function environment(g, stage, start, end) {
    for (let row = start - 6; row <= end+10; row++) {
      if (row % 3 !== 0) continue;
      for (const side of [-1,1]) {
        const n = Math.abs((row * 47 + side * 13) % 39);
        const x = side*(8+n*.46), z = row*tileLength + side*n*.2;
        const top = (n%10)*.54 - 4;
        const span = 2+n%6*.65;
        g.box(x,top-6,z,span*.33,6,span*.55,stage.deck[2]);
        g.box(x,top-.1,z,span*.36,.18,span*.57,stage.deck[0]);
        g.box(x,top+.1,z-span*.39,span*.25,.03,.024,stage.color,.58);
      }
    }
  }

  function draw(g, view, stage, rows, time, options) {
    const { start, end, editor, ball, collected, selection, hover, effects, previewBall } = options;
    g.begin(view, stage);
    if (!editor) environment(g,stage,start,end);
    for (let row = start; row <= end; row++) {
      const segment = rows[row];
      if (!segment) continue;
      const z = (row+.5)*tileLength;
      for (let lane = 0; lane < lanes; lane++) {
        tile(g,stage,segment[lane],laneX(lane),z,lane,row,time,editor,collected?.has(row*lanes+lane));
      }
      if (segment === "=====" && rows[row-1] !== segment) arch(g,z,true);
      if (segment === "CCCCC" && rows[row-1] !== segment) arch(g,z,false);
    }

    if (selection) {
      for (const [cell, color] of [[selection,"#d7fdff"],[hover,"#89d1fd"]]) {
        if (!cell) continue;
        const x = laneX(cell.lane), z = (cell.row+.5)*tileLength;
        outline(g,x,.112,z,laneWidth*.48,tileLength*.48,.051,color);
        for (const side of [-1,1]) {
          for (const end of [-1,1]) g.box(x+side*.73,.12,z+end*1.61,.063,.085,.07,color,.94);
        }
      }
    }
    if (previewBall) g.ball(0,ballRadius,1.2,ballRadius,0,1,0,stage.color);
    if (ball) {
      const { x, y, z, roll, squash, lean } = ball;
      if (y > -.07 && rows[Math.floor(z/tileLength)]?.[Math.round(x/laneWidth+centerLane)] !== "-") {
        const extent = .5 + .13 * Math.max(0,y);
        pulseRing(g,x,.048,z,extent,extent*.88,.66,"#1c293c");
      }
      g.ball(x,y+ballRadius*squash,z,ballRadius,roll,squash,lean,stage.color);
    }
    for (const effect of effects ?? []) {
      g.diamond(effect.x,effect.y,effect.z,.037 + .085*effect.life/.58,time*6+effect.x,effect.color,.87);
    }
    g.draw(time,Boolean(editor));
  }

  return { draw };
})();
