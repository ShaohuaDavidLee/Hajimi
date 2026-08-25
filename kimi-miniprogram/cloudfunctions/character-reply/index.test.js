'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { main, handleReply, getLlmConfig } = require('./index')
const { chatCompletions, extractText, generateWithFallback, normalizeCompletionsUrl } = require('./llm')

const validJson = JSON.stringify({
  replyEn: 'I used the skill I had practiced. What is your plan?',
  replyZh: '我用了自己练过的技能。你会怎么计划？',
  replyHint: 'My plan is...',
  speechRate: 0.9,
  safety: { ok: true, flags: [] }
})

function davidEvent() {
  return {
    characterId: 'david',
    character: { id: 'david', enName: 'David', role: 'young shepherd', angle: 'I was afraid too' },
    story: { id: 'david_goliath', title: '大卫与歌利亚', ref: '撒母耳记上 17', summary: '年轻的大卫面对歌利亚。' },
    profile: { id: 'son', name: '哥哥', type: 'child', age: 10, level: 'A1-A2', interests: ['侦探'] },
    history: [{ sender: 'character', en: 'What would your plan be?' }],
    userText: 'I would hide and then attack'
  }
}

function fakeCloud(generateTextImpl) {
  return {
    ai() {
      return {
        createModel(provider) {
          return {
            generateText(payload) {
              return generateTextImpl(provider, payload)
            }
          }
        }
      }
    }
  }
}

test('completions url always ends with chat/completions', () => {
  assert.equal(
    normalizeCompletionsUrl('https://api.hunyuan.cloud.tencent.com/v1'),
    'https://api.hunyuan.cloud.tencent.com/v1/chat/completions'
  )
  assert.equal(
    normalizeCompletionsUrl('https://api.deepseek.com/v1/chat/completions'),
    'https://api.deepseek.com/v1/chat/completions'
  )
})

test('default config uses growth-plan cloudbase hy3 without an API key', () => {
  const originalProvider = process.env.LLM_PROVIDER
  const originalKey = process.env.LLM_API_KEY
  const originalHunyuan = process.env.HUNYUAN_API_KEY
  const originalModel = process.env.LLM_MODEL
  delete process.env.LLM_PROVIDER
  delete process.env.LLM_API_KEY
  delete process.env.HUNYUAN_API_KEY
  delete process.env.LLM_MODEL
  try {
    const config = getLlmConfig()
    assert.equal(config.mode, 'cloudbase')
    assert.equal(config.provider, 'cloudbase')
    assert.equal(config.model, 'hy3')
    assert.equal(config.apiKey, undefined)
  } finally {
    if (originalProvider !== undefined) process.env.LLM_PROVIDER = originalProvider
    if (originalKey !== undefined) process.env.LLM_API_KEY = originalKey
    if (originalHunyuan !== undefined) process.env.HUNYUAN_API_KEY = originalHunyuan
    if (originalModel !== undefined) process.env.LLM_MODEL = originalModel
  }
})

test('extractText understands CloudBase and OpenAI-shaped responses', () => {
  assert.equal(extractText({ text: '{"ok":true}' }), '{"ok":true}')
  assert.equal(extractText({ choices: [{ message: { content: '{"a":1}' } }] }), '{"a":1}')
  assert.equal(extractText({
    messages: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: '{"b":2}' }]
  }), '{"b":2}')
})

test('handleReply returns strict json fields for david', async () => {
  const result = await handleReply(davidEvent(), {
    getConfig: () => ({ mode: 'cloudbase', provider: 'hunyuan-v3', model: 'hy3' }),
    chatCompletions: async () => validJson
  })
  assert.equal(result.ok, true)
  assert.equal(result.source, 'llm')
  assert.ok(result.replyEn)
  assert.ok(result.replyZh)
  assert.ok(result.replyHint)
  assert.equal(typeof result.speechRate, 'number')
  assert.equal(result.safety.ok, true)
})

test('CloudBase hunyuan-v3 path generates david reply from result.text', async () => {
  const result = await handleReply(davidEvent(), {
    getConfig: () => ({ mode: 'cloudbase', provider: 'hunyuan-v3', model: 'hy3' }),
    cloud: fakeCloud(async () => ({ text: validJson }))
  })
  assert.equal(result.ok, true)
  assert.match(result.replyEn, /plan/i)
})

test('cloudbase failure retries sibling model then hunyuan-v3', async () => {
  const calls = []
  const text = await generateWithFallback({
    provider: 'cloudbase',
    model: 'hy3',
    messages: [],
    cloud: fakeCloud(async (provider, payload) => {
      calls.push(`${provider}:${payload.model}`)
      if (provider === 'cloudbase') throw Object.assign(new Error('quota'), { code: 'LLM_FAILED' })
      return { text: validJson }
    })
  })
  assert.deepEqual(calls.slice(0, 3), [
    'cloudbase:hy3',
    'cloudbase:hy3-preview',
    'hunyuan-v3:hy3'
  ])
  assert.equal(text, validJson)
})

test('main does not call the model for other characters', async () => {
  const result = await main({ characterId: 'goliath', profile: { id: 'dad' } })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'UNSUPPORTED_CHARACTER')
})

test('chatCompletions reads OpenAI-style message content', async () => {
  const content = await chatCompletions({
    apiKey: 'test-key',
    baseUrl: 'https://example.test/v1',
    model: 'hunyuan-lite',
    messages: [{ role: 'user', content: 'hi' }]
  }, async () => ({
    choices: [{ message: { content: '{"replyEn":"ok"}' } }]
  }))
  assert.equal(content, '{"replyEn":"ok"}')
})
