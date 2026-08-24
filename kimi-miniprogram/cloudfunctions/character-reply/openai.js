'use strict'

const https = require('https')
const { URL } = require('url')
const { serviceError } = require('./prompt')

// ------------------------------------------------------------
// OpenAI 兼容对话接口。默认指向混元。密钥只从调用方传入。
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
    const choice = body && body.choices && body.choices[0]
    const content = readContent(choice && choice.message)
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

module.exports = { chatCompletions, normalizeCompletionsUrl, readContent }
