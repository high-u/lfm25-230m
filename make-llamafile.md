# LFM2.5-230M を llamafile で動かす

[mozilla-ai/llamafile](https://github.com/mozilla-ai/llamafile) を使って
[LiquidAI/LFM2.5-230M-GGUF](https://huggingface.co/LiquidAI/LFM2.5-230M-GGUF) をローカルで実行する手順。

- llamafile: **v0.10.3**（同梱の llama.cpp が `lfm2` アーキテクチャに対応済み）
- モデル: **LFM2.5-230M Q8_0**（230M クラスは低ビット量子化の劣化が出やすいため Q8_0 / Q6_K 推奨）
- CPU のみで動作確認済み（Linux）

## 構成

リポジトリのルート直下に配置する。

```
.
├── llamafile               # v0.10.3 バイナリ（実行権限付与済）
├── zipalign                # 単一ファイル化に使うツール（v0.10.3）
├── LFM2.5-230M-Q8_0.gguf   # モデル
├── .args                   # 単一ファイルに埋め込むデフォルト引数
├── LFM2.5-230M.llamafile   # 単一ファイル版（バイナリ + GGUF + .args）
└── make-llamafile.md       # このドキュメント
```

## セットアップ手順

### 1. llamafile バイナリを取得

```sh
curl -L -o llamafile \
  https://github.com/mozilla-ai/llamafile/releases/download/0.10.3/llamafile-0.10.3
chmod +x llamafile
./llamafile --version   # => llamafile v0.10.3
```

### 2. GGUF モデルを取得

[モデルページ](https://huggingface.co/LiquidAI/LFM2.5-230M-GGUF)から量子化を1つ選んでダウンロード。

```sh
curl -L -o LFM2.5-230M-Q8_0.gguf \
  https://huggingface.co/LiquidAI/LFM2.5-230M-GGUF/resolve/main/LFM2.5-230M-Q8_0.gguf
```

主な量子化（参考サイズ）: Q4_K_M 153MB / Q5_K_M 172MB / Q6_K 191MB / **Q8_0 247MB** / F16 462MB

### 3. 動作確認（単発プロンプト）

```sh
./llamafile -m LFM2.5-230M-Q8_0.gguf --cli -p 'Write a short story about llamas'
```

`unknown model architecture` が出ず、応答が生成されれば成功。

## 起動方法（llamafile v0.10.x のモード）

| コマンド | 動作 |
|---|---|
| `./llamafile -m LFM2.5-230M-Q8_0.gguf` | デフォルト = TUIチャット + HTTPサーバ同時起動 |
| `./llamafile -m LFM2.5-230M-Q8_0.gguf --server --port 8080` | HTTPサーバのみ（OpenAI互換API） |
| `./llamafile -m LFM2.5-230M-Q8_0.gguf --chat` | ターミナルチャットのみ |
| `./llamafile -m LFM2.5-230M-Q8_0.gguf --cli -p '...'` | 単発プロンプト/応答 |

### チャットUI

```sh
./llamafile -m LFM2.5-230M-Q8_0.gguf --chat
```

対話形式で実行。チャット内コマンドは `/help` で確認できる。
（デフォルトモードでも TUI チャットは起動し、同時に下記サーバも立ち上がる）

### HTTP API サーバ（OpenAI 互換）

```sh
./llamafile -m LFM2.5-230M-Q8_0.gguf --server --port 8080
# Web UI / API: http://localhost:8080
# 他マシンからも繋ぐ場合: --host 0.0.0.0 を追加
```

OpenAI 互換エンドポイントへのリクエスト例:

```sh
curl http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "LFM2.5-230M",
    "messages": [{"role": "user", "content": "こんにちは"}]
  }'
```

## よく使うオプション

- `-c, --ctx-size N` : コンテキスト長（0 = モデル既定値）
- `-n, --predict N` : 生成トークン数（-1 = 無制限）
- `-t, --threads N` : CPU スレッド数
- `--gpu MODE` : GPU バックエンド（auto / nvidia / amd / apple / disable）
- `-ngl N` : GPU にオフロードするレイヤ数
- `--jinja` : エージェント系フレームワーク向けにチャットテンプレートを Jinja で適用

各モードの詳細ヘルプ:

```sh
./llamafile --server --help
./llamafile --chat --help
./llamafile --cli --help
```

## GPU / CPU の切り替え

`--gpu` の既定値は `auto` のため、対応GPUがあると**自動でGPUが使われる**（CPU実行より高速）。
CPU のみで動かしたい場合は明示的に無効化する。制御方法は2通り。

### 方法1: 実行時オプションで制御（既存ファイルのまま）

```sh
./llamafile -m LFM2.5-230M-Q8_0.gguf --gpu disable   # CPUのみ
./LFM2.5-230M.llamafile --gpu disable                # 単一ファイルでも同様
```

- `--gpu disable` … GPUを使わない（CPUのみ）
- `--gpu auto`（既定）/ `nvidia` / `amd` / `apple` … GPUを使う
- `-ngl 0` … 全レイヤをCPUに置く（実質CPUのみ）／ `-ngl 999` … 全レイヤGPU

### 方法2: 単一ファイル作成時に既定値として埋め込む

`.args` に書いておくと、以後オプション不要で常にその設定になる（下記は常にCPU固定の例）。

```
-m
/zip/LFM2.5-230M-Q8_0.gguf
--gpu
disable
...
```

変更後は単一ファイルを作り直す（再 `zipalign`）。`...` は残すこと（実行時の追加引数用）。
なお実行時オプションは `.args` の既定値より優先されるため、CPU固定で埋め込んでも `--gpu nvidia` で一時的に上書きできる。

## 単一ファイル化（1ファイルにまとめる）

llamafile はバイナリ・GGUF・デフォルト引数を1つの実行ファイルにまとめられる。
作成した単一ファイルはどのOS（macOS / Windows / Linux, x86-64 / ARM64）にコピーしてもそのまま動く（Cosmopolitan の APE 形式）。

### 1. zipalign を取得

リリースに同梱の `zipalign` を使う（通常の zip では mmap できないため専用ツールが必要）。

```sh
curl -L -o zipalign \
  https://github.com/mozilla-ai/llamafile/releases/download/0.10.3/zipalign-0.10.3
chmod +x zipalign
```

### 2. `.args`（デフォルト起動引数）を作成

1行1引数。バンドル内のファイルは `/zip/` プレフィックスで参照する。
`...` は実行時にユーザーが渡した追加引数で置換される。

> `.args` は **`zipalign` 実行時に単一ファイル内へ埋め込まれる**ためのファイル。
> 作成後は単一ファイル内部（`/zip/.args`）が読まれるので、**実行時にディスク上の `.args` は不要**（消してよい）。
> 外部 GGUF + `-m` 方式では `.args` は使わない。

```
-m
/zip/LFM2.5-230M-Q8_0.gguf
...
```

### 3. バイナリに GGUF と `.args` を追記

```sh
cp llamafile LFM2.5-230M.llamafile
./zipalign -j0 LFM2.5-230M.llamafile LFM2.5-230M-Q8_0.gguf .args
chmod +x LFM2.5-230M.llamafile
```

### 4. 起動（`-m` 不要）

`.args` にモデルパスを埋め込んでいるため、引数なしで起動できる。
`...` のおかげで追加オプションもそのまま渡せる。

```sh
./LFM2.5-230M.llamafile                       # デフォルト（TUIチャット + サーバ）
./LFM2.5-230M.llamafile --server --port 8080  # APIサーバ
./LFM2.5-230M.llamafile --chat                # チャットUI
./LFM2.5-230M.llamafile --cli -p '...'        # 単発プロンプト
```

> Windows は単一 .exe が 4GB までという制約あり。それ以上のモデルは外部 GGUF 方式（`-m`）にする。LFM2.5-230M は問題なし。

## コラム: CPU実行の速度差

この環境（AMD Ryzen 5 9600X / Zen 5）での実測:

| 実行系 | TG（トークン生成） |
|---|---|
| 素の llama.cpp | 約 300 t/s |
| llamafile | 約 150 t/s |

同一CPU・GPU不使用で、llamafile は素の llama.cpp の約半分だった。

考えられる背景（※速度差の原因は特定していない）:

- このCPUは AVX-512 / VNNI / BF16 に対応している（`/proc/cpuinfo` で確認済み）。
- llama.cpp は AVX-512・VNNI のコード経路を持つ。ビルド方法やCPU検出次第でそれが使われる。
- llamafile は「1ファイルでどのOS / x86-64・ARM64 でも動く」portable バイナリ（Cosmopolitan APE）で、実行時にCPU機能を検出してコード経路を選ぶ方式。

どのISA経路が実際に使われたか、速度差の主因がISAか他の要因（スレッド数・カーネル実装など）かは未検証。

## メモ

- 日本語で使う場合、LFM2.5-230M は出力言語が揺れやすい。日本語指示を先頭に置き、記号や補助指示は末尾に、会話的なメタ指示を混ぜないと安定しやすい。
- 230M と小型なので CPU のみでも軽快に動作する。

## 参考リンク

- llamafile: https://github.com/mozilla-ai/llamafile
- ドキュメント: https://docs.mozilla.ai/llamafile
- モデル: https://huggingface.co/LiquidAI/LFM2.5-230M-GGUF
