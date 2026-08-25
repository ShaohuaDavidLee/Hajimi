'use strict'

// ------------------------------------------------------------
// 大卫回复：组 prompt、解析 JSON、卡词数、安全兜底
// 小程序端 hunyuan-v3 与云函数共用同一套规则。
// ------------------------------------------------------------

const DAVID_ID = 'david'

const PROFILE_LIMITS = {
  dad: {
    maxWords: 34,
    speechRate: 1,
    fallbackQuestion: 'What would you try first?',
    style: 'adult-opinion'
  },
  mom: {
    maxWords: 28,
    speechRate: 0.94,
    fallbackQuestion: 'What would you say first?',
    style: 'adult-easy-start'
  },
  son: {
    maxWords: 18,
    speechRate: 0.9,
    fallbackQuestion: 'What is your plan?',
    style: 'child-game-detective'
  },
  daughter: {
    maxWords: 10,
    speechRate: 0.82,
    fallbackQuestion: 'What do you like?',
    style: 'child-short-slow'
  }
}

const DEFAULT_ADULT_LIMITS = {
  maxWords: 34,
  speechRate: 1,
  fallbackQuestion: 'What would you try first?',
  style: 'adult-easy-start'
}

const DEFAULT_CHILD_LIMITS = {
  maxWords: 18,
  speechRate: 0.9,
  fallbackQuestion: 'What would you do?',
  style: 'child-short-slow'
}

function serviceError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function limitsFor(profile) {
  const id = profile && profile.id
  if (id && PROFILE_LIMITS[id]) return PROFILE_LIMITS[id]
  if (profile && profile.type === 'child') return DEFAULT_CHILD_LIMITS
  return DEFAULT_ADULT_LIMITS
}

function countWords(text) {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length
}

function clampEnglish(text, maxWords) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean)
  if (words.length <= maxWords) return words.join(' ')
  const joined = words.slice(0, maxWords).join(' ')
  const sentence = joined.match(/^[\s\S]*[.!?]/)
  return (sentence ? sentence[0] : joined).trim()
}

function keepFirstQuestion(text) {
  const value = String(text || '').trim()
  const index = value.indexOf('?')
  if (index < 0) return value
  return value.slice(0, index + 1).trim()
}

function hasQuestion(text) {
  return String(text || '').includes('?')
}

function stripTrailingQuestions(text) {
  return String(text || '').replace(/[?]+/g, '.').replace(/\s+/g, ' ').trim()
}

function fitReply(replyEn, maxWords, fallbackQuestion) {
  const oneQuestion = keepFirstQuestion(replyEn)
  if (countWords(oneQuestion) <= maxWords && hasQuestion(oneQuestion)) {
    return oneQuestion
  }
  const reserved = countWords(fallbackQuestion)
  const bodyLimit = Math.max(3, maxWords - reserved)
  const body = stripTrailingQuestions(clampEnglish(oneQuestion, bodyLimit)).replace(/[.]+$/, '')
  return `${body} ${fallbackQuestion}`.trim()
}

function clip(value, max) {
  return String(value || '').trim().slice(0, max)
}

function assertDavid(event) {
  const characterId = (event && event.characterId) || (event && event.character && event.character.id)
  if (String(characterId || '') !== DAVID_ID) {
    throw serviceError('UNSUPPORTED_CHARACTER', '当前人物尚未接入真实回复')
  }
}

function buildHistoryText(history) {
  const turns = Array.isArray(history) ? history.slice(-8) : []
  if (!turns.length) return '(no previous turns)'
  return turns.map((turn, index) => {
    const who = turn && turn.sender === 'learner' ? 'learner' : 'character'
    const en = clip(turn && (turn.en || turn.transcriptEn), 300)
    const zh = clip(turn && (turn.zh || turn.transcriptZh), 180)
    return `${index + 1}. ${who}: ${en || '(empty)'}${zh ? ` / ${zh}` : ''}`
  }).join('\n')
}

