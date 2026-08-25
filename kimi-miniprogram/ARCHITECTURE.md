# 架构

原生微信小程序。页面不持有密钥，服务通过 `services/api.js` 出云。

```
kimi-miniprogram/
  pages/talk|recommend|chat|mine   交互壳，不改布局接能力
  services/api.js                  云能力适配：ASR / LLM / 以后的 TTS
  services/conversation.js         本机线程与消息
  services/reply.js                大卫回合：英文 ASR → 小程序混元 → 云函数 → Mock
  services/david-prompt.js         大卫 prompt（小程序副本；云函数目录被打包忽略）
  data/content.js                  故事、人物、大卫开场
  data/profiles.js                 四位家庭成员与词数上限
  cloudfunctions/asr               录音转写后删除源文件
  cloudfunctions/character-reply   大卫 JSON 回复；默认扣成长计划 Token
  cloudbaserc.json                 云函数部署配置（无密钥）
```

依赖方向：页面 → 服务 → 云函数 / 本机存储。云函数不读本机数据。

人物语音仍是空音频。TTS 未接入。非大卫人物仍走 Mock。大卫文字优先 `wx.cloud.extend.AI`（`cloudbase`/`hy3`，失败再试 `hy3-preview` 与 `hunyuan-v3`），云函数同链兜底。

## 变更

- 2026-08-24：增加 `character-reply`，大卫文字回复走 LLM，失败回 Mock。
- 2026-08-25：改走小程序成长计划；云函数已部署。对讲页优先小程序端混元；模型名跟随微信文档改为 `hy3-preview`。
- 2026-08-25：大卫默认改为官方升级后的 `cloudbase`/`hy3`。
- 2026-08-25：LLM 接到本地新首页（「按住说」在最近对讲下方），不再用 GitHub 中间大按钮那份。
