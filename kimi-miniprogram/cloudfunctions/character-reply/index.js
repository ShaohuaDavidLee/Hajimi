'use strict'

const { assertDavid, buildMessages, normalizeReply, serviceError } = require('./prompt')
const { chatCompletions, generateWithFallback } = require('./llm')

// ------------------------------------------------------------
// 云函数入口：大卫文字回复默认走小程序成长计划 CloudBase AI
// ------------------------------------------------------------

let cloudReady = false

function readEnv(name) {
  return String(process.env[name] || '').trim()
}

function getLlmConfig() {
  const provider = readEnv('LLM_PROVIDER') || 'hunyuan-v3'
  const apiKey = readEnv('LLM_API_KEY') || readEnv('HUNYUAN_API_KEY')
  if (provider === 'openai') {
    if (!apiKey) throw serviceError('CONFIG_REQUIRED', '云函数未配置 LLM_API_KEY')
    return {
      mode: 'openai',
      apiKey,
      baseUrl: readEnv('LLM_BASE_URL') || 'https://api.hunyuan.cloud.tencent.com/v1',
      model: readEnv('LLM_MODEL') || 'hunyuan-lite'
    }
  }
  return {
    mode: 'cloudbase',
    provider,
    model: readEnv('LLM_MODEL') || 'hy3-preview'
  }
}

function loadCloud() {
  let cloud
  try {
    cloud = require('wx-server-sdk')
  } catch (error) {
    throw serviceError('CONFIG_REQUIRED', '云函数未安装 wx-server-sdk')
  }
  if (!cloudReady) {
    cloud.init({
      env: cloud.DYNAMIC_CURRENT_ENV,
      timeout: 60000
    })
    cloudReady = true
  }
  return cloud
}

function completeModel(config, messages, deps) {
  if (deps && deps.chatCompletions) {
    return deps.chatCompletions(Object.assign({}, config, { messages }))
  }
  if (config.mode === 'openai') {
    return chatCompletions({
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      messages
    })
  }
  return generateWithFallback({
    cloud: (deps && deps.cloud) || loadCloud(),
    provider: config.provider,
    model: config.model,
    messages
  })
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
  const raw = await completeModel(config, messages, deps)
  const reply = normalizeReply(raw, payload.profile)
  console.info(`[character-reply] profile=${(payload.profile && payload.profile.id) || 'unknown'} provider=${config.provider || config.mode} words<=${limits.maxWords}`)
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
    const detail = [error.modelCode, error.message].filter(Boolean).join(' ')
    console.error(`[character-reply] ${code} ${String(detail).slice(0, 240)}`)
    return {
      ok: false,
      code,
      message: publicMessage(code)
    }
  }
}

module.exports.handleReply = handleReply
module.exports.getLlmConfig = getLlmConfig