function buildMessages(event) {
  const profile = (event && event.profile) || {}
  const character = (event && event.character) || {}
  const story = (event && event.story) || {}
  const limits = limitsFor(profile)
  const userText = clip(event && event.userText, 500)
  const speechUnclear = !userText

  const system = [
    'You help a family practice English with async voice messages.',
    'Role-play as David, a young shepherd in the story of David and Goliath.',
    'This is AI character acting, not the historical person and not Bible quotation.',
    'Never claim your words are original speech, scripture, or a real quote.',
    'Do not preach, convert, or debate religion. Talk about choices, courage, and practice.',
    'Stay inside the given story summary. Do not invent new plot facts.',
    'Do not glorify violence. If the fight is mentioned, focus on preparation and a brave choice.',
    'Each reply is one voice message. Ask exactly one question.',
    `replyEn must use at most ${limits.maxWords} English words.`,
    `Learner English level: ${profile.level || 'A2'}. Style: ${limits.style}.`,
    'replyZh is a short faithful Chinese meaning, not a new idea.',
    'replyHint is a 3-8 word English starter the learner can copy.',
    `speechRate should be ${limits.speechRate}.`,
    'Return ONLY one JSON object with keys: replyEn, replyZh, replyHint, speechRate, safety.',
    'safety is {"ok":true,"flags":[]} or {"ok":false,"flags":["reason"]}.',
    'Do not copy the example. Answer this turn.',
    'Example: {"replyEn":"I felt small too. What is your first small step?","replyZh":"我也觉得自己很小。你的第一个小步骤是什么？","replyHint":"My first step is...","speechRate":0.9,"safety":{"ok":true,"flags":[]}}'
  ].join(' ')

  const user = [
    `STORY_TITLE: ${clip(story.title, 80)}`,
    `STORY_REF: ${clip(story.ref, 80)}`,
    `STORY_SUMMARY: ${clip(story.summary, 400)}`,
    `CHARACTER: ${clip(character.enName || 'David', 40)} / ${clip(character.role, 80)} / ${clip(character.angle, 80)}`,
    `LEARNER: ${clip(profile.name, 20)} / type=${clip(profile.type, 16)} / age=${profile.age || 'adult'} / level=${clip(profile.level, 20)} / interests=${clip((profile.interests || []).join(', '), 80)}`,
    `MAX_WORDS: ${limits.maxWords}`,
    'RECENT_TURNS:',
    buildHistoryText(event && event.history),
    `THIS_TURN_ASR: ${userText || '(unclear speech)'}`,
    speechUnclear ? 'The learner spoke, but ASR was empty. Ask them to say one short English sentence, still in character.' : 'Connect to the story and to this ASR text.',
    'JSON now.'
  ].join('\n')

  return {
    limits,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  }
}

function parseModelJson(raw) {
  const text = String(raw || '').trim()
  if (!text) throw serviceError('INVALID_REPLY', '模型返回为空')
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = (fenced ? fenced[1] : text).trim()
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start < 0 || end <= start) throw serviceError('INVALID_REPLY', '模型未返回 JSON')
  let data
  try {
    data = JSON.parse(candidate.slice(start, end + 1))
  } catch (error) {
    throw serviceError('INVALID_REPLY', '模型 JSON 无法解析')
  }
  return data
}

function tryParseModelJson(raw) {
  try {
    return parseModelJson(raw)
  } catch (error) {
    return {}
  }
}

function englishFromPlain(raw) {
  const text = String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const sentences = text.match(/[A-Za-z][^.!?]{1,120}[.!?]/g)
  if (sentences && sentences.length) {
    return sentences.slice(0, 2).join(' ').trim()
  }
  return text.split(/\s+/).filter((word) => /[A-Za-z]/.test(word)).slice(0, 24).join(' ')
}

function asSafety(value) {
  if (!value || typeof value !== 'object') return { ok: true, flags: [] }
  const flags = Array.isArray(value.flags) ? value.flags.map((item) => String(item)).slice(0, 6) : []
  return { ok: value.ok !== false, flags }
}

function localSafetyFlags(replyEn, replyZh) {
  const text = `${replyEn} ${replyZh}`.toLowerCase()
  const flags = []
  if (/(kill yourself|suicide|色情|porn)/i.test(text)) flags.push('harm')
  if (/(you must believe|accept jesus|不信就|必须信)/i.test(text)) flags.push('religion-pressure')
  return flags
}

function normalizeSpeechRate(value, fallback) {
  const rate = Number(value)
  if (!Number.isFinite(rate)) return fallback
  if (rate < 0.75) return 0.75
  if (rate > 1.05) return 1.05
  return Math.round(rate * 100) / 100
}

function estimateDurationMs(replyEn, speechRate) {
  const words = Math.max(countWords(replyEn), 4)
  const seconds = Math.max(4, Math.round(words / (2.2 * (speechRate || 1))))
  return seconds * 1000
}

function normalizeReply(raw, profile) {
  const limits = limitsFor(profile)
  const data = tryParseModelJson(raw)
  let replyEnRaw = String(data.replyEn || data.english || data.content || data.text || '').trim()
  let replyZh = clip(data.replyZh || data.chinese, 120)
  let replyHint = clip(data.replyHint || data.hint, 60)
  if (!replyEnRaw) replyEnRaw = englishFromPlain(raw)
  if (!replyEnRaw) throw serviceError('INVALID_REPLY', '模型缺少必要字段')
  if (!replyZh) replyZh = '大卫用英语回了你一句。'
  if (!replyHint) replyHint = 'I would...'

  const safety = asSafety(data.safety)
  const extraFlags = localSafetyFlags(replyEnRaw, replyZh)
  if (extraFlags.length) {
    safety.ok = false
    safety.flags = extraFlags.concat(safety.flags || [])
  }
  if (!safety.ok) throw serviceError('SAFETY_BLOCKED', '这次回复未通过安全检查')

  const replyEn = fitReply(replyEnRaw, limits.maxWords, limits.fallbackQuestion)
  const speechRate = normalizeSpeechRate(data.speechRate, limits.speechRate)
  return {
    replyEn,
    replyZh,
    replyHint,
    speechRate,
    safety,
    durationMs: estimateDurationMs(replyEn, speechRate)
  }
}

module.exports = {
  DAVID_ID,
  PROFILE_LIMITS,
  assertDavid,
  buildMessages,
  countWords,
  fitReply,
  limitsFor,
  normalizeReply,
  parseModelJson,
  serviceError
}
