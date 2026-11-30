"use strict";

const canvasUI = (() => {
  const surface = document.createElement("canvas");
  const ctx = surface.getContext("2d");
  const ink = "#32245e";
  const pink = "#ef417d";
  const cyan = "#089fbd";
  const violet = "#744ed6";
  const cream = "#fffcf2";
  const yellow = "#ffe479";
  const art = "#fff";
  const stageSwatches = ["#51d7ed","#ffa18b","#c2a4ff","#8de6b4"];
  const jp = '"M PLUS Rounded 1c", "Yu Gothic UI", Meiryo, sans-serif';
  const displayJP = '"Mochiy Pop One", "M PLUS Rounded 1c", "Yu Gothic UI", sans-serif';
  const english = '"Fredoka", "Arial Rounded MT Bold", "Segoe UI", sans-serif';
  const dataFont = '"Rubik", "Segoe UI", sans-serif';
  const coverCache=new Map();
  const ratings=[["#219858","#7fdd9b"],["#087da3","#77dce8"],["#b748aa","#f2a4de"]];
  const tileColors = ["#9be6f3","#dfcdf5","#ffca77","#ff94bf","#8cebd2","#ffdf76","#bba1fd"];
  let width, height, density, lastPaint = 0, revision = 0, lastMode, lastHost;
  let hits = [], hover = null, pressed = null, picker = null;
  let editorPanel = "tiles", dialog = "";
  let page = new URLSearchParams(location.search).has("course") ? "courses" : "title";
  let pendingFeature = "";
  let time = 0, modeEntered = 0;
  let warmFonts = false;
  let dirty = true;

  function shape(x,y,w,h,r,fill,stroke = null,thickness = 2) {
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = thickness; ctx.stroke(); }
  }
  function oval(x,y,rx,ry,fill) {
    ctx.beginPath(); ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fillStyle = fill; ctx.fill();
  }
  function text(value,x,y,size,fill=ink,font=jp,weight=800,align="left",limit=0) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = align;
    ctx.fillStyle = fill;
    let shown = String(value ?? "");
    if (limit && ctx.measureText(shown).width > limit) {
      const chars = [...shown];
      while (chars.length && ctx.measureText(chars.join("")+"…").width > limit) chars.pop();
      shown = chars.join("")+"…";
    }
    ctx.fillText(shown,x,y);
  }
  function star(x,y,r,fill,rotation=0,points=4) {
    ctx.beginPath();
    for (let i=0;i<points*2;i++) {
      const a = i*Math.PI/points - Math.PI/2 + rotation;
      const s = i%2 ? r*.40 : r;
      if (i) ctx.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s);
      else ctx.moveTo(x+Math.cos(a)*s,y+Math.sin(a)*s);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function icon(kind,x,y,fill=ink,size=16) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size/16,size/16);
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    if (kind === "play") {
      ctx.moveTo(-4,-6); ctx.lineTo(6,0); ctx.lineTo(-4,6); ctx.closePath(); ctx.fill();
    } else if (kind === "pause") {
      ctx.roundRect(-4.5,-6,3,12,1); ctx.roundRect(1.5,-6,3,12,1); ctx.fill();
    } else if (kind === "sound" || kind === "mute") {
      ctx.moveTo(-7,-3); ctx.lineTo(-4,-3); ctx.lineTo(0,-6); ctx.lineTo(0,6); ctx.lineTo(-4,3); ctx.lineTo(-7,3); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      if (kind === "sound") { ctx.arc(0,0,7,-.7,.7); ctx.moveTo(3.5,-2); ctx.quadraticCurveTo(5,0,3.5,2); }
      else { ctx.moveTo(3,-3); ctx.lineTo(8,3); ctx.moveTo(8,-3); ctx.lineTo(3,3); }
      ctx.stroke();
    } else if (kind === "chevron") {
      ctx.moveTo(-4,-2); ctx.lineTo(0,2); ctx.lineTo(4,-2); ctx.stroke();
    } else if (kind === "gem") { star(0,0,8,fill); }
    ctx.restore();
  }
  function bite(x,y,w,h,fill=cream,border=ink,r=16,depth=4) {
    shape(x,y+depth,w,h,r,border);
    shape(x,y,w,h,r,fill,border,2);
    ctx.save();
    ctx.globalAlpha = .55;
    shape(x+9,y+5,Math.min(w*.25,27),3,2,art);
    ctx.restore();
  }
  function action(id,x,y,w,h,fn) {
    if (!fn) return;
    const matrix = ctx.getTransform();
    hits.push({ id,x:(x*matrix.a+matrix.e)/density,y:(y*matrix.d+matrix.f)/density,
      w:w*matrix.a/density,h:h*matrix.d/density,fn });
  }
  function button(id,label,x,y,w,h,fn,options={}) {
    const { tone=cream, edge=ink, color=ink, glyph, font=jp, size=14, selected=false, enabled=true } = options;
    if(state.mode==="editor") {
      capsuleButton(id,label,x,y,w,h,fn,{top:tone===cream?"#ffffff":tone,bottom:selected?"#80cae6":"#d8f2fd",
        color:"#176488",glyph,font,size,enabled});
      return;
    }
    const hot = enabled && (hover === id || document.activeElement?.id === id);
    const down = enabled && pressed?.id === id;
    const shift = down ? 2 : hot ? -1.5 : 0;
    ctx.save();
    ctx.globalAlpha = enabled ? 1 : .51;
    bite(x,y+shift,w,h,hot && tone===cream ? "#fff3bc" : tone,edge,Math.min(16,h*.37),selected ? 5 : 3);
    if (glyph) icon(glyph,x+(label ? 19 : w/2),y+h/2+shift,color,18);
    if (label) text(label,x+w/2+(glyph ? 8 : 0),y+h/2+shift,size,color,font,800,"center",w-(glyph ? 34 : 13));
    ctx.restore();
    if (enabled) action(id,x,y,w,h,fn);
  }
  const click = (id) => () => byId(id).click();
  const selectValue = (node,value) => {
    node.value = value;
    node.dispatchEvent(new Event("change",{bubbles:true}));
  };
  function choice(node,x,y,w,h) {
    const caption = node.selectedOptions[0]?.textContent ?? "";
    const id = node.id;
    button(id,caption,x,y,w,h,() => openPicker(node),{ size: 12,enabled:!node.disabled });
    icon("chevron",x+w-13,y+h/2,ink,12);
  }
  function field(node,x,y,w,h) {
    const focus = document.activeElement === node;
    const caption = node.value || node.placeholder;
    shape(x,y,w,h,10,node.disabled ? "#f0e6ef" : cream,focus ? pink : "#a998c1",focus ? 3 : 2);
    text(caption,x+9,y+h/2,12,node.value ? ink : "#79668e",jp,800,"left",w-18);
    if (focus) {
      oval(x+w-7,y+7,3,3,pink);
    }
    if (!node.disabled) action(node.id,x,y,w,h,() => node.focus({preventScroll:true}));
  }
  function openPicker(node) {
    const selected = Math.max(0,node.selectedIndex);
    picker = { node, selected, top: Math.max(0,selected-3) };
  }
  function sound(x,y,size) {
    button("sound-button","",x,y,size,size,click("sound-button"),{
      glyph: soundEnabled ? "sound" : "mute",tone:"#fff6c8",
    });
  }

  function capsule(x,y,w,h,top,bottom,border="#fbffff",depth=4) {
    const fill=ctx.createLinearGradient(0,y,0,y+h);
    fill.addColorStop(0,top);
    fill.addColorStop(1,bottom);
    shape(x,y+depth,w,h,h/2,"#1574a42c");
    shape(x,y,w,h,h/2,fill,border,Math.max(2,Math.min(4,h*.073)));
  }
  function capsuleButton(id,label,x,y,w,h,fn,options={}) {
    const { top="#ffffff",bottom="#e8f8fd",color="#176488",size=15,font=jp,glyph=null,enabled=true }=options;
    const hot=enabled && (hover===id || document.activeElement?.id===id);
    const shift=pressed?.id===id ? 2 : hot ? -2 : 0;
    ctx.save();
    ctx.globalAlpha=enabled ? 1 : .57;
    capsule(x,y+shift,w,h,top,hot && bottom==="#e8f8fd"?"#d3f5fc":bottom);
    if (glyph) navIcon(glyph,x+(label ? 22 : w/2),y+h/2+shift,color,Math.min(19,h*.54));
    if (label) text(label,x+w/2+(glyph?8:0),y+h/2+shift,size,color,font,800,"center",w-(glyph?35:13));
    ctx.restore();
    if (enabled) action(id,x,y,w,h,fn);
  }
  function navIcon(type,x,y,color,size) {
    if (["sound","mute","play","pause","gem"].includes(type)) return icon(type,x,y,color,size);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size/20,size/20);
    ctx.strokeStyle=color; ctx.fillStyle=color; ctx.lineWidth=2.35;
    ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.beginPath();
    if (type==="menu") {
      for (const y of [-5,0,5]) { ctx.moveTo(-8,y); ctx.lineTo(8,y); }
    } else if (type==="back") {
      ctx.moveTo(-8,0); ctx.lineTo(8,0); ctx.moveTo(-8,0); ctx.lineTo(-2,-6); ctx.moveTo(-8,0); ctx.lineTo(-2,6);
    } else if (type==="home") {
      ctx.moveTo(-9,-1); ctx.lineTo(0,-8); ctx.lineTo(9,-1); ctx.moveTo(-6,-.5); ctx.lineTo(-6,8);
      ctx.lineTo(-1.8,8); ctx.lineTo(-1.8,3); ctx.lineTo(1.8,3); ctx.lineTo(1.8,8); ctx.lineTo(6,8); ctx.lineTo(6,-.5);
    } else if (type==="plus") {
      ctx.moveTo(-6,0); ctx.lineTo(6,0); ctx.moveTo(0,-6); ctx.lineTo(0,6);
    } else if (type==="pen") {
      ctx.moveTo(-7,7); ctx.lineTo(-5,1); ctx.lineTo(4,-8); ctx.lineTo(8,-4); ctx.lineTo(-1,5); ctx.closePath();
      ctx.moveTo(2,-6); ctx.lineTo(6,-2);
    } else if (type==="note") {
      ctx.moveTo(-5,5); ctx.lineTo(-5,-5); ctx.lineTo(7,-9); ctx.lineTo(7,1); ctx.moveTo(-5,-2); ctx.lineTo(7,-6);
      ctx.stroke();
      oval(-7.3,6,3.4,2.7,color); oval(4.7,2,3.4,2.7,color);
      ctx.restore(); return;
    }
    ctx.stroke(); ctx.restore();
  }
  function hexButton(id,label,x,y,w,h,fn,pinkMode=false,sub="") {
    const hot=hover===id;
    const shift=pressed?.id===id?3:hot?-2:0;
    const inset=Math.min(h*.33,w*.15), r=Math.min(h*.13,14);
    const hex=(y)=>{
      const pts=[[x+inset,y],[x+w-inset,y],[x+w,y+h/2],[x+w-inset,y+h],[x+inset,y+h],[x,y+h/2]];
      ctx.beginPath();
      pts.forEach(([px,py],i)=>{
        const prev=pts[(i+5)%6], next=pts[(i+1)%6];
        const a=Math.hypot(prev[0]-px,prev[1]-py), b=Math.hypot(next[0]-px,next[1]-py);
        const sx=px+(prev[0]-px)*r/a, sy=py+(prev[1]-py)*r/a;
        if(i===0) ctx.moveTo(sx,sy); else ctx.lineTo(sx,sy);
        ctx.quadraticCurveTo(px,py,px+(next[0]-px)*r/b,py+(next[1]-py)*r/b);
      });
      ctx.closePath();
    };
    hex(y+shift+5);
    ctx.fillStyle="#24719a46"; ctx.fill();
    hex(y+shift);
    const fill=ctx.createLinearGradient(0,y,0,y+h);
    fill.addColorStop(0,pinkMode?"#f482de":"#42c6f4");
    fill.addColorStop(1,pinkMode?"#bc5bac":"#188ec8");
    ctx.fillStyle=fill; ctx.fill();
    ctx.lineWidth=4; ctx.strokeStyle="#e2faff"; ctx.stroke();
    const dataSize=Math.min(w*.104,h*.31,26);
    if (!sub) navIcon("play",x+inset+13,y+h/2+shift,"#fff",Math.min(24,h*.32));
    text(label,x+w/2+(sub?0:11),y+h*(sub?.39:.52)+shift,dataSize,"#ffffff",jp,900,"center",w-inset*1.13-16);
    if(sub) text(sub,x+w/2,y+h*.69+shift,Math.min(15,h*.21),"#fff0fa",english,700,"center");
    action(id,x,y,w,h,fn);
  }

  function navigate(next) {
    if(next==="courses") { lastSong=-1; listOffset=0; }
    page=next;
    picker=null; dialog=""; hover=null; pressed=null;
    dirty=true;
  }
  function coming(feature) { pendingFeature=feature; dialog="soon"; }
  function titlePage() {
    const compact=width<700;
    const unit=Math.min(width*.225,height*.31,260);
    const centerY=height*.505;
    const t=reducedMotion.matches ? 0 : time;
    const titleGradient=ctx.createLinearGradient(0,centerY-unit*.38,0,centerY+unit*.41);
    titleGradient.addColorStop(0,"#54c6fc"); titleGradient.addColorStop(.51,"#0bacd2"); titleGradient.addColorStop(1,"#9ce9f0");
    const white=ctx.createRadialGradient(width/2,centerY,30,width/2,centerY,Math.min(width*.58,height*.48));
    white.addColorStop(0,"#edffffbf"); white.addColorStop(1,"#ffffff00");
    ctx.fillStyle=white; ctx.fillRect(0,0,width,height);
    const topGap=compact?14:26, menuW=compact?98:139;
    capsuleButton("splash-menu","MENU",width-topGap-menuW,topGap,menuW,compact?37:46,()=>{dialog="nav";},
      {glyph:"menu",font:english,color:"#b93fa3",size:compact?17:24});
    ctx.save();
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font=`700 ${unit}px ${english}`;
    ctx.lineWidth=unit*.075; ctx.lineJoin="round";
    const logoW=ctx.measureText("ORBIT").width;
    ctx.strokeStyle="#109cbb5b"; ctx.strokeText("ORBIT",width/2,centerY+unit*.043);
    ctx.strokeStyle="#fff"; ctx.strokeText("ORBIT",width/2,centerY);
    ctx.fillStyle=titleGradient; ctx.fillText("ORBIT",width/2,centerY);
    ctx.restore();
    const r=unit*.122;
    const sx=Math.min(width-r*.96,width/2+logoW*.53), sy=centerY-unit*.37+Math.sin(t*2.1)*r*.18;
    star(sx,sy,r*1.10,"#fff",.07);
    star(sx,sy,r*.91,"#f6c645",.07);
    navIcon("note",Math.max(r*.93,width/2-logoW*.56),centerY+unit*.50+Math.sin(t*1.85)*r*.15,"#f36f8d",unit*.20);
    const startW=Math.min(width-34,Math.max(187,unit*1.65));
    const startY=centerY+unit*.56+6;
    capsuleButton("launch-home","Click to Start!",width/2-startW/2,startY,startW,compact?47:63,()=>navigate("home"),
      { top:"#f5ffff",bottom:"#ceedfc",color:"#197bb6",font:english,size:compact?23:34 });
  }

  function bottomNav() {
    const compact=width<730;
    const x=compact?12:33, y=height-(compact?70:97), h=compact?54:71;
    const navW=compact?width-x*2:width-x*2-Math.min(219,width*.175);
    const columns=[["home","ホーム","home",()=>navigate("home")],
      ["training","育成","gem",()=>coming("キャラ育成")],
      ["gacha","ガチャ","plus",()=>coming("ガチャ")],
      ["editor-button","コース作り","pen",click("editor-button")]];
    capsule(x,y,navW,h,"#9edfebed","#caf3f8ed","#fbffff",5);
    const step=(navW-12)/4;
    for (const [i,[id,label,glyph,fn]] of columns.entries()) {
      const bx=x+6+i*step, by=y+5, bw=step-3, bh=h-10;
      const hot=hover===id || i===0;
      const future=i===1 || i===2;
      if(hot) capsule(bx,by,bw,bh,hover===id?"#e7fbff":"#f2fcff","#b6ecf9","#e9fbff",2);
      if(compact) {
        navIcon(glyph,bx+bw/2,by+(future?9:13),"#166e93",future?12:16);
        text(label,bx+bw/2,by+(future?23:32),11,"#155e81",jp,900,"center",bw-4);
        if (future) text("Coming Soon...",bx+bw/2,by+36,8,"#286888",english,700,"center",bw-4);
      } else {
        navIcon(glyph,bx+bw/2-40,by+bh*(future?.40:.52),"#177fa1",22);
        text(label,bx+bw/2+13,by+bh*(future?.40:.52),17,"#155e81",jp,900,"center",bw-41);
        if (future) text("Coming Soon...",bx+bw/2+13,by+bh*.70,10,"#286888",english,700,"center",bw-32);
      }
      action(id,bx,by,bw,bh,fn);
    }
    const playW=compact?Math.min(width*.52,201):Math.min(234,width*.20);
    const playH=compact?55:83;
    hexButton("home-play","プレイ！",width-x-playW,compact?y-playH-10:y-12,playW,playH,()=>navigate("modes"));
  }
  function homePage() {
    const mini=width<690, gap=mini?12:27, yy=mini?13:22;
    const scores=stages.slice(0,builtInCount).flatMap((_,index)=>orbitChart.difficulties.map(key=>recordFor(index,key)));
    const won=scores.filter(record=>record?.clear).length;
    const gems=scores.reduce((sum,record)=>sum+(Number(record?.gems)||0),0);
    const cardW=mini?Math.min(width*.54,198):263;
    const cardH=mini?65:86;
    capsule(gap,yy,cardW,cardH,"#d8f5fbdc","#a4e3f3f5","#f8ffff",4);
    text("ローカルプレイヤー",gap+14,yy+cardH*.29,mini?12:17,"#12698f",jp,900,"left",cardW-25);
    text(`${won} / ${scores.length} CLEAR`,gap+14,yy+cardH*.67,mini?9:12,"#176488",dataFont,700);
    const span=cardW-(mini?86:103);
    const barX=gap+cardW-span-12, barY=yy+cardH*.62;
    shape(barX,barY,span,mini?10:13,8,"#e9fbfb");
    if(won) shape(barX,barY,span*won/scores.length,mini?10:13,8,"#38bcbf");
    const gemW=mini?56:114, gemH=mini?35:46;
    const soonW=mini?43:131;
    const gx=width-gap-gemW-soonW-8;
    capsule(gx,yy,gemW,gemH,"#f6ffff","#d8f5fd");
    navIcon("gem",gx+gemW*.24,yy+gemH/2,"#1dadc8",mini?13:19);
    text(gems,gx+gemW*.63,yy+gemH/2,mini?15:24,"#1c7497",english,700,"center");
    capsuleButton("coins",mini?"":"Coming Soon...",width-gap-soonW,yy,soonW,gemH,()=>coming("コイン"),
      {font:english,glyph:mini?"plus":null,top:"#fff5ce",bottom:"#f8dfa0",color:"#82580f",size:14});
    if(mini) oval(width-gap-soonW/2,yy+gemH/2,8,8,"#f5bb3d");
    bottomNav();
  }
  function backTop(destination) {
    const mini=width<710, gap=mini?12:27;
    capsuleButton("page-back","戻る",gap,mini?13:22,mini?79:97,mini?36:44,()=>navigate(destination),
      {glyph:"back",size:mini?12:14});
  }
  function modesPage() {
    backTop("home");
    const mini=width<710;
    const w=mini?Math.min(width-36,318):Math.min(width*.37,428), h=mini?64:Math.min(106,height*.155);
    const x=mini?(width-w)/2:width-w-Math.min(108,width*.073);
    const y=mini?height*.565:height*.34;
    text("プレイモード",x+w/2,y-(mini?24:34),mini?18:26,"#175a84",displayJP,400,"center");
    hexButton("solo-mode","ひとりでプレイ",x,y,w,h,()=>navigate("courses"));
    hexButton("online-mode","オンラインプレイ",x,y+h+(mini?14:19),w,h,()=>coming("オンラインプレイ"),true,"Coming Soon...");
  }

  function coverImage(url) {
    if(!url) return null;
    if(!coverCache.has(url)){
      const image=new Image();
      if(/^https?:/.test(url)) image.crossOrigin="anonymous";
      image.onload=()=>{dirty=true;};
      image.src=url;
      coverCache.set(url,image);
    }
    const image=coverCache.get(url);
    return image.complete && image.naturalWidth ? image : null;
  }

  function jacket(x,y,r,stage,i) {
    const turn=reducedMotion.matches?0:time*.52;
    oval(x,y+6,r+5,r+5,"#1382b747");
    oval(x,y,r+4,r+4,"#fff");
    ctx.save();
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.clip();
    const image=coverImage(stage.jacket);
    if(image) {
      const bounds=Math.min(image.naturalWidth,image.naturalHeight);
      ctx.drawImage(image,(image.naturalWidth-bounds)/2,(image.naturalHeight-bounds)/2,bounds,bounds,x-r,y-r,r*2,r*2);
      ctx.restore();
      return;
    }
    const fg=ctx.createLinearGradient(x-r,y-r,x+r,y+r);
    fg.addColorStop(0,stage.deck[3]); fg.addColorStop(.47,stage.sky[0]); fg.addColorStop(1,stage.color);
    ctx.fillStyle=fg;ctx.fillRect(x-r,y-r,r*2,r*2);
    for (let j=0;j<11;j++) {
      const a=j*Math.PI*2/11+turn*.18, spread=.116;
      ctx.beginPath(); ctx.moveTo(x,y-r*.19);
      ctx.arc(x,y-r*.19,r*1.7,a,a+spread);
      ctx.closePath(); ctx.fillStyle="#ffffff38"; ctx.fill();
    }
    const hill=[[x-r*.11,y+r*.23],[x+r*.08,y+r*.23],[x+r*.87,y+r],[x-r*.65,y+r]];
    ctx.beginPath();
    hill.forEach(([a,b],j)=>j?ctx.lineTo(a,b):ctx.moveTo(a,b));
    ctx.closePath();ctx.fillStyle=stage.deck[0];ctx.fill();
    ctx.lineWidth=r*.027;ctx.strokeStyle="#ffffff9e";ctx.stroke();
    for(let row=1;row<4;row++) {
      const p=row*.228, yy=y+r*(.23+p);
      ctx.beginPath();ctx.moveTo(x-r*(.10+p*.71),yy);ctx.lineTo(x+r*(.09+p*1.03),yy);ctx.stroke();
    }
    for(const [dx,dy,sz] of [[-.60,.21,.26],[-.76,.12,.13],[.73,.27,.32],[.56,.20,.18]]) {
      oval(x+r*dx,y+r*dy,r*sz,r*sz*.42,"#fff7f2");
    }
    ctx.save();
    ctx.translate(x,y-r*.14);
    ctx.rotate(turn+i*.7);
    const size=r*.36;
    const sphere=ctx.createRadialGradient(-size*.39,-size*.51,0,0,0,size);
    sphere.addColorStop(0,"#fffef2");sphere.addColorStop(.65,"#fff1ba");sphere.addColorStop(1,stage.deck[2]);
    oval(0,0,size,size,sphere);
    ctx.beginPath();ctx.arc(0,0,size,0,Math.PI*2);ctx.clip();
    oval(0,0,size*1.03,size*.29,stage.color);
    oval(0,0,size*.27,size*1.03,stage.candy);
    oval(-size*.43,-size*.43,size*.14,size*.08,"#fff");
    ctx.restore();
    for(let j=0;j<6;j++) {
      const angle=j*1.9+turn*.76;
      star(x+Math.cos(angle)*r*.72,y-r*.11+Math.sin(angle)*r*.54,r*(j%2?.05:.072),j%2?"#fff5a3":"#fff",angle);
    }
    ctx.restore();
  }
  let listOffset=0, songsArea=null, listDrag=null, lastSong=-1;
  function difficultyTabs(x,y,w,h,variant,choose,ratingsByKey) {
    const gap=5, column=(w-gap*2)/3;
    for (const [i,key] of orbitChart.difficulties.entries()) {
      const [tone,light]=ratings[i];
      const selected=variant===key;
      const level=ratingsByKey?.[key]?.rating.level;
      const title=orbitChart.labels[key]+(level==null?"":" "+level);
      capsuleButton("difficulty-"+key,title,x+i*(column+gap),y,column,h,()=>choose(key),{
        top:selected?light:"#f8feff",bottom:selected?tone:"#e6f6fd",color:selected?"#fff":tone,
        font:english,size:Math.min(18,column*.162),
      });
    }
  }
  function coursesPage() {
    const mini=width<730;
    const gap=mini?14:31;
    const short=height<590;
    backTop("modes");
    const listW=mini?width-gap*2:Math.min(width*.43,595);
    const song=stages[state.selected], stage=activeStage(), i=state.selected;
    const center=mini?width/2:width*.735;
    const r=mini?Math.min(width*.155,height*.084,69):Math.min(width*.139,height*.178,155);
    const artY=mini?57+r:Math.max(67+r,height*.316);
    const nameY=artY+r+(mini?17:24);
    const tabsY=nameY+(mini?17:23);
    const tabsW=mini?Math.min(width-28,345):Math.min(width*.43,395);
    const tabH=mini?35:43;
    const bottomH=mini?42:47, footerY=height-gap-bottomH;
    const musicY=footerY-42;
    const listY=mini?tabsY+tabH+13:Math.max(92,height*.174);
    const listH=Math.max(31,(mini?musicY-11:height-46)-listY);
    const rowH=mini?55:short?63:83, rowGap=mini?5:9;
    const step=rowH+rowGap;
    const maxScroll=Math.max(0,stages.length*step-rowGap-listH);
    if(i!==lastSong) {
      listOffset=clamp(listOffset,i*step+rowH-listH,i*step);
      lastSong=i;
    }
    listOffset=clamp(listOffset,0,maxScroll);
    songsArea={x:gap,y:listY,w:listW,h:listH,maxScroll};
    jacket(center,artY,r,song,i);
    if(!mini) text("選曲",gap,listY-18,short?17:23,"#165f86",displayJP,400);
    text(song.songTitle,center,nameY,mini?17:Math.min(28,width*.025),"#14597e",displayJP,400,"center",mini?width-29:width*.43);
    difficultyTabs(center-tabsW/2,tabsY,tabsW,tabH,state.difficulty,selectDifficulty,song.variants);
    const first=Math.floor(listOffset/step);
    const last=Math.min(stages.length,Math.ceil((listOffset+listH)/step));
    const rowW=listW-(maxScroll>0?12:0);
    ctx.save();
    ctx.beginPath(); ctx.rect(gap-1,listY-1,listW+2,listH+2); ctx.clip();
    for(let index=first;index<last;index++) {
      const item=stages[index];
      const yy=listY+index*step-listOffset;
      const active=i===index, hot=hover==="stage-"+index;
      const swatch=stageSwatches[index%stageSwatches.length];
      capsule(gap,yy,rowW,rowH,active||hot?swatch:"#e3f9ffed",active?"#a7e8fa":"#a3def4e8","#fff",active?5:3);
      const rr=Math.min(rowH*.30,25), cx=gap+rr+8, cy=yy+rowH/2;
      oval(cx,cy,rr,rr,active?"#fbffff":"#def7fb");
      text(String(index+1).padStart(2,"0"),cx,cy,mini?13:19,"#16789f",english,700,"center");
      text(item.songTitle,cx+rr+9,cy-8,mini?12:Math.min(18,width*.021),"#125477",jp,900,"left",rowW-rr*2-57);
      text(item.name,cx+rr+9,cy+12,10,"#196b91",jp,800,"left",rowW-rr*2-57);
      const top=Math.max(yy,listY), bottom=Math.min(yy+rowH,listY+listH);
      if(bottom>top) action("stage-"+index,gap,top,rowW,bottom-top,()=>selectStage(index));
    }
    ctx.restore();
    if(maxScroll>0) {
      const thumbH=Math.max(22,listH*listH/(listH+maxScroll));
      const thumbY=listY+(listH-thumbH)*listOffset/maxScroll;
      shape(gap+listW-7,listY,7,listH,4,"#e9fafdd7");
      shape(gap+listW-7,thumbY,7,thumbH,4,"#509cb9");
      songsArea.thumbH=thumbH;
    }
    const playW=mini?Math.min(width-28,277):Math.min(width*.33,323);
    const playX=center-playW/2, half=(playW-8)/2;
    const enabled=!ui.start.disabled && !state.autoPending;
    capsuleButton("start-button","プレイ！",playX,footerY,half,bottomH,click("start-button"),
      {top:"#68d2fa",bottom:"#1b91c9",color:"#fff",glyph:"play",size:mini?14:17,enabled});
    capsuleButton("auto-start-button",state.autoPending?"経路を計算中":"オートプレイ",playX+half+8,footerY,half,bottomH,
      click("auto-start-button"),{top:"#f1ecff",bottom:"#d9d5ff",color:"#554493",size:mini?12:14,enabled});
    const subX=center-(mini?91:118);
    text(`${stage.bpm} BPM`,subX,musicY+16,12,"#126387",dataFont,700);
    capsuleButton("catalog-settings","曲一覧の設定",subX+(mini?78:115),musicY,mini?104:120,32,()=>{dialog="music";},{size:11});
  }

  function menu() {
    if (page==="title") titlePage();
    else if (page==="home") homePage();
    else if (page==="modes") modesPage();
    else coursesPage();
  }

  function play() {
    const mini = width < 640;
    const gap = mini ? 12 : 26;
    const y = mini ? 13 : 19;
    const control = mini ? 37 : 44;
    const barW = mini ? Math.min(width-2*gap,322) : Math.min(width*.35,465);
    const barY = mini ? 63 : y+2;
    const padding = mini ? 9 : 11;
    if(state.auto) {
      const label=state.auto.assisted?"AUTO ASSIST":"AUTO";
      const autoY=mini?103:barY+50;
      capsule(width/2-61,autoY,122,26,"#fcf5ff","#ddd8ff");
      text(label,width/2,autoY+13,12,"#554493",dataFont,700,"center");
    }
    if (state.mode === "playing") {
      capsuleButton("pause-button","",width-gap-control*2-8,y,control,control,click("pause-button"),{glyph:"pause"});
      capsuleButton("sound-button","",width-gap-control,y,control,control,click("sound-button"),
        {glyph:soundEnabled?"sound":"mute"});
    }
    if (!mini) {
      capsule(gap,y,Math.min((width-barW)/2-gap-12,219),control,"#faffff","#e5f6fde8");
      text(byId("hud-name").textContent,gap+17,y+control/2,15,"#14597e",jp,900,"left",Math.min((width-barW)/2-gap-38,183));
    } else {
      text(byId("hud-name").textContent,gap+1,y+control/2,13,ink,displayJP,400,"left",width-gap*2-control*2-16);
    }
    const barX = (width-barW)/2;
    capsule(barX,barY,barW,mini?32:41,"#fbffff","#eaf8fded");
    const p = Number(ui.progress.value)/100;
    const meterW = barW-(mini ? 104 : 126);
    shape(barX+padding,barY+(mini ? 9 : 12),meterW,mini ? 14 : 17,8,"#d5eafa");
    if (p>0) {
      const fill = ctx.createLinearGradient(barX,0,barX+meterW,0);
      fill.addColorStop(0,"#43d1d8"); fill.addColorStop(1,"#53b5ef");
      shape(barX+padding,barY+(mini ? 9 : 12),Math.max(6,p*meterW),mini ? 14 : 17,7,fill);
    }
    text(ui.percent.textContent,barX+meterW+padding+8,barY+(mini ? 16 : 21),mini?10:12,violet,dataFont,700);
    icon("gem",barX+barW-(mini ? 48 : 58),barY+(mini ? 16 : 21),"#ed9b25",15);
    text(ui.gems.textContent,barX+barW-8,barY+(mini ? 16 : 21),mini?9:11,ink,dataFont,700,"right");
    if (!ui.toast.hidden && state.mode === "playing") {
      const w = Math.min(width-24,214);
      capsule((width-w)/2,mini?109:79,w,35,"#f8faff","#e4f1ff");
      text(ui.toast.textContent,width/2,mini?126:97,12,"#176488",jp,900,"center",w-18);
    }
    if (state.mode === "playing" && !state.auto && matchMedia("(pointer: coarse)").matches) {
      button("touch-jump","ジャンプ",width-gap-86,height-63,86,43,() => jump(),{tone:yellow,size:12});
    }
    if (state.mode === "impact" && state.end && !reducedMotion.matches) {
      ctx.globalAlpha = Math.max(0, .33-state.end.time*1.2);
      ctx.fillStyle="#ff8ba8"; ctx.fillRect(0,0,width,height);
      ctx.globalAlpha=1;
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        const d=60+state.end.time*255;
        star(width/2+Math.cos(a)*d,height*.61+Math.sin(a)*d,Math.max(2,12-state.end.time*19),i%2 ? "#fff68e" : "#ff649f",a);
      }
    }
    if (state.mode === "falling" && state.end && !reducedMotion.matches) {
      const age=state.end.time;
      const gradient = ctx.createLinearGradient(0,0,0,height);
      gradient.addColorStop(.4,"#efdfff00"); gradient.addColorStop(1,`rgba(203,151,235,${age*.38})`);
      ctx.fillStyle=gradient; ctx.fillRect(0,0,width,height);
    }
    if(state.mode==="countdown" || state.goTime>0 && state.mode==="playing") {
      const remaining=Math.max(0,state.countdownEnd-performance.now());
      const token=state.mode==="countdown" ? String(Math.max(1,Math.ceil(remaining/1000))) : "GO!";
      const scale=state.mode==="countdown" ? .88+.12*Math.min(1,(1000-remaining%1000)/190) : 1.12;
      const size=Math.min(width*.37,height*.24,194)*scale;
      const y=height*.43;
      ctx.font=`700 ${size}px ${english}`;
      ctx.textBaseline="middle"; ctx.textAlign="center"; ctx.lineJoin="round";
      ctx.lineWidth=size*.10; ctx.strokeStyle="#fff"; ctx.strokeText(token,width/2,y);
      text(token,width/2,y,size,token==="GO!"?"#16a999":"#168ecd",english,700,"center");
    }
    if (!ui.overlay.hidden) result();
  }

  function shade() {
    hits = [];
    ctx.fillStyle="#4435797a";
    ctx.fillRect(0,0,width,height);
  }
  function result() {
    shade();
    const won = state.mode === "clear";
    const w = Math.min(width-26,472);
    const h = won ? 284 : 236;
    const x = (width-w)/2, y = (height-h)/2;
    if (won && !reducedMotion.matches) {
      for (let i=0;i<34;i++) {
        const xx=(i*173.13)%width;
        const yy=(i*51.41+time*(55+i%4*15))%height;
        ctx.save(); ctx.translate(xx,yy); ctx.rotate(time+i);
        shape(-4,-6,8,12,2,stageSwatches[i%4]); ctx.restore();
      }
    }
    ctx.save();
    const enter = reducedMotion.matches ? 1 : clamp((time-modeEntered)/.28,0,1);
    const scale = 1-.16*Math.exp(-5*enter)*Math.cos(enter*8)*(1-enter);
    ctx.translate(width/2,height/2);
    ctx.scale(scale,scale);
    ctx.translate(-width/2,-height/2);
    bite(x,y,w,h,"#fff8ed",violet,27,7);
    const ribbonW = Math.min(w-50,206);
    bite(width/2-ribbonW/2,y-18,ribbonW,42,won ? yellow : "#e9d4ff",violet,16,4);
    text(byId("dialog-tag").textContent,width/2,y+3,22,violet,english,700,"center",ribbonW-15);
    text(byId("dialog-title").textContent,width/2,y+67,Math.min(w*.070,29),ink,displayJP,400,"center",w-27);
    if(won && state.result){
      const stats=state.result;
      const formatted=formatClock(stats.elapsed);
      const cards=[["クリアタイム",formatted],["スコア",stats.score.toLocaleString("ja-JP")],["獲得クリスタル",`${stats.crystals} / ${stats.total}`]];
      const bw=(w-53)/3;
      for(const [i,[label,value]] of cards.entries()){
        const bx=x+20+i*(bw+6);
        shape(bx,y+98,bw,70,14,"#eef8ff","#c9e1f1");
        text(label,bx+bw/2,y+115,Math.min(12,bw*.15),violet,jp,900,"center",bw-8);
        text(value,bx+bw/2,y+143,Math.min(25,bw*.28),ink,dataFont,700,"center",bw-8);
      }
    } else text(byId("dialog-text").textContent,width/2,y+111,13,violet,jp,800,"center",w-25);
    const buttonY=y+(won?183:135);
    button("continue-button",ui.continue.textContent,x+21,buttonY,w-42,45,click("continue-button"),
      {tone:yellow,glyph:"play",size:14});
    const secondaryW = ui.restart.hidden ? w-42 : (w-50)/2;
    if (!ui.restart.hidden) button("restart-button",ui.restart.textContent,x+21,buttonY+53,secondaryW,33,click("restart-button"),{size:11});
    button("menu-button",ui.return.textContent,x+w-21-secondaryW,buttonY+53,secondaryW,33,click("menu-button"),{size:11});
    ctx.restore();
  }

  function editor() {
    const mini = width < 775 || height < 550;
    const gap = mini ? 12 : 22;
    const control = mini ? 35 : 41;
    const selected = byId("row-count").textContent;
    const canvasTop = mini ? 14 : 19;
    const paneW = mini ? width-2*gap : 276;
    const compactPalette = mini && width < 345;
    const paneH = (mini ? (editorPanel==="tiles" ? (compactPalette ? 253 : 213) : 291) : (editorPanel==="tiles" ? 441 : 350))+34;
    const x = width-gap-paneW;
    const y = mini ? height-gap-paneH : 87;
    const left = x+11;
    const inner = paneW-22;
    const title = mini ? "エディター" : "ステージエディター";
    const labelW = mini ? 119 : 209;
    capsule(gap,canvasTop,labelW,control,"#ffffff","#d6f1fc");
    star(gap+15,canvasTop+control/2,8,pink,.13);
    text(title,gap+29,canvasTop+control/2,mini ? 12 : 15,ink,displayJP,400);
    button("close-editor","ゲームに戻る",width-gap-control-116,canvasTop,108,control,
      click("close-editor"),{size:mini ? 10 : 12});
    sound(width-gap-control,canvasTop,control);
    const camY = canvasTop+control+11;
    const tools = [
      ["view-previous","↓",34], ["view-next","↑",34], ["zoom-out","−",34], ["zoom-in","＋",34],
      ["camera-mode","回転",51], ["recenter-view","リセット",63], ["editor-help","？",34],
    ];
    let tx = gap;
    for (const [id,label,w] of tools) {
      if (tx+w>width-gap || (!mini && tx+w>x-10)) break;
      const enabled = id==="camera-mode" && orbitMode;
      const fn = id==="editor-help" ? () => { dialog="help"; } : click(id);
      button(id,label,tx,camY,w,31,fn,{tone:enabled ? "#cdbaff" : cream,size:11,selected:enabled});
      tx+=w+5;
    }
    const captionY = mini ? y-38 : height-52;
    const captionW = mini && editorPanel==="tiles" ? (width-2*gap)*.56 : Math.min(width-2*gap,255);
    if (captionY>camY+32) {
      capsule(gap,captionY,captionW,29,"#fff","#def4fb");
      text(selected,gap+11,captionY+15,11,ink,jp,900,"left",captionW-21);
      action("row-position",gap,captionY,captionW,29,()=>{studio.jumpRow.value=selectedRow+1;dialog="position";});
    }
    shape(x,y+5,paneW,paneH,21,"#24769947");
    shape(x,y,paneW,paneH,21,"#eaf9fff7","#fff",3);
    action("editor-panel",x,y,paneW,paneH,()=>{});
    difficultyTabs(left,y+8,inner,29,editDifficulty,switchEditorDifficulty);
    const tabW = (inner-7)/2;
    button("editor-tiles","タイル",left,y+44,tabW,31,() => { editorPanel="tiles"; },
      {tone:editorPanel==="tiles" ? "#c6f2f0" : cream,size:12});
    button("editor-settings","コース設定",left+tabW+7,y+44,tabW,31,() => { editorPanel="course"; },
      {tone:editorPanel==="course" ? "#ffd7ed" : cream,size:12});
    if (editorPanel==="tiles") {
      const columns = mini ? (compactPalette ? 3 : 4) : 1;
      const cellW = (inner-(columns-1)*5)/columns;
      const cellH = mini ? 33 : 36;
      const step = mini ? 39 : 43;
      const paletteCount=Math.ceil(tileKinds.length/paletteSize);
      const pageStart=palettePage*paletteSize;
      for (const [i,item] of tileKinds.slice(pageStart,pageStart+paletteSize).entries()) {
        const itemX = left+(i%columns)*(cellW+5);
        const itemY = y+85+Math.floor(i/columns)*step;
        const active = paint===item.key;
        const tileLabel = (mini ? (item.key==="C" ? "チェック" : item.name)
          : `${i+1}   ${item.icon}   ${item.name}`);
        button("paint-"+i,tileLabel,itemX,itemY,cellW,cellH,
          () => palette.children[pageStart+i].click(),{tone:active ? item.color ?? tileColors[i] : cream,edge:active ? violet : ink,size:mini ? 10 : 12,selected:active});
      }
      const ry = y+34+(mini ? (compactPalette ? 172 : 133) : 355);
      const items = [["insert-row","＋ 行"],["remove-row","− 行"],["append-rows","末尾＋4"],["undo-edit","戻す"]];
      const rw = (inner-15)/4;
      for (const [i,[id,label]] of items.entries()) {
        button(id,label,left+i*(rw+5),ry,rw,32,click(id),{size:11,enabled:!byId(id).disabled});
      }
      const py=ry+41;
      button("palette-prev","‹",left,py,36,24,()=>movePalette(-1),{enabled:palettePage>0,size:17});
      button("palette-next","›",left+42,py,36,24,()=>movePalette(1),{enabled:palettePage<paletteCount-1,size:17});
      text(`${palettePage+1} / ${paletteCount} · ${editorRating.label} Lv.${editorRating.level}`,left+85,py+11,10,violet,dataFont,700,
        "left",inner-86);
    } else {
      const fieldY = y+88;
      text("コース名",left,fieldY+8,11,violet);
      field(studio.name,left+58,fieldY-7,inner-58,30);
      const half = (inner-8)/2;
      const yy=fieldY+31;
      choice(studio.theme,left,yy,half,32);
      text("BPM",left+half+8,yy+16,11,violet,dataFont,700);
      field(studio.bpm,left+half+41,yy,Math.max(37,half-33),32);
      text("BGM",left,yy+54,11,violet,dataFont,700);
      if(boundChart?.audio) text(boundChart.title,left+40,yy+54,12,ink,jp,900,"left",inner-46);
      else choice(studio.track,left+36,yy+39,inner-36,32);
      const toolsY=yy+84;
      const third=(inner-12)/3;
      button("test-course","テストプレイ",left,toolsY,third,35,click("test-course"),
        {tone:yellow,size:11,enabled:!testButton.disabled});
      button("auto-test-course",state.autoPending?"計算中":"オートテスト",left+third+6,toolsY,third,35,click("auto-test-course"),
        {tone:"#e3dcff",size:11,enabled:!testButton.disabled});
      button("save-course",".orbit 保存",left+(third+6)*2,toolsY,third,35,click("save-course"),{size:11});
      button("course-import","コースを読み込む",left,toolsY+43,half,31,() => { dialog="import"; },{size:11});
      button("chart-tools","曲・ジャケット",left+half+8,toolsY+43,half,31,() => { dialog="chart"; },{size:11});
      button("auto-chart","曲からコースを自動生成",left,toolsY+81,inner,31,()=>{
        dialog="chart";
      },{tone:"#c8f3ed",size:11,enabled:!generating});
    }
    if (!mini || editorPanel==="tiles") {
      const w = mini ? paneW*.42 : 176;
      const py = mini ? y-40 : y+paneH+13;
      if (py>camY+33 && py+34 < height-7) {
        button("quick-test","テストプレイ",width-gap-w,py,w,34,click("test-course"),
          {tone:yellow,size:11,glyph:"play",enabled:!testButton.disabled});
      }
    }
    if (studio.status.textContent && !dialog && !mini && y+paneH+65<height) {
      text(studio.status.textContent,x+5,y+paneH+62,11,ink,jp,800,"left",paneW-9);
    }
    if(!mini && editorPanel==="tiles" && kindsByKey[paint].hint && y+paneH+82<height) {
      text(kindsByKey[paint].hint,x+5,y+paneH+77,11,ink,jp,800,"left",paneW-9);
    }
  }

  function settingsDialog() {
    shade();
    const w=Math.min(width-24,448);
    const x=(width-w)/2;
    const h=dialog==="chart" ? Math.min(height-18,363) : dialog==="position" ? 173 : dialog==="soon" ? 199 :
      dialog==="nav" ? 220 : dialog==="help" || dialog==="import" ? 263 : 226;
    const y=Math.max(14,(height-h)/2);
    const gap=17, inner=w-gap*2;
    if(state.mode==="editor") shape(x,y,w,h,23,"#eefaff","#fff",4);
    else bite(x,y,w,h,"#fff9ee",violet,23,6);
    const heading={ chart:"曲・ジャケット", position:"行へ移動", music:"曲一覧の設定", import:"コースを読み込む",
      help:"エディターの操作", nav:"MENU", soon:pendingFeature };
    text(heading[dialog],x+gap,y+29,Math.min(19,w*.052),ink,displayJP,400);
    button("close-dialog","×",x+w-49,y+11,34,34,() => { dialog=""; },{size:20});
    if(dialog==="position") {
      text(`行番号（1〜${rows.length}）`,x+gap,y+60,12,violet);
      field(studio.jumpRow,x+gap,y+78,inner,32);
      button("go-to-row","移動",x+gap,y+122,inner,33,()=>{
        selectByKeyboard(Math.trunc(Number(studio.jumpRow.value)||1)-1,selectedLane);
        dialog="";
        editorView.focus({preventScroll:true});
      },{tone:yellow,size:12});
    } else if(dialog==="chart") {
      const bw=(inner-7)/2;
      const scale=Math.min(1,(h-50)/295), at=n=>y+48+(n-48)*scale;
      text("生成BPM（手入力）",x+gap,at(65),11,violet);
      field(studio.generationBpm,x+gap+125,at(49),inner-125,32*scale);
      button("chart-audio","音源を選んで生成",x+gap,at(90),bw,34*scale,chooseCourseAudio,{tone:"#c8f3ed",size:12,enabled:!generating});
      button("chart-jacket","ジャケット画像",x+gap+bw+7,at(90),bw,34*scale,()=>studio.jacketFile.click(),{size:12,enabled:!generating});
      text("曲名",x+gap,at(150),11,violet);
      field(studio.chartTitle,x+gap+39,at(134),inner-39,32*scale);
      text("拍のオフセット (ms)",x+gap,at(191),11,violet);
      field(studio.chartOffset,x+gap+132,at(175),inner-132,32*scale);
      text(`${editorRating.label} Lv.${editorRating.level} · ${studio.bpm.value} BPM · ${rows.length}行`,x+gap,at(227),12,violet,dataFont,700,"left",inner);
      button("detach-audio","音源を外す",x+gap,at(248),bw,32*scale,detachAudio,{enabled:Boolean(boundChart?.audio),size:11});
      button("add-chart","選曲に追加",x+gap+bw+7,at(248),bw,32*scale,addDraftChart,{tone:yellow,size:11});
      const status=studio.status.textContent || "BPMを入力し、MP3やWAVを選んでください。";
      text(status,x+gap,at(307),11,studio.status.dataset.kind==="error"?"#a93860":violet,jp,800,"left",inner);
      if(h>328) text(".orbit 保存に曲と画像を同梱できます。",x+gap,at(330),11,ink,jp,800,"left",inner);
    } else if (dialog==="soon") {
      star(width/2-104,y+94,11,"#ffc961",.13);
      star(width/2+104,y+102,8,"#f292cf",.23);
      text("Coming Soon...",width/2,y+94,35,violet,english,700,"center",w-35);
      capsuleButton("coming-close","閉じる",x+gap,y+137,inner,39,()=>{dialog="";},{size:13});
    } else if (dialog==="nav") {
      capsuleButton("sound-button",soundEnabled?"サウンド ON":"サウンド OFF",x+gap,y+61,inner,38,click("sound-button"),
        {glyph:soundEnabled?"sound":"mute",size:13});
      capsuleButton("menu-music","曲一覧の設定",x+gap,y+110,inner,36,()=>{dialog="music";},{size:13});
      capsuleButton("menu-home",page==="title"?"ホームへ":"タイトルへ",x+gap,y+158,inner,36,
        ()=>navigate(page==="title"?"home":"title"),{size:13});
    } else if (dialog==="music") {
      text("GitHub の曲一覧 CSV",x+gap,y+72,12,violet);
      field(studio.catalogUrl,x+gap,y+90,inner,33);
      button("music-load","読み込む",x+gap,y+137,inner,37,() => byId("music-form").requestSubmit(),{tone:yellow,size:13});
      text(studio.musicStatus.textContent,x+gap,y+193,11,violet,jp,800,"left",inner);
    } else if (dialog==="import") {
      button("course-file","ファイルを開く",x+gap,y+61,inner,34,() => studio.file.click(),{tone:"#d6f2ec",size:12});
      const controlW=76;
      choice(byId("template-stage"),x+gap,y+109,inner-controlW-7,32);
      button("copy-stage","複製",x+w-gap-controlW,y+109,controlW,32,click("copy-stage"),{size:11});
      field(studio.courseUrl,x+gap,y+155,inner-controlW-7,32);
      button("course-open","開く",x+w-gap-controlW,y+155,controlW,32,() => byId("course-form").requestSubmit(),{size:11});
      text(studio.status.textContent,x+gap,y+215,11,violet,jp,800,"left",inner);
    } else {
      const controls=["左ドラッグで配置  ·  右ドラッグで回転","Shift＋ドラッグで移動  ·  ホイールで拡大","矢印で位置を選び、Space で配置","1〜7でタイル切替  ·  Ctrl / ⌘＋Zで取り消し","W / S  前後   A / D  回転   Q / E  拡大","F で選択中のタイルに視点リセット"];
      controls.forEach((line,i)=>text(line,x+gap,y+70+i*27,Math.min(13,inner/23),ink,jp,800,"left",inner));
    }
  }
  function list() {
    shade();
    const entries=[...picker.node.options];
    const w=Math.min(420,width-24);
    const shown=Math.min(entries.length, Math.max(1,Math.min(7,Math.floor((height-125)/37))));
    const x=(width-w)/2,y=(height-shown*37-105)/2;
    if(state.mode==="editor") shape(x,y,w,shown*37+101,23,"#eefaff","#fff",4);
    else bite(x,y,w,shown*37+101,"#fffaf5",violet,23,6);
    text("選択",x+17,y+27,18,violet,displayJP,400);
    button("close-picker","×",x+w-50,y+10,34,33,()=>{picker=null;},{size:19});
    const first=clamp(picker.top,0,Math.max(0,entries.length-shown));
    for (let i=first;i<first+shown;i++) {
      const item=entries[i];
      button("list-"+i,item.textContent,x+15,y+51+(i-first)*37,w-30,31,()=>{
        selectValue(picker.node,item.value); picker=null;
      },{tone:picker.selected===i?"#cdf4f0":cream,size:12});
    }
    const yy=y+55+shown*37;
    const controlW=(w-37)/2;
    button("list-prev","↑ 前へ",x+15,yy,controlW,30,()=>{picker.top=Math.max(0,first-shown);},{enabled:first>0,size:11});
    button("list-next","↓ 次へ",x+w-15-controlW,yy,controlW,30,()=>{picker.top=Math.min(entries.length-shown,first+shown);},
      {enabled:first+shown<entries.length,size:11});
  }

  let modelStamp="";
  function needsFrame() {
    return dirty || !lastHost || lastHost.clientWidth!==width || lastHost.clientHeight!==height;
  }
  function draw(renderer,host) {
    if (!warmFonts) {
      warmFonts = true;
      Promise.allSettled([
        document.fonts.load(`700 36px ${english}`), document.fonts.load(`700 14px ${dataFont}`),
        document.fonts.load(`400 20px ${displayJP}`,"プレイステージ"),
        document.fonts.load(`800 14px ${jp}`,"コースステージ"),
      ]).then(() => { dirty=true; });
    }
    const w=host.clientWidth, h=host.clientHeight;
    if (!w || !h) return;
    const now=performance.now();
    const scale=Math.min(devicePixelRatio || 1,1.7,1630/w,1240/h);
    const modeChanged=lastMode!==state.mode || lastHost!==host;
    if (modeChanged) {
      lastMode=state.mode; lastHost=host; picker=null; dialog=""; hover=null; pressed=null;
      modeEntered=now/1000;
    }
    const stage=activeStage();
    const model=state.mode==="editor" ? [editDifficulty,editorPanel,paint,palettePage,editorRating?.level,studio.name.value,studio.theme.value,
      studio.bpm.value,studio.track.value,studio.track.options.length,studio.status.textContent,studio.musicStatus.textContent,
      byId("row-count").textContent,orbitMode,generating,testButton.disabled,boundChart?.title,studio.chartTitle.value,studio.chartOffset.value,
      state.autoPending,studio.generationBpm.value].join("|") :
      [page,state.selected,state.difficulty,stage.songTitle,stage.jacket,stages.length,library.url,soundEnabled,ui.start.disabled,
        ui.percent.textContent,ui.gems.textContent,ui.toast.hidden,ui.toast.textContent,state.goTime>0,state.autoPending,state.auto?.assisted,studio.musicStatus.textContent].join("|");
    const animating=(state.mode==="menu" && (page==="title" || page==="courses")) || state.mode==="clear" ||
      state.mode==="countdown" || state.goTime>0 || state.mode==="impact" || state.mode==="falling" ||
      (state.mode==="paused" || state.mode==="failed") && now-modeEntered*1000<300;
    if (dirty || modeChanged || model!==modelStamp || w!==width || h!==height || scale!==density || animating && now-lastPaint>82) {
      modelStamp=model;
      if (w!==width || h!==height || scale!==density) {
        width=w; height=h; density=scale;
        surface.width=Math.round(w*scale); surface.height=Math.round(h*scale);
      }
      time=now/1000;
      lastPaint=now;
      dirty=false;
      hits=[];
      songsArea=null;
      ctx.setTransform(density,0,0,density,0,0);
      ctx.clearRect(0,0,width,height);
      if (state.mode==="editor") editor();
      else if (state.mode==="menu") menu();
      else play();
      if (dialog) settingsDialog();
      if (picker) list();
      revision++;
    }
    renderer.composite(surface,revision);
  }

  function target(host, event) {
    const rect=host.getBoundingClientRect();
    const x=event.clientX-rect.left, y=event.clientY-rect.top;
    return hits.findLast(hit=>x>=hit.x && x<=hit.x+hit.w && y>=hit.y && y<=hit.y+hit.h);
  }
  function insideSongs(event,host) {
    if(!songsArea || picker || dialog || state.mode!=="menu" || page!=="courses") return false;
    const rect=host.getBoundingClientRect();
    const x=event.clientX-rect.left, y=event.clientY-rect.top;
    const area=songsArea;
    return x>=area.x && x<=area.x+area.w && y>=area.y && y<=area.y+area.h;
  }
  function scrollSongs(offset) {
    listOffset=clamp(offset,0,songsArea.maxScroll);
    dirty=true;
  }
  function listen(host) {
    host.addEventListener("pointerdown",event=>{
      if (host!==lastHost) return;
      const hit=target(host,event);
      if(event.button===0 && insideSongs(event,host)) {
        const rect=host.getBoundingClientRect();
        const area=songsArea;
        const bar=area.maxScroll>0 && event.clientX-rect.left>=area.x+area.w-11;
        listDrag={pointer:event.pointerId,y:event.clientY,offset:listOffset,bar,hit,moved:false};
        if(bar) scrollSongs((event.clientY-rect.top-area.y-area.thumbH/2)*area.maxScroll/Math.max(1,area.h-area.thumbH));
        host.setPointerCapture(event.pointerId);
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (!hit && !picker && !dialog) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.button===0) {
        pressed={id:hit?.id,pointer:event.pointerId};
        host.setPointerCapture(event.pointerId);
        dirty=true;
      }
    },true);
    host.addEventListener("pointerup",event=>{
      if(host===lastHost && listDrag?.pointer===event.pointerId) {
        const drag=listDrag;
        listDrag=null;
        if(!drag.moved && !drag.bar && target(host,event)?.id===drag.hit?.id) drag.hit?.fn();
        event.stopImmediatePropagation();
        dirty=true;
        return;
      }
      if (host!==lastHost || pressed?.pointer!==event.pointerId) return;
      const hit=target(host,event);
      const id=pressed.id;
      pressed=null;
      dirty=true;
      event.stopImmediatePropagation();
      if (hit && hit.id===id) hit.fn();
    },true);
    host.addEventListener("pointermove",event=>{
      if (host!==lastHost || (host===editorView && editorPointer)) return;
      if(listDrag?.pointer===event.pointerId && songsArea) {
        const drag=listDrag, delta=event.clientY-drag.y;
        if(Math.abs(delta)>5) drag.moved=true;
        if(drag.bar) {
          const rect=host.getBoundingClientRect(), area=songsArea;
          scrollSongs((event.clientY-rect.top-area.y-area.thumbH/2)*area.maxScroll/Math.max(1,area.h-area.thumbH));
        } else if(drag.moved) scrollSongs(drag.offset-delta);
        event.stopImmediatePropagation();
        return;
      }
      const hit=target(host,event);
      const next=hit?.id ?? null;
      if (hover!==next) { hover=next; dirty=true; }
      host.style.cursor=hit ? (hit.id==="editor-panel" ? "default" : "pointer") : "";
      if (hit || pressed || picker || dialog) {
        event.stopImmediatePropagation();
        if (host===editorView) editorHover=null;
      }
    },true);
    host.addEventListener("pointerleave",()=>{ hover=null; dirty=true; host.style.cursor=""; });
    for (const evt of ["pointercancel","lostpointercapture"]) {
      host.addEventListener(evt,event=>{
        if(listDrag?.pointer===event.pointerId) listDrag=null;
        if (pressed?.pointer===event.pointerId) { pressed=null; dirty=true; }
      });
    }
    host.addEventListener("wheel",event=>{
      if(host===lastHost && insideSongs(event,host)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const factor=event.deltaMode===1 ? 18 : event.deltaMode===2 ? songsArea.h : 1;
        scrollSongs(listOffset+event.deltaY*factor);
        return;
      }
      if (host!==lastHost || (!picker && !dialog && !target(host,event))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (picker) {
        picker.top=clamp(picker.top+Math.sign(event.deltaY),0,picker.node.options.length-1);
        dirty=true;
      }
    },{capture:true,passive:false});
  }

  document.addEventListener("keydown",event=>{
    if (event.code==="Escape" && (picker || dialog)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (picker) picker=null;
      else dialog="";
      dirty=true;
      return;
    }
    if (picker && ["ArrowDown","ArrowUp","Enter","Space"].includes(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code==="Enter" || event.code==="Space") {
        selectValue(picker.node,picker.node.options[picker.selected].value);
        picker=null;
      } else {
        picker.selected=clamp(picker.selected+(event.code==="ArrowDown"?1:-1),0,picker.node.options.length-1);
        picker.top=Math.max(0,picker.selected-2);
      }
      dirty=true;
      return;
    }
    if (event.target instanceof HTMLSelectElement && ["Enter","Space","ArrowDown"].includes(event.code)) {
      event.preventDefault();
      openPicker(event.target);
      dirty=true;
      return;
    }
    if (state.mode==="menu" && !dialog && !(event.target instanceof HTMLInputElement) && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.code==="Escape") {
        const back={home:"title",modes:"home",courses:"modes"}[page];
        if (back) navigate(back);
        else { dialog="nav"; dirty=true; }
        event.preventDefault();
      } else if (event.code==="Enter" && !(event.target instanceof HTMLButtonElement)) {
        if (page==="courses") ui.start.click();
        else navigate({title:"home",home:"modes",modes:"courses"}[page]);
        event.preventDefault();
      } else if (page==="courses" && ["ArrowUp","ArrowDown"].includes(event.code)) {
        selectStage(clamp(state.selected+(event.code==="ArrowUp"?-1:1),0,stages.length-1));
        dirty=true;
        event.preventDefault();
      }
    }
  },true);
  document.addEventListener("input",()=>{dirty=true;});
  document.addEventListener("focusin",event=>{
    const node=event.target;
    if ([studio.name,studio.bpm,studio.theme,studio.track,testButton,byId("save-course")].includes(node)) editorPanel="course";
    dirty=true;
  });
  listen(canvas);
  listen(editorView);
  return { draw, needsFrame, screen: () => page };
})();
