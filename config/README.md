# 配置示例

本目录只保存**无凭据的示例**，不保存运行时配置。

## 本地 HTTP API

把 [api-config.example.json](api-config.example.json) 复制到可执行文件（打包后的小梵桌宠.exe）所在目录，改名为 `api-config.json`，再按需修改：

```json
{
  "enabled": true,
  "host": "127.0.0.1",
  "port": 17827,
  "token": "",
  "allowInsecure": false
}
```

- 仅本机使用可以留空 `token`；设置为非本机地址（如 `0.0.0.0`）时必须填写足够长的随机 `token`。
- 环境变量 `XIAOFAN_API_*` 会覆盖文件配置，完整列表见 [.env.example](../.env.example) 与 [API 接口说明](../docs/API接口说明.txt)。
- 不要提交真实的 `api-config.json`；它已写入 `.gitignore`。

## AI 对话与人物设定

AI 接口的 Base URL、API Key、模型、温度、主动搭话与真实互动感开关通过应用界面「小梵的 AI 小窝 → 连接她的 AI」保存，位置是用户目录：

- Windows：`%APPDATA%\xiaofan-nocturne\llm.json`
- 聊天记录：同目录的 `chat-history.json`
- 人物设定：同目录的 `dialogue-profile.json`
- 界面偏好：同目录的 `preferences.json`

这些文件属于用户私人数据，不在源码目录中生成，也不要复制进仓库。`settings.cjs` 中的默认值为空字符串；没有 Key 时应用不会发起模型请求。
