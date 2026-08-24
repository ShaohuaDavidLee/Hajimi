// ------------------------------------------------------------
// 大卫回合：英文转写 → LLM 文字回复 → 落库。失败回 Mock。
// 页面布局不走这里。密钥不进小程序。
// ------------------------------------------------------------

const storage = require('./storage')
const api = require('./api')
const conversation = require('./conversation')
const { stories } = require('../data/content')

const DAVID_ID = 'david'
const HISTORY_LIMIT = 8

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
  const fallback = () => conversation.addMockReply(threadId, profile.id)

  if (!character || character.id !== DAVID_ID) {
    return Promise.resolve(fallback())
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
      return api.llmService.generateCharacterReply(
        buildLlmPayload({ thread, profile, character, historyMessages, userText })
      )
    })
    .then((result) => conversation.addCharacterReply(threadId, {
      replyEn: result.replyEn,
      replyZh: result.replyZh,
      replyHint: result.replyHint,
      speechRate: result.speechRate,
      safety: result.safety,
      durationMs: result.durationMs,
      source: 'llm'
    }))
    .catch(() => fallback())
}

module.exports = { completeCharacterReply, buildHistory }
