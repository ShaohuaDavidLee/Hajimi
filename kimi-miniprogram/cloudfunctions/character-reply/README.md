# 大卫文字回复云函数

只为「大卫」生成下一句英语留言。不合成语音，不把密钥下发到小程序。

## 部署

1. 微信开发者工具中右键 `cloudfunctions/character-reply`。
2. 选择「上传并部署：云端安装依赖」。
3. 在云函数环境变量中配置：
   - `LLM_API_KEY`：混元 OpenAI 兼容密钥，或其它兼容服务的 Key。
   - `LLM_BASE_URL`：可选，默认 `https://api.hunyuan.cloud.tencent.com/v1`。
   - `LLM_MODEL`：可选，默认 `hunyuan-lite`。
4. 兼容别名：`HUNYUAN_API_KEY`。
5. 超时已设为 20 秒。若控制台仍显示 3 秒，请手动改为 20 秒，否则会超时并降级 Mock。审核中的小程序版本不要被这次上传覆盖。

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
