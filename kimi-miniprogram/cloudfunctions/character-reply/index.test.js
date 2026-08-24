'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { main, handleReply } = require('./index')
const { chatCompletions, normalizeCompletionsUrl } = require('./openai')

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

test('handleReply returns strict json fields for david', async () => {
  const result = await handleReply(davidEvent(), {
    getConfig: () => ({ apiKey: 'test-key', baseUrl: 'https://example.test/v1', model: 'hunyuan-lite' }),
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

test('main does not call the model for other characters', async () => {
  const result = await main({ characterId: 'goliath', profile: { id: 'dad' } })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'UNSUPPORTED_CHARACTER')
})

test('missing key becomes CONFIG_REQUIRED without leaking secrets', async () => {
  const original = process.env.LLM_API_KEY
  const hunyuan = process.env.HUNYUAN_API_KEY
  delete process.env.LLM_API_KEY
  delete process.env.HUNYUAN_API_KEY
  try {
    const result = await main(davidEvent())
    assert.equal(result.ok, false)
    assert.equal(result.code, 'CONFIG_REQUIRED')
    assert.equal(result.message, '人物回复服务待配置')
    assert.equal(JSON.stringify(result).includes('sk-'), false)
  } finally {
    if (original !== undefined) process.env.LLM_API_KEY = original
    if (hunyuan !== undefined) process.env.HUNYUAN_API_KEY = hunyuan
  }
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
