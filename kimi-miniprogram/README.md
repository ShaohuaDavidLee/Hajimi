# 基米英语对讲机｜原生微信小程序 MVP

这是从交互原型落地的第一版原生微信小程序工程，目标是先让家庭在真机上跑通：

> 切换成员 → 说/输入读过的内容 → 找到故事人物 → 人物先留言 → 录音回复 → 下次打开仍能看到对话。

## 当前已经实现

- 2 个微信 + 1 个家庭 + 4 个学习档案的数据模型（本地阶段先展示四档案）。
- 爸爸、妈妈、10 岁哥哥、7 岁妹妹快速切换和本机默认身份。
- 10 个《圣经》故事、21 位人物的本地检索种子。
- 文字输入的真实本地故事识别。
- 首页真实录音、云存储短时上传和腾讯云一句话识别（ASR）链路；识别后会自动删除云端录音。
- 人物推荐及来源/AI 演绎说明。
- 大卫对四位成员分别使用不同难度、兴趣和问题的开场。
- `RecorderManager` 真机录音、`InnerAudioContext` 本地语音播放。
- 文字、翻译、慢速和回复提示。
- 对话线程和消息本地保存，重开后可继续。
- 服务适配层，后续可以不改页面地接入微信登录、家庭同步、ASR、TTS 和 LLM。
- 大卫的后续文字回复走 `character-reply` 云函数（LLM）；失败时降级为原来的 Mock。其它人物仍是 Mock。

## 导入

微信开发者工具打开的是**本机文件夹**，不会自动跟着 GitHub 分支走。要测大卫 LLM，必须先让这个文件夹停在 PR 分支 `cursor/david-llm-reply-78be`。

已有仓库时：

```bash
git fetch origin
git checkout cursor/david-llm-reply-78be
git pull origin cursor/david-llm-reply-78be
```

然后：

1. 打开微信开发者工具。已导入过就点「编译」；否则选「导入项目」，目录选本文件所在的 `kimi-miniprogram`（不要选仓库根目录 `Hajimi`）。
2. 手机微信里的「体验版 / 审核中」是 `0.1.0-alpha.2`，不是这个分支。要用开发者工具的「预览」扫码。
3. 详情 → 本地设置 → 调试基础库选 `3.15.1` 或更高。
4. 确认左上角云环境为 `cloud1-d4gudd3p6977a1ca6`。
5. 打开「我的」页，底部应出现 `开发代码 david-llm-78be`。没有这行，就是旧包或没切到分支。
6. 控制台应有 `[kimi] build david-llm-78be`。

## 部署真实语音识别

1. 在腾讯云控制台开通“语音识别”。
2. 在微信开发者工具左侧找到 `cloudfunctions/asr`，右键选择“上传并部署：云端安装依赖”。
3. 云函数优先使用环境变量中的专用 ASR 子用户凭证；未配置时才回退到 CloudBase 内置的短期凭证。
4. 专用子用户只授予 `SentenceRecognition` 权限，密钥仅保存在云函数环境变量 `ASR_SECRET_ID`、`ASR_SECRET_KEY` 中，不得写入代码或提交到 GitHub。旧变量名 `TENCENT_SECRET_ID`、`TENCENT_SECRET_KEY` 仍兼容。
5. 用真机长按首页按钮，说“我们刚读了大卫和歌利亚”，确认转写后进入人物推荐页。

如果云函数未部署或密钥未配置，小程序会明确提示，并允许选择“继续演示”或“改用打字”。

## 部署大卫的真实文字回复

默认走小程序成长计划里的 CloudBase AI（优先 `hunyuan-v3` + `hy3-preview`），扣环境免费 Token，**不必再配 `LLM_API_KEY`**。

1. 确认云开发环境 `cloud1-d4gudd3p6977a1ca6` 已参加成长计划，控制台 AI 页能看到额度。
2. 微信开发者工具中右键 `cloudfunctions/character-reply`，选择“上传并部署：云端安装依赖”。当前环境 `cloud1-d4gudd3p6977a1ca6` 已用 CLI 部署过该函数；代码更新后仍需再上传一次。
3. 云函数超时改为 60 秒。
4. 审核中的版本不要被这次上传覆盖。用**本仓库开发版真机预览**验证大卫连续 3 轮非固定回复；审核中的 `0.1.0-alpha.2` 仍是本地 Mock，不会调模型。CLI `tcb fn invoke` 可能因混元公共池返回 429，以真机小程序调用为准。
5. 未部署或调用失败时，对话页仍使用原来的 Mock 回复，用户不会卡死。

若已升级资源点套餐，可设 `LLM_PROVIDER=cloudbase`。只有明确走外部模型时才需要 `LLM_PROVIDER=openai` 和 `LLM_API_KEY`。

本地可运行：`cd cloudfunctions/character-reply && node --test`

## 当前 Mock 边界

- 大卫的**文字**回复已接 LLM；人物**语音**仍未合成，气泡可看英文、中文和回复提示。
- 歌利亚、扫罗等其它人物的后续回复仍是本地固定文案。
- 用户自己录制的语音可以本地播放。
- 两部手机之间尚未同步；四个学习档案和对话只保存在当前手机。
- “邀请另一个微信”目前只显示说明。

## 下一阶段服务端接口

页面只通过 `services/api.js` 调用能力，后续实现：

- `authService.login(code)`
- `familyService.create/join/getProfiles`
- `contentService.resolve(text, profileId)`
- `conversationService.list/start/getMessages/send`
- `llmService.generateCharacterReply`（已接大卫，其它人物仍降级 Mock）
- `mediaService.tts`

密钥、AppSecret、ASR/TTS/LLM 凭证不得放在小程序代码中。

## 上线前必须复核

- 小程序后台的用户隐私保护指引及麦克风用途。
- 2026 年微信对隐私授权流程及 `requiredPrivateInfos` 的最新要求。
- 未成年人、宗教内容、小程序类目和审核规则。
- 使用具体《圣经》译本全文前的版权授权；MVP 仅内置摘要与人物事实。
