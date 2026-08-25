'use strict'

const https = require('https')
const { URL } = require('url')
const { serviceError } = require('./prompt')

// ------------------------------------------------------------
// 对话生成：默认吃小程序成长计划（CloudBase AI / hy3-preview）
// OpenAI 兼容口只在显式配置 LLM_API_KEY 时作为备用
// ------------------------------------------------------------

function normalizeCompletionsUrl(baseUrl) {
  const trimmed = String(baseUrl || '').trim().replace(/\/+$/, '')
  if (!trimmed) throw serviceError('CONFIG_REQUIRED', '未配置 LLM_BASE_URL')
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed
  return `${trimmed}/chat/completions`
}

function readContent(message) {
  if (!message) return ''
  if (typeof message.content === 'string') return message.content
  if (Array.isArray(message.content)) {
    return message.content.map((part) => {
      if (typeof part === 'string') return part
      return (part && (part.text || part.content)) || ''
    }).join('')
  }
  return String(message.content || '')
}

function extractText(result) {
  if (typeof result === 'string' && result.trim()) return result
  if (!result || typeof result !== 'object') {
    throw serviceError('INVALID_REPLY', '模型返回为空')
  }
  if (typeof result.text === 'string' && result.text.trim()) return result.text
  const nested = result.result && typeof result.result === 'object' ? result.result : result
  const choice = nested.choices && nested.choices[0]
  const content = readContent(choice && choice.message)
  if (content.trim()) return content
  const messages = nested.messages || result.messages
  if (Array.isArray(messages) && messages.length) {
    const last = messages[messages.length - 1]
    const lastContent = readContent(last)
    if (last && last.role === 'assistant' && lastContent.trim()) return lastContent
  }
  throw serviceError('INVALID_REPLY', '模型没有返回内容')
}

function getAi(cloud) {
  if (cloud && typeof cloud.ai === 'function') return cloud.ai()
  if (cloud && cloud.extend && cloud.extend.AI) return cloud.extend.AI
  throw serviceError('CONFIG_REQUIRED', '当前云函数 SDK 不支持 CloudBase AI')
}

function wrapModelError(error) {
  if (error && (error.code === 'INVALID_REPLY' || error.code === 'CONFIG_REQUIRED')) {
    return error
  }
  const raw = String((error && (error.code || error.statusCode)) || 'LLM_FAILED')
  const message = String((error && error.message) || '').slice(0, 240)
  const wrapped = serviceError('LLM_FAILED', message || '模型调用失败')
  wrapped.modelCode = raw
  return wrapped
}

function isRetryable(error) {
  const code = String((error && (error.modelCode || error.code || error.statusCode)) || '')
  const message = String((error && error.message) || '')
  return code === '429' || /429|Too Many Requests|并发/i.test(message)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function callModel(chatModel, model, messages) {
  const payload = { model, messages }
  if (typeof chatModel.generateText === 'function') {
    return Promise.resolve(chatModel.generateText(payload))
  }
  if (typeof chatModel.invoke === 'function') {
    return Promise.resolve(chatModel.invoke(payload))
  }
  return Promise.reject(serviceError('CONFIG_REQUIRED', '当前 CloudBase AI 接口不可用'))
}

function generateText({ cloud, provider, model, messages }) {
  return Promise.resolve().then(() => {
    const chatModel = getAi(cloud).createModel(provider)
    return callModel(chatModel, model, messages)
  }).then((result) => {
    if (result && result.error) throw wrapModelError(result.error)
    return extractText(result)
  }).catch((error) => {
    throw wrapModelError(error)
  })
}

function uniquePairs(pairs) {
  const seen = {}
  const out = []
  pairs.forEach((item) => {
    const key = `${item.provider}::${item.model}`
    if (seen[key]) return
    seen[key] = true
    out.push(item)
  })
  return out
}

function altModel(model) {
  return model === 'hy3' ? 'hy3-preview' : 'hy3'
}

function altProvider(provider) {
  return provider === 'hunyuan-v3' ? 'cloudbase' : 'hunyuan-v3'
}

function generateWithFallback(opts) {
  const chain = uniquePairs([
    { provider: opts.provider, model: opts.model },
    { provider: opts.provider, model: altModel(opts.model) },
    { provider: altProvider(opts.provider), model: opts.model },
    { provider: 'cloudbase', model: 'hy3-preview' },
    { provider: 'cloudbase', model: 'hy3' },
    { provider: 'hunyuan-v3', model: 'hy3-preview' },
    { provider: 'hunyuan-v3', model: 'hy3' }
  ])

  function attempt(index, retried) {
    if (index >= chain.length) {
      return Promise.reject(lastError || serviceError('LLM_FAILED', '模型调用失败'))
    }
    const current = chain[index]
    return generateText(Object.assign({}, opts, current)).then((text) => {
      console.info(`[character-reply] model ${current.provider}/${current.model}`)
      return text
    }).catch((error) => {
      lastError = error
      console.warn(`[character-reply] try ${current.provider}/${current.model} ${error && (error.modelCode || error.code)} ${String((error && error.message) || '').slice(0, 80)}`)
      if (!retried && isRetryable(error) && index === 0) {
        return sleep(3000).then(() => attempt(index, true))
      }
      return attempt(index + 1, false)
    })
  }

  let lastError
  return attempt(0, false)
}

function chatCompletions({ apiKey, baseUrl, model, messages, timeoutMs = 12000 }, requestFn) {
  if (!apiKey) throw serviceError('CONFIG_REQUIRED', '云函数未配置 LLM_API_KEY')
  const url = new URL(normalizeCompletionsUrl(baseUrl))
  const payload = JSON.stringify({
    model,
    messages,
    temperature: 0.7,
    max_tokens: 400
  })
  const send = requestFn || requestJson
  return send({
    url,
    apiKey,
    payload,
    timeoutMs
  }).then((body) => {
    const content = extractText(body)
    if (!String(content || '').trim()) {
      throw serviceError('INVALID_REPLY', '模型没有返回内容')
    }
    return content
  })
}

function requestJson({ url, apiKey, payload, timeoutMs }) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port || 443,
      path: `${url.pathname}${url.search}`,
      method: 'POST',
      timeout: timeoutMs,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      const chunks = []
      let size = 0
      res.on('data', (chunk) => {
        size += chunk.length
        if (size > 1024 * 1024) {
          req.destroy()
          reject(serviceError('LLM_FAILED', '模型响应过大'))
          return
        }
        chunks.push(chunk)
      })
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8')
        let body = {}
        try {
          body = raw ? JSON.parse(raw) : {}
        } catch (error) {
          reject(serviceError('LLM_FAILED', '模型响应不是 JSON'))
          return
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const err = serviceError('LLM_FAILED', '模型调用失败')
          err.statusCode = res.statusCode
          reject(err)
          return
        }
        resolve(body)
      })
    })
    req.on('timeout', () => {
      req.destroy()
      reject(serviceError('LLM_FAILED', '模型调用超时'))
    })
    req.on('error', () => {
      reject(serviceError('LLM_FAILED', '模型网络失败'))
    })
    req.write(payload)
    req.end()
  })
}

module.exports = {
  chatCompletions,
  extractText,
  generateText,
  generateWithFallback,
  normalizeCompletionsUrl,
  readContent
}
