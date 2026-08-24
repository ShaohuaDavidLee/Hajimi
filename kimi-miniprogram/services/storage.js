const { profiles } = require('../data/profiles')

const KEYS = {
  bootstrap: 'kimi.bootstrap.v1',
  threads: 'kimi.threads.v1'
}

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

function ensureBootstrap() {
  let value = wx.getStorageSync(KEYS.bootstrap)
  if (!value || value.schemaVersion !== 1) {
    value = {
      schemaVersion: 1,
      installId: createId('device'),
      activeProfileId: 'dad',
      family: { id: 'family_local', serverId: null, name: '基米一家' },
      profiles
    }
    wx.setStorageSync(KEYS.bootstrap, value)
  }
  return value
}

function setActiveProfile(profileId) {
  const bootstrap = ensureBootstrap()
  bootstrap.activeProfileId = profileId
  wx.setStorageSync(KEYS.bootstrap, bootstrap)
}

function getThreads(profileId) {
  const threads = wx.getStorageSync(KEYS.threads) || []
  return threads.filter((thread) => !profileId || thread.profileId === profileId)
}

function getThread(threadId) {
  const threads = wx.getStorageSync(KEYS.threads) || []
  return threads.find((thread) => thread.id === threadId)
}

function upsertThread(thread) {
  const threads = wx.getStorageSync(KEYS.threads) || []
  const index = threads.findIndex((item) => item.id === thread.id)
  if (index >= 0) threads[index] = thread
  else threads.unshift(thread)
  wx.setStorageSync(KEYS.threads, threads)
  return thread
}

function getMessages(threadId) {
  return wx.getStorageSync(`kimi.messages.v1.${threadId}`) || []
}

function setMessages(threadId, messages) {
  wx.setStorageSync(`kimi.messages.v1.${threadId}`, messages)
}

function addMessage(threadId, message) {
  const messages = getMessages(threadId)
  messages.push(message)
  setMessages(threadId, messages)
  return message
}

function updateMessage(threadId, messageId, patch) {
  const messages = getMessages(threadId)
  const index = messages.findIndex((item) => item.id === messageId)
  if (index < 0) return null
  messages[index] = Object.assign({}, messages[index], patch)
  setMessages(threadId, messages)
  return messages[index]
}

function clearAll() {
  const threads = wx.getStorageSync(KEYS.threads) || []
  threads.forEach((thread) => wx.removeStorageSync(`kimi.messages.v1.${thread.id}`))
  wx.removeStorageSync(KEYS.threads)
  wx.removeStorageSync(KEYS.bootstrap)
  return ensureBootstrap()
}

module.exports = {
  KEYS,
  createId,
  ensureBootstrap,
  setActiveProfile,
  getThreads,
  getThread,
  upsertThread,
  getMessages,
  setMessages,
  addMessage,
  updateMessage,
  clearAll
}
