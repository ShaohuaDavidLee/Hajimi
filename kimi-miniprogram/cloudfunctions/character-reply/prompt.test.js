'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const {
  assertDavid,
  buildMessages,
  countWords,
  fitReply,
  limitsFor,
  normalizeReply,
  parseModelJson
} = require('./prompt')

test('only david is allowed', () => {
  assert.doesNotThrow(() => assertDavid({ characterId: 'david' }))
  assert.throws(() => assertDavid({ characterId: 'goliath' }), /尚未接入/)
})

test('child and adult word limits match the family profiles', () => {
  assert.equal(limitsFor({ id: 'daughter' }).maxWords, 10)
  assert.equal(limitsFor({ id: 'son' }).maxWords, 18)
  assert.equal(limitsFor({ id: 'mom' }).maxWords, 28)
  assert.equal(limitsFor({ id: 'dad' }).maxWords, 34)
})

test('prompt includes story, learner, history and this-turn ASR', () => {
  const { messages, limits } = buildMessages({
    characterId: 'david',
    character: { enName: 'David', role: 'young shepherd', angle: 'I was afraid too' },
    story: { title: '大卫与歌利亚', ref: '撒母耳记上 17', summary: '年轻的大卫面对歌利亚。' },
    profile: { id: 'son', name: '哥哥', type: 'child', age: 10, level: 'A1-A2', interests: ['我的世界'] },
    history: [{ sender: 'character', en: 'What would your plan be?', zh: '你会怎么计划？' }],
    userText: 'I would use a trap'
  })
  assert.equal(limits.maxWords, 18)
  assert.match(messages[0].content, /at most 18 English words/)
  assert.match(messages[1].content, /年轻的大卫面对歌利亚/)
  assert.match(messages[1].content, /我的世界/)
  assert.match(messages[1].content, /I would use a trap/)
  assert.match(messages[1].content, /What would your plan be/)
})

test('parse json even when the model wraps a fence', () => {
  const data = parseModelJson('sure\n```json\n{"replyEn":"Hi?","replyZh":"嗨","replyHint":"I would..."}\n```')
  assert.equal(data.replyEn, 'Hi?')
})

test('fitReply keeps one question and respects the word cap', () => {
  const long = 'I have a very long brave plan for this giant fight and then I run away. What is your plan? What else?'
  const fitted = fitReply(long, 10, 'What do you like?')
  assert.ok(countWords(fitted) <= 10)
  assert.equal((fitted.match(/\?/g) || []).length, 1)
})

test('normalizeReply keeps going when the model returns plain English', () => {
  const reply = normalizeReply('I practiced with the sling. What is your first move?', { id: 'son' })
  assert.match(reply.replyEn, /practiced|move|plan/i)
  assert.ok(reply.replyZh)
  assert.ok(reply.replyHint)
})

test('normalizeReply clamps daughter replies and blocks unsafe text', () => {
  const ok = normalizeReply(JSON.stringify({
    replyEn: 'I was small, but I took one brave step toward Goliath after a long talk. What makes you feel brave today in this story?',
    replyZh: '我虽然小，但还是向前走了一步。什么让你觉得勇敢？',
    replyHint: 'I feel brave when...',
    speechRate: 0.82,
    safety: { ok: true, flags: [] }
  }), { id: 'daughter' })
  assert.ok(countWords(ok.replyEn) <= 10)
  assert.match(ok.replyEn, /\?$/)

  assert.throws(() => normalizeReply(JSON.stringify({
    replyEn: 'You must believe now. What do you say?',
    replyZh: '你必须信。你说什么？',
    replyHint: 'I believe...',
    speechRate: 1,
    safety: { ok: true, flags: [] }
  }), { id: 'dad' }), /安全/)
})
