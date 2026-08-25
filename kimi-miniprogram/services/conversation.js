const { profiles } = require('../data/profiles')
const { characters, davidOpenings } = require('../data/content')
const storage = require('./storage')

function findProfile(profileId) {
  return profiles.find((profile) => profile.id === profileId) || profiles[0]
}

function findCharacter(characterId) {
  return characters.find((character) => character.id === characterId) || characters.find((item) => item.id === 'david')
}

function buildOpening(profileId, characterId, source) {
  const profile = findProfile(profileId)
  const character = findCharacter(characterId)
  if (source.id === 'david_goliath' && character.id === 'david') {
    return davidOpenings[profile.id]
  }
  const shortChild = profile.type === 'child'
  return {
    en: shortChild
      ? `I am ${character.enName}. What would you do in this story?`
      : `People remember this part of my story. What choice would you make if you were there?`,
    zh: shortChild ? `我是${character.name}。在这个故事里，你会怎么做？` : '人们记得我故事中的这一段。如果你在那里，你会做出什么选择？',
    hint: shortChild ? 'I would...' : 'If I were there, I would...',
    duration: shortChild ? 8 : 14
  }
}

function startThread({ profileId, source, characterId, originalText }) {
  const now = Date.now()
  const thread = {
    id: storage.createId('thread'),
    familyId: 'family_local',
    profileId,
    characterId,
    source: {
      id: source.id,
      title: source.title,
      ref: source.ref,
      originalUtterance: originalText
    },
    unreadCount: 1,
    createdAt: now,
    lastMessageAt: now,
    syncVersion: 0
  }
  storage.upsertThread(thread)
  const opening = buildOpening(profileId, characterId, source)
  storage.setMessages(thread.id, [
    {
      id: storage.createId('message'),
      sender: 'character',
      type: 'voice',
      audio: { kind: 'mock', src: '', durationMs: opening.duration * 1000 },
      transcriptEn: opening.en,
      transcriptZh: opening.zh,
      suggestion: opening.hint,
      status: 'sent',
      createdAt: now
    }
  ])
  return thread
}

function markRead(threadId) {
  const thread = storage.getThread(threadId)
  if (!thread) return
  thread.unreadCount = 0
  storage.upsertThread(thread)
}

function sendLearnerVoice(threadId, filePath, durationMs) {
  const message = {
    id: storage.createId('message'),
    sender: 'learner',
    type: 'voice',
    audio: { kind: 'local', src: filePath, durationMs },
    transcriptEn: '',
    transcriptZh: '',
    suggestion: '',
    status: 'sent',
    createdAt: Date.now()
  }
  storage.addMessage(threadId, message)
  const thread = storage.getThread(threadId)
  if (thread) {
    thread.lastMessageAt = message.createdAt
    storage.upsertThread(thread)
  }
  return message
}

function addCharacterReply(threadId, payload) {
  const thread = storage.getThread(threadId)
  const profile = findProfile(thread && thread.profileId)
  const child = profile.type === 'child'
  const message = {
    id: storage.createId('message'),
    sender: 'character',
    type: 'voice',
    audio: {
      kind: 'mock',
      src: '',
      durationMs: Number(payload.durationMs) || (child ? 7000 : 12000)
    },
    transcriptEn: payload.replyEn,
    transcriptZh: payload.replyZh,
    suggestion: payload.replyHint,
    speechRate: payload.speechRate,
    safety: payload.safety || { ok: true, flags: [] },
    replySource: payload.source || 'llm',
    status: 'sent',
    createdAt: Date.now()
  }
  storage.addMessage(threadId, message)
  if (thread) {
    thread.lastMessageAt = message.createdAt
    storage.upsertThread(thread)
  }
  return message
}

function addMockReply(threadId, profileId) {
  const profile = findProfile(profileId)
  const child = profile.type === 'child'
  return addCharacterReply(threadId, {
    replyEn: child ? 'That is a smart plan. What would you do first?' : 'That sounds thoughtful. What would be the first small step in your plan?',
    replyZh: child ? '这个计划很聪明。你第一步会做什么？' : '听起来很有想法。你的计划里，第一个小步骤会是什么？',
    replyHint: child ? 'First, I would...' : 'My first step would be...',
    speechRate: profile.learning.speechRate,
    durationMs: child ? 7000 : 12000,
    source: 'mock'
  })
}

module.exports = {
  startThread,
  markRead,
  sendLearnerVoice,
  addCharacterReply,
  addMockReply,
  findCharacter,
  findProfile
}
