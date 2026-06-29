# LFM2.5-230M ONNX WebGPU

## Chrome

### 設定

`chrome://flags/#enable-vulkan` を開き `Vulkan` と `chrome://flags/#enable-unsafe-webgpu` の両方を `Enabled` にする。
設定後、再起動。

### 起動

グラフィックボードと CPU の iGPU が共存している環境で、グラフィックボードが使われるようにするための起動コマンド。
ただし、ある時から、普通に起動しても、グラフィックボードの GPU が使われるようになった。
何が正解かははっきりしないが、グラフィックボードが使われていない時は試す価値あり。

```
VK_ICD_FILENAMES=$(ls /usr/share/vulkan/icd.d/nvidia*) google-chrome-stable
```

## Firefox

### 設定

`about:config` を開き `dom.webgpu.enabled` と `gfx.webrender.all` を検索し、両方を `true` にする。
設定後、再起動。

## プロンプト

```
次の式を計算してください。 12345679 * 9
```

```
次のURLの内容を取得して、説明して。 https://hono-ja.pages.dev/
```

```
次のURLの内容を取得して、日本語で説明して。 https://raw.githubusercontent.com/honojs/hono/main/README.md
```

翻訳はきつそう。中国語になる。

```
次のURLの内容を取得して、日本語で3つのタグを付けて。https://raw.githubusercontent.com/honojs/hono/main/README.md
```

タグ付はするものの、英語だったり、中国語だったり、日本語にはならない。

```
次の計算式の答えを教えて "12345679 * 9 =" , "11111 * 11111 ="
```

```
次のURLを取得し、計算結果をおしえて。 http://localhost:3000/questions.txt
```

## llamafile

```bash
./LFM2.5-230M.llamafile --server --jinja --port 8080 --path apps
```

```bash
node apps/term.js
```
