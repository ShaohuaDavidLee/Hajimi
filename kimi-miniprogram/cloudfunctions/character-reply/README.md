# 大卫文字回复云函数

只为「大卫」生成下一句英语留言。默认使用小程序成长计划里的 CloudBase AI 免费 Token，不把密钥下发到小程序。

## 部署

1. 确认云开发环境 `cloud1-d4gudd3p6977a1ca6` 已参加小程序成长计划，控制台 AI 页能看到免费 Token。
2. 微信开发者工具中右键 `cloudfunctions/character-reply`。
3. 选择「上传并部署：云端安装依赖」。当前环境已首次部署过该函数。
4. 超时改为 60 秒。审核中的小程序版本不要被这次上传覆盖。
5. 默认不需要 `LLM_API_KEY`。云函数用环境内的 `hunyuan-v3` + `hy3-preview`，失败再试 `hy3` 与 `cloudbase`。CLI 试调若返回 429，以微信小程序真机调用为准。

可选环境变量：

- `LLM_PROVIDER`：默认 `hunyuan-v3`。若已升级资源点套餐，可改为 `cloudbase`。
- `LLM_MODEL`：默认 `hy3-preview`。
- `LLM_API_KEY` / `LLM_BASE_URL`：仅当 `LLM_PROVIDER=openai` 时使用，作为成长计划之外的备用。

不要把密钥写入代码、日志或 GitHub。ASR 子用户不要复用到 LLM。

## 输入

小程序传入当前故事摘要、大卫设定、家庭成员、最近几轮对话、本轮英文 ASR 文本。

## 输出

成功时返回 JSON：`replyEn`、`replyZh`、`replyHint`、`speechRate`、`safety`。

失败时返回 `ok: false`。小程序必须降级到现有 Mock 回复，不能让用户卡死。

## 本地测试

```bash
node --test
```
