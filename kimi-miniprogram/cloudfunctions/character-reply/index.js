'use strict'

const { assertDavid, buildMessages, normalizeReply, serviceError } = require('./prompt')
const { chatCompletions } = require('./openai')

// ------------------------------------------------------------
// 云函数入口：只为大卫生成文字回复。密钥只读环境变量。
// ------------------------------------------------------------

function readEnv(name) {
  return String(process.env[name] || '').trim()
}

function getLlmConfig() {
  const apiKey = readEnv('LLM_API_KEY') || readEnv('HUNYUAN_API_KEY')
  if (!apiKey) throw serviceError('CONFIG_REQUIRED', '云函数未配置 LLM_API_KEY')
  return {
    apiKey,
    baseUrl: readEnv('LLM_BASE_URL') || 'https://api.hunyuan.cloud.tencent.com/v1',
    model: readEnv('LLM_MODEL') || 'hunyuan-lite'
  }
}

function publicMessage(code) {
  if (code === 'CONFIG_REQUIRED') return '人物回复服务待配置'
  if (code === 'UNSUPPORTED_CHARACTER') return '当前人物尚未接入真实回复'
  if (code === 'SAFETY_BLOCKED') return '这次回复未通过安全检查'
  return '人物这次没想好'
}

async function handleReply(event, deps) {
  const payload = event || {}
  assertDavid(payload)
  const { limits, messages } = buildMessages(payload)
  const config = (deps && deps.getConfig) ? deps.getConfig() : getLlmConfig()
  const complete = (deps && deps.chatCompletions) || chatCompletions
  const raw = await complete({
    apiKey: config.apiKey,
    baseUrl: config.baseUrl,
    model: config.model,
    messages
  })
  const reply = normalizeReply(raw, payload.profile)
  console.info(`[character-reply] profile=${(payload.profile && payload.profile.id) || 'unknown'} words<=${limits.maxWords}`)
  return {
    ok: true,
    ...reply,
    source: 'llm'
  }
}

exports.main = async (event = {}) => {
  try {
    return await handleReply(event)
  } catch (error) {
    const code = error.code || 'LLM_FAILED'
    console.error(`[character-reply] ${code}`)
    return {
      ok: false,
      code,
      message: publicMessage(code)
    }
  }
}

module.exports.handleReply = handleReply
module.exports.getLlmConfig = getLlmConfig
