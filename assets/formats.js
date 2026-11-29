"use strict";

const orbitFormat = (() => {
  const fileType = "orbit-drift-course";
  const themes = Object.freeze({ day: "昼", sunset: "夕方", night: "夜" });
  const limits = Object.freeze({ minBpm: 60, maxBpm: 240, maxRows: 400 });
  const trackId = /^[a-z0-9][a-z0-9_-]{0,49}$/i;

  function bpm(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < limits.minBpm || number > limits.maxBpm) {
      throw new Error(`BPMは ${limits.minBpm}〜${limits.maxBpm} で指定してください。`);
    }
    return number;
  }

  function resource(value, base = location.href) {
    let url;
    try { url = new URL(value, base); } catch { throw new Error("ファイルのURLを確認してください。"); }
    if (url.username || url.password || !(
      url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )) {
      throw new Error("GitHubのファイルURL、またはHTTPSの公開URLを指定してください。");
    }
    if (url.hostname === "github.com") {
      const parts = url.pathname.split("/");
      if (parts[3] !== "blob" && parts[3] !== "raw") {
        throw new Error("リポジトリのトップではなく、読み込むファイルのURLを指定してください。");
      }
      if (parts.length < 6) throw new Error("GitHubのファイルURLを確認してください。");
      const branchPath = parts.slice(4);
      url = new URL(`https://raw.githubusercontent.com/${parts[1]}/${parts[2]}/${branchPath.join("/")}`);
    }
    url.hash = "";
    return url.href;
  }

  function requireId(value) {
    if (typeof value !== "string" || !trackId.test(value)) throw new Error("曲IDには半角英数字・ハイフン・アンダースコアを使ってください。");
    return value;
  }

  function course(data, base = location.href) {
    if (!data || data.format !== fileType || data.version !== 1) {
      throw new Error("ORBITのコースファイル（.orbit）を選んでください。");
    }
    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (name.length < 1 || name.length > 40) throw new Error("コース名は1〜40文字で入力してください。");
    if (!Object.hasOwn(themes, data.theme)) throw new Error("空は昼・夕方・夜から選んでください。");
    if (!Array.isArray(data.rows) || data.rows.length < 4 || data.rows.length > limits.maxRows ||
        !data.rows.every((row) => typeof row === "string" && /^[.*+CxH-]{5}$/.test(row))) {
      throw new Error(`コースは5レーン、4〜${limits.maxRows}行で作ってください。`);
    }
    const clean = { format: fileType, version: 1, name, theme: data.theme, bpm: bpm(data.bpm), rows: [...data.rows] };
    if (data.music != null) {
      if (typeof data.music.catalog !== "string" || !data.music.catalog.trim()) throw new Error("曲一覧CSVのURLを指定してください。");
      clean.music = { catalog: resource(data.music.catalog, base), track: requireId(data.music.track) };
    }
    return clean;
  }

  function csvRows(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    let closed = false;
    const finishField = () => { row.push(field.trim()); field = ""; closed = false; };
    const finishRow = () => {
      finishField();
      if (row.some(Boolean)) rows.push(row);
      row = [];
    };
    const input = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    for (let index = 0; index < input.length; index++) {
      const char = input[index];
      if (quoted) {
        if (char !== '"') field += char;
        else if (input[index + 1] === '"') { field += '"'; index++; }
        else { quoted = false; closed = true; }
      } else if (char === ",") finishField();
      else if (char === "\n") finishRow();
      else if (char === '"' && !field && !closed) quoted = true;
      else if (char === '"' || (closed && char.trim())) throw new Error("CSVの引用符の位置を確認してください。");
      else field += char;
    }
    if (quoted) throw new Error("CSVの引用符が閉じていません。");
    finishRow();
    return rows;
  }

  function catalog(text, base) {
    const [header = [], ...rows] = csvRows(text);
    const columns = header.map((key) => key.toLowerCase());
    const required = ["id", "title", "bpm", "file"];
    if (required.some((key) => columns.indexOf(key) < 0) || rows.length < 1 || rows.length > 200) {
      throw new Error("曲一覧CSVに id, title, bpm, file の列と、1〜200曲のデータが必要です。");
    }
    const ids = new Set();
    return rows.map((row, index) => {
      try {
        if (row.length !== columns.length) throw new Error("項目の数がヘッダーと異なります。");
        const get = (key) => row[columns.indexOf(key)];
        const id = requireId(get("id"));
        if (ids.has(id)) throw new Error("曲IDが重複しています。");
        ids.add(id);
        const title = get("title");
        if (!title || !get("file")) throw new Error("曲名と音声ファイルを指定してください。");
        const offset = Number(get("offset_ms") || 0);
        if (!Number.isFinite(offset) || offset < 0 || offset > 30000) throw new Error("offset_msは0〜30000で指定してください。");
        return { id, title, bpm: bpm(get("bpm")), file: resource(get("file"), base), offset: offset / 1000 };
      } catch (error) {
        throw new Error(`CSV（データ行 ${index + 1}）: ${error.message}`);
      }
    });
  }

  async function read(url, signal) {
    const response = await fetch(url, { signal, credentials: "omit" });
    if (!response.ok) throw new Error(`ファイルを取得できませんでした（HTTP ${response.status}）。`);
    const text = await response.text();
    if (text.length > 1024 * 1024) throw new Error("ファイルは1MB以下にしてください。");
    return text;
  }

  return { fileType, themes, limits, course, resource, catalog, read };
})();
