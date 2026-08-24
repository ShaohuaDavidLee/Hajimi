const storage = require('../../services/storage')
const conversation = require('../../services/conversation')
const reply = require('../../services/reply')
const recorder = require('../../services/recorder')
const audio = require('../../services/audio')

function presentMessages(messages) {
  return (messages || []).map((message) => ({
    ...message,
    durationText: `${Math.max(1, Math.round(Number(message.audio && message.audio.durationMs || 0) / 1000))}s`
  }))
}

function getNavigationMetrics() {
  const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const statusBarHeight = Number(windowInfo.statusBarHeight || 20)
  let menuButton = null
  try {
    menuButton = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
  } catch (error) {
    menuButton = null
  }
  const menuTop = menuButton && menuButton.top > 0 ? menuButton.top : statusBarHeight + 6
  const menuHeight = menuButton && menuButton.height > 0 ? menuButton.height : 32
  const navBarHeight = menuHeight + Math.max(4, menuTop - statusBarHeight) * 2
  const navRight = menuButton && menuButton.left > 0
    ? Math.max(12, Number(windowInfo.windowWidth || 375) - menuButton.left + 8)
    : 16
  return { statusBarHeight, navBarHeight, navRight }
}

Page({
  data: {
    thread: null,
    profile: null,
    character: null,
    messages: [],
    showTranscript: true,
    showChinese: true,
    showHint: false,
    slow: false,
    recording: false,
    recordSeconds: 0,
    thinking: false,
    playingId: '',
    toast: '',
    statusBarHeight: 20,
    navBarHeight: 44,
    navRight: 16
  },

  onLoad(options) {
    const thread = storage.getThread(options.threadId)
    if (!thread) {
      wx.showToast({ title: '对讲不存在', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 700)
      return
    }
    const profile = conversation.findProfile(thread.profileId)
    const character = conversation.findCharacter(thread.characterId)
    conversation.markRead(thread.id)
    this.setData({
      ...getNavigationMetrics(),
      thread,
      profile,
      character,
      messages: presentMessages(storage.getMessages(thread.id))
    })
  },

  onUnload() {
    this.clearRecordTimer()
    audio.stop()
  },

  goBack() {
    wx.navigateBack()
  },

  toggleTranscript() {
    this.setData({ showTranscript: !this.data.showTranscript })
  },

  toggleChinese() {
    this.setData({ showChinese: !this.data.showChinese, showTranscript: true })
  },

  toggleHint() {
    this.setData({ showHint: !this.data.showHint })
  },

  toggleSlow() {
    this.setData({ slow: !this.data.slow })
    this.showToast(this.data.slow ? '已切换为 0.8 倍慢速' : '已恢复正常语速')
  },

  playMessage(event) {
    const messageId = event.currentTarget.dataset.id
    const message = this.data.messages.find((item) => item.id === messageId)
    if (!message) return
    if (!message.audio.src) {
      this.showToast('联网语音合成将在下一步接入；现在可看文字和翻译')
      return
    }
    this.setData({ playingId: messageId })
    audio.play(message.audio.src, this.data.slow ? 0.8 : 1).catch(() => this.showToast('这条语音暂时无法播放'))
    setTimeout(() => this.setData({ playingId: '' }), Math.min(message.audio.durationMs || 3000, 5000))
  },

  startRecord() {
    if (this.data.recording) return
    this.recordStartedAt = Date.now()
    recorder.start({
      onStart: () => {
        this.setData({ recording: true, recordSeconds: 0 })
        this.recordTimer = setInterval(() => this.setData({ recordSeconds: Math.floor((Date.now() - this.recordStartedAt) / 1000) }), 500)
      },
      onStop: (result) => {
        this.clearRecordTimer()
        const duration = result.duration || Date.now() - this.recordStartedAt
        this.setData({ recording: false })
        if (duration < 700) {
          this.showToast('时间有点短，再说一次吧')
          return
        }
        conversation.sendLearnerVoice(this.data.thread.id, result.tempFilePath, duration)
        this.setData({ messages: presentMessages(storage.getMessages(this.data.thread.id)), thinking: true })
        reply.completeCharacterReply(this.data.thread.id, this.data.profile.id)
          .then((message) => {
            this.setData({ messages: presentMessages(storage.getMessages(this.data.thread.id)), thinking: false })
            if (message && message.replySource === 'mock') {
              this.showToast(message.mockReason ? `备用回复 · ${message.mockReason}` : '大卫这次用了备用回复')
            }
          })
          .catch(() => {
            conversation.addMockReply(this.data.thread.id, this.data.profile.id)
            this.setData({ messages: presentMessages(storage.getMessages(this.data.thread.id)), thinking: false })
            this.showToast('大卫这次用了备用回复')
          })
      },
      onError: (error) => {
        this.clearRecordTimer()
        this.setData({ recording: false })
        this.handleRecordError(error)
      }
    }).catch(this.handleRecordError.bind(this))
  },

  stopRecord() {
    if (this.data.recording) recorder.stop()
  },

  handleRecordError(error) {
    if (error && error.denied) {
      wx.showModal({ title: '需要麦克风权限', content: '录音只会在你按住时开始。是否前往设置开启？', confirmText: '去设置', success: (res) => res.confirm && wx.openSetting() })
      return
    }
    this.showToast((error && error.errMsg) || '录音没有成功')
  },

  clearRecordTimer() {
    if (this.recordTimer) clearInterval(this.recordTimer)
    this.recordTimer = null
  },

  showToast(message) {
    this.setData({ toast: message })
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => this.setData({ toast: '' }), 2200)
  }
})
