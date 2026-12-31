# 小梵桌宠 · 社区换装 MOD 与 AI 角色资料扩展指南

小梵桌宠 0.3.0 支持 **零改代码热加载换装皮肤（`skins/`）** 与 **自定义 AI 陪聊设定资料（`lore/`）**。只要把文件放进对应目录，重启桌宠即可自动识别生效。

---

## 一、5 分钟制作你的自定义换装皮肤（`skins/`）

### 1. 放置路径（任选其一）
- **便携版目录旁**：在 `小梵桌宠.exe` 同级目录新建 `skins/<皮肤ID>/`
- **用户数据目录**：`%APPDATA%\xiaofan-nocturne\skins\<皮肤ID>\`（开发版为 `xiaofan-pet-dev`）

> `<皮肤ID>` 仅支持小写字母、数字、`-` 与 `_`（例如 `maid_fan`、`winter_coat`），不可使用 `fan`。

### 2. 目录结构
```text
skins/
  my_custom_skin/
    skin.json          # 必填：皮肤名称、主题与动作映射表
    hit-masks.json     # 选填：64x64 透明像素点击穿透掩码（base64）
    clips/
      idle.webm        # 必填：待机循环动画（VP9 + yuva420p 透明通道）
      wave.webm        # 选填：挥手 / 互动
      entry.webm       # 选填：登场
      yawn.webm        # 选填：打哈欠
      sleep.webm       # 选填：睡觉循环
      wake.webm        # 选填：醒来
      walkLeft.webm    # 选填：向左走（与 walkRight 同时存在时自动启用漫步）
      walkRight.webm   # 选填：向右走
      toast.webm       # 选填：举杯碰杯
      smile.webm       # 选填：开心微笑
      heart.webm       # 选填：送心 / 祈愿
      singVocal.webm   # 选填：点歌台主唱循环（启用点歌台联动）
      singKeys.webm    # 选填：点歌台乐器循环（如键盘/竖琴）
      musicSway.webm   # 选填：听歌跟拍轻摇循环
```

### 3. `skin.json` 最小示例
```json
{
  "id": "my_custom_skin",
  "name": "冬日围巾·小梵",
  "status": "ready",
  "theme": "default",
  "clips": {
    "idle": "idle.webm",
    "wave": "wave.webm",
    "sleep": "sleep.webm",
    "singVocal": "singVocal.webm"
  }
}
```

- `theme` 可选 `"default"`（黑粉气泡）或 `"goddess"`（淡金圣洁气泡 + 金色圣光光环）。
- **视频规格建议**：`768×768`、24 fps、VP9 透明通道（`ffmpeg -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -crf 23 -b:v 0`），脚底锚点对齐画布纵向 `y ≈ 695`。
- 缺少某个动作时，菜单会自动隐藏该动作，点歌台会自动回退到 `singVocal` → `musicSway` → `idle`，绝不会崩溃或黑屏。

---

## 二、自定义 AI 陪聊扩展资料（`lore/`）

想让接入了本地 Ollama 或自有 API 的 AI 小梵记住更多同人故事、你的专属昵称或近期约定？

1. 右键小梵 → **💬 和小梵聊天（AI）** → 点左上角 `⚙` → 点 **「打开扩展资料目录」**。
2. 将任意 `.txt` 或 `.md` 文本（UTF-8 编码）放入该目录（总读取上限 16,000 字，按文件名排序拼接）。
3. 无需重启，下一次发送消息时小梵就会自动结合内置角色档案与你的扩展资料进行扮演，并在合适时机输出 `[ACT:动作key]` 联动桌面动画。

---

## 三、二创合规提醒

- 制作与分享社区皮肤请使用**原创绘制或已获授权素材**，勿直接拆包、提取或再分发《酒鬼女神的酒诡》官方游戏原图、原声语音与官方 BGM（请遵守 Alliance Arts 官方二次创作指南）。
- 请勿在分享包内附带个人 API 密钥、私密聊天记录或受版权保护的商业歌曲音频。
