"use strict";

const orbitMedia = (() => {
  const memory = new Map();
  const urls = new Map();
  let database;
  function open() {
    if (!database) database = new Promise((resolve,reject) => {
      const request=indexedDB.open("orbit-chart-media",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("assets");
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
    return database;
  }
  async function transaction(mode,operation) {
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction("assets",mode);
      const request=operation(tx.objectStore("assets"));
      tx.oncomplete=()=>resolve(request.result);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }
  async function save(blob) {
    const key=crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("");
    memory.set(key,blob);
    let persistent=true;
    try { await transaction("readwrite",store=>store.put(blob,key)); }
    catch { persistent=false; }
    return {key,persistent};
  }
  async function blob(ref) {
    if(ref.key){
      let asset=memory.get(ref.key);
      if(!asset){
        try { asset=await transaction("readonly",store=>store.get(ref.key)); } catch { /* An orphaned local reference is reported below. */ }
        if(asset) memory.set(ref.key,asset);
      }
      if(!asset) throw new Error("このコースの音源またはジャケットが見つかりません。.orbitファイルを開き直してください。");
      return asset;
    }
    const bytes=Uint8Array.from(atob(ref.data),letter=>letter.charCodeAt(0));
    return new Blob([bytes],{type:ref.mime});
  }
  async function url(ref) {
    if(!ref) return null;
    const identity=ref.key || ref;
    if(!urls.has(identity)) urls.set(identity,blob(ref).then(asset=>URL.createObjectURL(asset)).catch(error=>{
      urls.delete(identity);
      throw error;
    }));
    return urls.get(identity);
  }
  async function embed(ref) {
    const asset=await blob(ref);
    const data=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result).split(",")[1]);
      reader.onerror=()=>reject(reader.error);
      reader.readAsDataURL(asset);
    });
    return {mime:asset.type || "application/octet-stream",data};
  }
  async function importChart(chart) {
    if(!chart) return chart;
    const result={...chart};
    for(const field of ["audio","jacket"]){
      if(result[field]?.data) result[field]=await save(await blob(result[field]));
    }
    return result;
  }
  return { save, blob, url, embed, importChart };
})();
