// ツールのロジック（DOM・モデル非依存）。index.html と tools.test.html の両方から import する。
// ここには「ツールのスキーマ定義 / 各ツールの実装 / ディスパッチ / モデル出力のツール呼び出しパース」
// だけを置く。画面描画やモデル読み込みは index.html 側に残す。

// ===== ツール定義（公式テンプレートの tools に渡す JSON スキーマ）=====
export const TOOLS = [
  {
    type: "function",
    function: {
      name: "get_current_datetime",
      description: "現在の日付と時刻を返す。引数は不要。",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate",
      description: "四則演算（+ - * / と括弧）の数式を計算して結果を返す。例: '(1+2)*3/4'",
      parameters: {
        type: "object",
        properties: {
          expression: { type: "string", description: "計算する数式。例: '12*(3+4)'" },
        },
        required: ["expression"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_weather",
      description:
        "会社拠点の天気予報概況を返す。\n" +
        "拠点は次の3つ。ユーザーの言う拠点に対応する会社コードを code に渡す。\n" +
        "[拠点の会社コード]\n" +
        "- 東京本社: 130000\n" +
        "- 愛知支社: 230000\n" +
        "- 広島支社: 340000\n",
      parameters: {
        type: "object",
        properties: {
          code: {
            type: "string",
            description: "拠点の会社コード",
            enum: ["130000", "230000", "340000"],
          },
        },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "fetch",
      description: "指定した URL の内容を取得して返す。例: 'https://example.com/'",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "取得する URL。例: 'https://example.com/'" },
        },
        required: ["url"],
      },
    },
  },
];

// ----- ツール実装 -----
export function getCurrentDatetime() {
  return { datetime: new Date().toLocaleString("ja-JP") };
}

// eval を使わない四則演算（再帰下降パーサ）
export function calculate(expr) {
  const s = String(expr);
  let i = 0;
  const ws = () => { while (i < s.length && s[i] === " ") i++; };
  function parseExpr() {
    let v = parseTerm(); ws();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++]; const r = parseTerm();
      v = op === "+" ? v + r : v - r; ws();
    }
    return v;
  }
  function parseTerm() {
    let v = parseFactor(); ws();
    while (s[i] === "*" || s[i] === "/") {
      const op = s[i++]; const r = parseFactor();
      if (op === "/" && r === 0) throw new Error("0 で除算できません");
      v = op === "*" ? v * r : v / r; ws();
    }
    return v;
  }
  function parseFactor() {
    ws();
    if (s[i] === "(") {
      i++; const v = parseExpr(); ws();
      if (s[i] !== ")") throw new Error("括弧が閉じていません");
      i++; return v;
    }
    if (s[i] === "+") { i++; return parseFactor(); }
    if (s[i] === "-") { i++; return -parseFactor(); }
    const st = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (i === st) throw new Error("数値が必要です: " + s.slice(i));
    return parseFloat(s.slice(st, i));
  }
  ws(); const r = parseExpr(); ws();
  if (i < s.length) throw new Error("不正な文字です: " + s[i]);
  if (!isFinite(r)) throw new Error("計算結果が不正です");
  return r;
}

export async function getWeather(code) {
  const c = String(code ?? "").trim();
  if (!c) return { error: "code が指定されていません" };
  const res = await fetch(
    `https://www.jma.go.jp/bosai/forecast/data/overview_forecast/${c}.json`
  );
  if (!res.ok) return { error: `天気予報の取得に失敗しました (HTTP ${res.status})` };
  const d = await res.json();
  return { area: d.targetArea, reportDatetime: d.reportDatetime, text: d.text };
}

// 指定 URL を取得する。プロキシは使わず直接 fetch するため、CORS を許可している
// サイトのみ取得できる（許可していなければエラーを返す）。打ち切りは行わない。
// HTML の場合は body のみを対象に、script/style/svg を中身ごと除去し、全タグから
// 属性を全削除する（タグ構造は残す）。HTML 以外は本文をそのまま返す。
export async function fetchUrl(url) {
  const u = String(url ?? "").trim();
  if (!u) return { error: "url が指定されていません" };
  const res = await fetch(u);
  if (!res.ok) return { error: `取得に失敗しました (HTTP ${res.status})` };
  const contentType = res.headers.get("content-type") ?? "";
  const raw = await res.text();
  if (contentType.includes("text/html")) {
    const doc = new DOMParser().parseFromString(raw, "text/html");
    const body = doc.body;
    if (!body) return { url: u, contentType, body: "" };
    body.querySelectorAll("script, style, svg").forEach((el) => el.remove());
    body.querySelectorAll("*").forEach((el) => {
      for (const name of el.getAttributeNames()) el.removeAttribute(name);
    });
    return { url: u, contentType, body: body.innerHTML };
  }
  return { url: u, contentType, body: raw };
}

export async function runTool(name, args) {
  const t0 = performance.now();
  console.group(`%c🔧 tool: ${name}`, "color:#0a0");
  console.log("引数:", args);
  let result;
  try {
    if (name === "get_current_datetime") result = getCurrentDatetime();
    else if (name === "calculate") result = { result: calculate(args.expression) };
    else if (name === "get_weather") result = await getWeather(args.code);
    else if (name === "fetch") result = await fetchUrl(args.url);
    else result = { error: `未知のツール: ${name}` };
  } catch (e) {
    result = { error: String(e.message || e) };
  }
  console.log("結果:", result);
  console.log(`所要: ${(performance.now() - t0).toFixed(1)}ms`);
  console.groupEnd();
  return result;
}

// <|tool_call_start|>[ name(arg='v', n=1), ... ]<|tool_call_end|> の中身をパースする。
// 引数は Pythonic（'文字列' / 数値 / True/False/None）。
export function parseToolCalls(src) {
  const s = src;
  const n = s.length;
  let i = 0;
  const ws = () => { while (i < n && /\s/.test(s[i])) i++; };
  const readName = () => {
    const st = i;
    while (i < n && /[A-Za-z0-9_]/.test(s[i])) i++;
    return s.slice(st, i);
  };
  function readValue() {
    ws();
    if (s[i] === "'" || s[i] === '"') {
      const q = s[i++]; let v = "";
      while (i < n && s[i] !== q) {
        if (s[i] === "\\") { v += s[i + 1]; i += 2; } else v += s[i++];
      }
      i++; return v;
    }
    const st = i; let depth = 0;
    while (i < n) {
      const c = s[i];
      if (depth === 0 && (c === "," || c === ")")) break;
      if (c === "[" || c === "{" || c === "(") depth++;
      if (c === "]" || c === "}" || c === ")") depth--;
      i++;
    }
    const raw = s.slice(st, i).trim();
    if (/^-?\d+$/.test(raw)) return parseInt(raw, 10);
    if (/^-?\d*\.\d+$/.test(raw)) return parseFloat(raw);
    if (raw === "True") return true;
    if (raw === "False") return false;
    if (raw === "None") return null;
    return raw;
  }
  const calls = [];
  while (true) {
    ws();
    const name = readName();
    if (!name) break;
    ws();
    if (s[i] !== "(") break;
    i++;
    const args = {};
    while (true) {
      ws();
      if (s[i] === ")") { i++; break; }
      const arg = readName();
      ws();
      if (s[i] === "=") { i++; args[arg] = readValue(); }
      ws();
      if (s[i] === ",") { i++; continue; }
      if (s[i] === ")") { i++; break; }
      if (i >= n) break;
    }
    calls.push({ name, args });
    ws();
    if (s[i] === ",") { i++; continue; }
    break;
  }
  return calls;
}
