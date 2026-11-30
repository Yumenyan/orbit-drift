"use strict";

const orbitChart = (() => {
  const gimmicks = [
    ["B","ボーナス床","✦","#ffd658","踏むとスコアを獲得"],
    ["S","粘着床","●","#9c6bce","踏むと左右移動が鈍る"],
    ["I","アイス","❄","#62d5f0","踏むと横すべりする"],
    ["L","左ベルト","←","#ff996b","左へ強制移動"],
    ["R","右ベルト","→","#ff996b","右へ強制移動"],
    ["D","崩れる床","▧","#ee7986","踏んでいると床が崩れる"],
    ["M","移動バリア","↔","#e96dc2","レーン間を左右に往復"],
    ["T","点滅レーザー","≋","#f45282","拍に合わせて点灯"],
    ["P","ワープ","◉","#a483ff","安全な反対側のレーンへ移動"],
    ["K","シールド","⬡","#57d9bc","衝突を一度防ぐ"],
    ["V","マグネット","∪","#e06a53","近くのクリスタルも獲得"],
    ["O","低いトンネル","⌂","#e3a154","空中で入るとぶつかる"],
    ["F","反転床","⇄","#9192ff","一定時間、左右の操作が反転"],
  ].map(([key,name,icon,color,hint])=>({key,name,icon,color,hint,className:"gimmick"}));
  const kinds = Object.fromEntries(gimmicks.map(tile=>[tile.key,tile]));
  const limits = { maxAudio: 24*1024*1024, maxJacket: 1024*1024, maxDuration: 360, maxPackage: 35*1024*1024 };
  const safeRange = (n,min,max)=>Math.min(max,Math.max(min,n));

  const difficulties=["sweet","sour","spicy"];
  const labels={sweet:"Sweet",sour:"Sour",spicy:"Spicy"};
  function playbackBpm(bpm) {
    if(!Number.isFinite(bpm) || bpm<=0) return 120;
    while(bpm<60) bpm*=2;
    while(bpm>240) bpm/=2;
    return bpm;
  }

  const islands={
    sweet:[
      [".....","....x","..*..","+++++","-----","-----",".....","-...-","..*..","....."],
      [".....","..*..",".....",".+++.", "-----","----.",".....",".....","...*.","....."],
    ],
    sour:[
      [".....",".x...","-...-","-+++-","-----","-----","---..","---*.","..H..","....."],
      [".....","..x..","..---",".+---","-----","-----","--..-","--*.-",".H...","....."],
      [".....","H....","-...-","-+++-","-----","----x","..---",".*---","..x..","....."],
    ],
    spicy:[
      [".....",".H.H.","--.--","--+--","--H--","---O-","--.--","--*--",".H.H.","....."],
      [".....","HH..H","---.-","---+-","---H-","--O--","---.-","---*-","H.H.H","....."],
      [".....","HH.HH","--.--","-H+H-","--H-H","-O---","--.--","--*--",".H.H.","....."],
    ],
  };
  function islandRoute(rows,key) {
    const pattern=islands[key];
    const output=rows.map(row=>row.includes("*")?"..*..":".....");
    if(rows.length<13) {
      if(rows.length>=6) {
        output[1]=key==="sweet"?"+++++":key==="sour"?"-+++-":"--+--";
        output[2]=key==="spicy"?"--H--":"-----";
        output[3]=key==="spicy"?"---O-":"-----";
      } else if(key!=="sweet") output[1]=key==="sour"?".x.x.":".H.H.";
      return output;
    }
    let offset=2, block=0;
    while(offset+pattern[0].length<=rows.length) {
      const index=(block+Number(rows[offset+3]?.includes("*")))%pattern.length;
      const mirror=block%2===1;
      for(const [i,row] of pattern[index].entries()) {
        const accents=rows[offset+i];
        let line=mirror?[...row].reverse().join(""):row;
        if(accents.includes("*") && !line.includes("*") && !line.includes("+")) {
          const lane=[2,1,3,0,4].find(lane=>line[lane]===".");
          if(lane!==undefined) line=line.slice(0,lane)+"*"+line.slice(lane+1);
        }
        output[offset+i]=i===9 && block%4===3 ? "CCCCC" : line;
      }
      offset+=pattern[index].length;
      block++;
    }
    return output;
  }
  function variants(rows,theme,regenerate=false) {
    return Object.fromEntries(difficulties.map(key=>[key,{
      rows:key==="sour" && !regenerate ? [...rows] : islandRoute(rows,key),theme,
    }]));
  }
  function chartRating(rows,bpm,key) {
    const prediction=difficulty(rows,bpm);
    const category=difficulties.indexOf(key);
    if(category<0) return prediction;
    const range=[[1,6],[7,12],[13,20]][category];
    return {label:labels[key],category,level:safeRange(prediction.level,...range)};
  }

  function difficulty(rows,bpm) {
    bpm=playbackBpm(bpm);
    const costs = new Map([["-",1.5],["H",1.7],["x",1],["B",0],["S",.8],["I",1.2],["L",.7],["R",.7],["D",1.4],
      ["M",2.8],["T",2.1],["P",.8],["K",0],["V",0],["O",1.2],["F",2.7]]);
    let total=0, previous=[0,1,2,3,4];
    const windows=[];
    for (const row of rows) {
      const safe=[...row].flatMap((tile,lane)=>"-HxMTD".includes(tile)?[]:[lane]);
      const movement=safe.length ? Math.min(...safe.flatMap(a=>previous.map(b=>Math.abs(a-b)))) : 0;
      const dense=[...row].reduce((sum,tile)=>sum+(costs.get(tile)??0),0)/5;
      const intensity=dense + (safe.length ? (Math.max(0,4-safe.length)*.17 + movement*.62) : 1.2);
      windows.push(intensity);
      total+=intensity;
      if (safe.length) previous=safe;
    }
    windows.sort((a,b)=>a-b);
    const peak=windows[Math.floor(windows.length*.89)]??0;
    const fast=Math.max(0,(bpm-90)/26);
    const rapid=Math.max(0,(bpm-155)/12);
    const level=safeRange(Math.round(.32+fast*.86+rapid*1.45+total/Math.max(1,rows.length)*4.65+peak*2.60),1,20);
    return { level, label:level<=6?"Sweet":level<=12?"Sour":"Spicy", category:level<=6?0:level<=12?1:2 };
  }

  function decodeFeatures(buffer) {
    const hop=.01, stride=4;
    const size=Math.round(buffer.sampleRate*hop), count=Math.floor(buffer.length/size);
    const mono=buffer.getChannelData(0), second=buffer.numberOfChannels>1?buffer.getChannelData(1):mono;
    const novelty=new Float32Array(count), bright=new Float32Array(count);
    const bands=[0,0,0];
    let bass=0, mid=0;
    const kBass=1-Math.exp(-2*Math.PI*135*stride/buffer.sampleRate);
    const kMid=1-Math.exp(-2*Math.PI*1800*stride/buffer.sampleRate);
    for (let frame=0;frame<count;frame++) {
      const start=frame*size;
      let low=0, body=0, high=0;
      for (let i=start;i<start+size;i+=stride) {
        const value=(mono[i]+second[i])*.5;
        bass+=kBass*(value-bass);
        mid+=kMid*(value-mid);
        low+=Math.abs(bass);
        body+=Math.abs(mid-bass);
        high+=Math.abs(value-mid);
      }
      const powers=[low,body,high].map(n=>Math.log1p(24*n*stride/size));
      let energy=0;
      for(let i=0;i<3;i++){
        energy+=Math.max(0,powers[i]-bands[i]-0.015)*[1.52,1,.72][i];
        bands[i]+= (powers[i]-bands[i])*(powers[i]>bands[i]?.64:.31);
      }
      novelty[frame]=energy;
      bright[frame]= powers[2]/Math.max(.08,powers[0]+powers[1]+powers[2]);
    }
    return { novelty, bright, hop };
  }

  function beatOffset(novelty,hop,rowTime) {
    const bins=new Float32Array(Math.max(1,Math.round(rowTime/hop)));
    for(let i=1;i<novelty.length-1;i++) {
      if(novelty[i]<.065 || novelty[i]<novelty[i-1] || novelty[i]<novelty[i+1]) continue;
      const phase=(i*hop)%rowTime;
      const bin=Math.round(phase/rowTime*bins.length)%bins.length;
      for(let d=-2;d<=2;d++) bins[(bin+d+bins.length)%bins.length]+=novelty[i]*(3-Math.abs(d));
    }
    const peak=Math.max(...bins);
    return peak>0 ? ((bins.indexOf(peak)/bins.length-.5+1)%1)*rowTime : 0;
  }

  function buildRows(duration,bpm,offset,features) {
    const rowTime=30/playbackBpm(bpm);
    const count=safeRange(Math.floor((duration-offset)/rowTime-6.65),4,orbitFormat.limits.maxRows);
    const rows=[];
    const patterns=["H...H","x...H","I...x","B...S","V...D","M...K","H...T","F...O","-...x"];
    let lastObstacle=-5;
    let serial=0;
    for(let row=0;row<count;row++){
      const arrival=offset+(row+4.5)*rowTime;
      const frame=Math.round(arrival/features.hop);
      let strength=0, best=frame;
      const radius=Math.min(8,Math.round(rowTime/features.hop*.31));
      for(let j=frame-radius;j<=frame+radius;j++){
        const weight=1-.43*Math.abs(j-frame)/Math.max(1,radius);
        const value=(features.novelty[j]??0)*weight;
        if(value>strength) {strength=value;best=j;}
      }
      if(row>=13 && row%32===28){rows.push("CCCCC");continue;}
      if(strength>.16 && row-lastObstacle>=3 && row>3 && row<count-3){
        const variant=patterns[(serial+++(features.bright[best]>.45?3:0))%patterns.length];
        rows.push(variant.slice(0,2)+"*"+variant.slice(3));
        lastObstacle=row;
      } else if(strength>.052 || (row%8===4 && count>9)){
        rows.push("..*..");
      } else rows.push(".....");
    }
    return rows;
  }

  async function analyze(file,bpm) {
    bpm=orbitFormat.bpm(bpm);
    if(!file.size || file.size>limits.maxAudio) throw new Error("音源は24 MB以下にしてください。");
    const Context=window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if(!Context) throw new Error("このブラウザーは音源解析に対応していません。");
    let buffer;
    try { buffer=await new Context(1,1,22050).decodeAudioData(await file.arrayBuffer()); }
    catch { throw new Error("音源を解析できませんでした。MP3、WAV、OGGなどを選んでください。"); }
    if(buffer.duration<2 || buffer.duration>limits.maxDuration) throw new Error("音源の長さは2秒〜6分にしてください。");
    const features=decodeFeatures(buffer);
    const offset=beatOffset(features.novelty,features.hop,30/playbackBpm(bpm));
    return {bpm,offset,duration:buffer.duration,rows:buildRows(buffer.duration,bpm,offset,features)};
  }

  return { gimmicks, kinds, limits, difficulties, labels, variants, chartRating, difficulty, playbackBpm, analyze, buildRows };
})();
