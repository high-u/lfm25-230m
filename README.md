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
