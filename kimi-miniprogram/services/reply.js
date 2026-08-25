// ------------------------------------------------------------
// 大卫回合：英文转写 → 小程序端混元 → 落库。失败再试云函数，再失败回 Mock。
// 成长计划免费 Token 优先从微信小程序端扣除。
// ------------------------------------------------------------

const storage = require('./storage')
const api = require('./api')
const conversation = require('./conversation')
const davidPrompt = require('./david-prompt')
const { stories } = require('../data/content')

const DAVID_ID = 'david'
const HISTORY_LIMIT = 8

// 微信文档：hunyuan-v3 仅供体验，模型名 hy3-preview；旧文档仍写 hy3。
const CLIENT_MODELS = [
  { provider: 'cloudbase', model: 'hy3' },
  { provider: 'cloudbase', model: 'hy3-preview' },
  { provider: 'hunyuan-v3', model: 'hy3' },
  { provider: 'hunyuan-v3', model: 'hy3-preview' }
]

function buildHistory(messages) {
  return (messages || []).slice(-HISTORY_LIMIT).map((message) => ({
    sender: message.sender,
    en: message.transcriptEn || '',
    zh: message.transcriptZh || ''
  }))
}

function transcribeEnglish(filePath) {
  if (!filePath) return Promise.resolve('')
  return api.mediaService.upload(filePath)
    .then((uploaded) => api.mediaService.transcribe(uploaded.fileID, {
      language: 'en',
      localBytes: uploaded.size
    }))
    .then((result) => String(result.text || '').trim())
    .catch(() => '')
}

function readContent(content) {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (typeof part === 'string') return part
      return (part && (part.text || part.content)) || ''
    }).join('')
  }
  return ''
}

function extractModelText(raw) {
  if (typeof raw === 'string' && raw.trim()) return raw
  if (!raw || typeof raw !== 'object') return ''
  if (typeof raw.text === 'string' && raw.text.trim()) return raw.text
  const choice = raw.choices && raw.choices[0]
  const content = readContent(choice && choice.message && choice.message.content)
  if (content.trim()) return content
  if (raw.data) return extractModelText(raw.data)
  return ''
}

function describeFail(error) {
  const code = String((error && error.code) || '')
  const msg = String((error && (error.message || error.errMsg)) || '')
  const blob = `${code} ${msg}`
  if (/CLIENT_AI_UNAVAILABLE/.test(blob)) return '微信基础库需 3.15.1'
  if (/429|Too Many Requests|并发/.test(blob)) return '模型正忙，稍后再说'
  if (code === 'FUNCTION_NOT_DEPLOYED' || /尚未部署/.test(msg)) return '回复函数未部署'
  if (code === 'SAFETY_BLOCKED') return '这次回复被安全检查拦住'
  return '模型这次没连上'
}

function callGenerateText(chatModel, model, messages) {
  if (chatModel && typeof chatModel.generateText === 'function') {
    return Promise.resolve(chatModel.generateText({ model, messages }))
  }
  if (chatModel && typeof chatModel.invoke === 'function') {
    return Promise.resolve(chatModel.invoke({ model, messages }))
  }
  return Promise.reject(new Error('CLIENT_AI_NO_METHOD'))
}

function tryClientModel(ai, item, messages) {
  let chatModel
  try {
    chatModel = ai.createModel(item.provider)
  } catch (error) {
    return Promise.reject(error)
  }
  return callGenerateText(chatModel, item.model, messages).then((raw) => {
    const text = extractModelText(raw)
    if (!text) throw new Error('CLIENT_AI_EMPTY')
    return text
  })
}

function generateWithMiniProgramAI(payload) {
  const ai = wx.cloud && wx.cloud.extend && wx.cloud.extend.AI
  if (!ai || typeof ai.createModel !== 'function') {
    return Promise.reject(new Error('CLIENT_AI_UNAVAILABLE'))
  }
  const { messages } = davidPrompt.buildMessages(payload)

  function attempt(index) {
    if (index >= CLIENT_MODELS.length) {
      return Promise.reject(new Error('CLIENT_AI_ALL_FAILED'))
    }
    const item = CLIENT_MODELS[index]
    return tryClientModel(ai, item, messages).catch((error) => {
      console.warn('[david-reply] client', item.provider, item.model, error && (error.errMsg || error.message))
      return attempt(index + 1)
    })
  }

  return attempt(0).then((text) => {
    const reply = davidPrompt.normalizeReply(text, payload.profile)
    reply.source = 'llm'
    return reply
  })
}

function buildLlmPayload({ thread, profile, character, historyMessages, userText }) {
  const story = stories.find((item) => item.id === thread.source.id) || {}
  return {
    characterId: character.id,
    character: {
      id: character.id,
      name: character.name,
      enName: character.enName,
      role: character.role,
      angle: character.angle
    },
    story: {
      id: story.id || thread.source.id,
      title: thread.source.title,
      ref: thread.source.ref,
      summary: story.summary || ''
    },
    profile: {
      id: profile.id,
      name: profile.name,
      type: profile.type,
      age: profile.age || null,
      level: profile.level,
      interests: profile.interests || []
    },
    history: buildHistory(historyMessages),
    userText
  }
}

function completeCharacterReply(threadId, profileId) {
  const thread = storage.getThread(threadId)
  if (!thread) return Promise.reject(new Error('对讲不存在'))

  const profile = conversation.findProfile(profileId || thread.profileId)
  const character = conversation.findCharacter(thread.characterId)
  const fallback = (error) => {
    const message = conversation.addMockReply(threadId, profile.id)
    message.mockReason = describeFail(error)
    return message
  }

  if (!character || character.id !== DAVID_ID) {
    return Promise.resolve(fallback({ code: 'UNSUPPORTED_CHARACTER' }))
  }

  const messages = storage.getMessages(threadId)
  const lastLearner = [...messages].reverse().find((item) => item.sender === 'learner')
  const filePath = lastLearner && lastLearner.audio && lastLearner.audio.src

  return transcribeEnglish(filePath)
    .then((userText) => {
      if (lastLearner && userText) {
        storage.updateMessage(threadId, lastLearner.id, { transcriptEn: userText })
      }
      const historyMessages = lastLearner
        ? storage.getMessages(threadId).filter((item) => item.id !== lastLearner.id)
        : storage.getMessages(threadId)
      const payload = buildLlmPayload({ thread, profile, character, historyMessages, userText })
      return generateWithMiniProgramAI(payload)
        .catch((error) => {
          console.warn('[david-reply] client AI failed', error && (error.message || error.errMsg))
          return api.llmService.generateCharacterReply(payload)
        })
    })
    .then((result) => conversation.addCharacterReply(threadId, {
      replyEn: result.replyEn,
      replyZh: result.replyZh,
      replyHint: result.replyHint,
      speechRate: result.speechRate,
      safety: result.safety,
      durationMs: result.durationMs,
      source: result.source || 'llm'
    }))
    .catch((error) => {
      console.warn('[david-reply] mock fallback', error && error.code, error && error.message)
      return fallback(error)
    })
}

module.exports = { completeCharacterReply, buildHistory, extractModelText, describeFail }
