// LFM2.5-230M を llamafile（OpenAI 互換 API）で動かす最小ターミナルチャット。
//
// 前提: 別途 llamafile をサーバ + Jinja で起動しておく。
//   ./LFM2.5-230M.llamafile --server --jinja --port 8080
// 接続先は環境変数で上書き可:
//   LLAMAFILE_URL（既定 http://127.0.0.1:8080/v1/chat/completions）
//   LLAMAFILE_MODEL（既定 LFM2.5-230M）
//
// 入力は raw mode の「追記専用」。カーソル移動も行内編集もしない（全角でカーソルが
// ズレる・消せない文字が残る、という状態を構造的に作らないための割り切り）。
//   - 文字: 末尾に追記して表示するだけ（幅計算・ANSI 不要）
//   - Enter: 送信
//   - Backspace: 入力を初期化（画面は消さず、新しい行でやり直し）
//   - Ctrl-C: 終了
//   - ペースト: そのまま入る。改行は除去して 1 行化（index.html の単一行入力に合わせる）

import { inspect } from "node:util";
import { TOOLS, runTool } from "./tools.js";

const URL = process.env.LLAMAFILE_URL ?? "http://127.0.0.1:8080/v1/chat/completions";
const MODEL = process.env.LLAMAFILE_MODEL ?? "LFM2.5-230M";

// ステートレス: 毎ターン [system, user] から作り直す（index.html と同じ方針）。
const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "あなたは、ユーザーの質問や依頼に幅広く答えるアシスタントです。必要に応じて、利用できるツールを使って回答します。\n\n" +
    "利用できるツールは次の4つです。\n" +
    "- get_current_datetime: 現在の日付と時刻を返す。\n" +
    "- calculate: 四則演算の数式を計算する。\n" +
    "- get_weather: 会社拠点の天気予報概況を返す。\n" +
    "- fetch: 指定した URL の内容を取得する。",
};

const MAX_TOOL_ITERS = 5;

// ツール実行ログをグレー一色で表示する。
// グローバル console は TTY だとオブジェクトに型別カラー（文字列の緑など）を付け、
// inspect.defaultOptions では抑止できないため、ここで colors:false で整形してから出す。
function gray(...args) {
  const text = args
    .map((a) => (typeof a === "string" ? a : inspect(a, { colors: false })))
    .join(" ");
  console.log(`\x1b[90m${text}\x1b[0m`);
}

async function callLlamafile(messages) {
  const res = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages,
      tools: TOOLS,
      temperature: 0.1,
      max_tokens: 1024,
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(`llamafile HTTP ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message;
}

async function handle(userText) {
  const messages = [SYSTEM_MESSAGE, { role: "user", content: userText }];

  for (let iter = 0; iter <= MAX_TOOL_ITERS; iter++) {
    let msg;
    try {
      msg = await callLlamafile(messages);
    } catch (e) {
      console.error("エラー:", e.message);
      return;
    }

    const calls = msg.tool_calls ?? [];
    if (calls.length && iter < MAX_TOOL_ITERS) {
      // 公式テンプレートに合わせ、assistant の tool_calls と tool ロールの結果を積む。
      messages.push(msg);
      for (const tc of calls) {
        let args = tc.function.arguments;
        if (typeof args === "string") {
          try { args = JSON.parse(args || "{}"); } catch { args = {}; }
        }
        const name = tc.function.name;
        const t0 = performance.now();
        const result = await runTool(name, args);
        gray(`tool: ${name}`);
        gray("引数:", args);
        gray("結果:", result);
        gray(`所要: ${(performance.now() - t0).toFixed(1)}ms`);
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    console.log(msg.content ?? "");
    return;
  }
}

// 追記専用の 1 行入力。Enter で resolve、Backspace で初期化、Ctrl-C で終了。
function prompt() {
  return new Promise((resolve) => {
    process.stdout.write("> ");
    let buf = "";
    const onData = (s) => {
      if (s === "\r" || s === "\n") {
        process.stdout.write("\n");
        process.stdin.off("data", onData);
        resolve(buf);
      } else if (s === "\x7f") {            // Backspace = 初期化
        buf = "";
        process.stdout.write("\n> ");
      } else if (s === "\x03") {            // Ctrl-C
        process.stdout.write("\n");
        process.exit(0);
      } else {
        const t = s.replace(/[\r\n]/g, ""); // ペーストの改行を除去 → 1 行化
        buf += t;
        process.stdout.write(t);
      }
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");
  console.log(`LFM2.5-230M (llamafile) — ${URL}`);
  console.log("Enter: 送信 / Backspace: 初期化 / Ctrl-C: 終了\n");
  while (true) {
    const text = (await prompt()).trim();
    if (!text) continue;
    await handle(text);
  }
}

main();
