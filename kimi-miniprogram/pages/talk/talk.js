const { profiles } = require('../../data/profiles')
const { characters } = require('../../data/content')
const storage = require('../../services/storage')
const api = require('../../services/api')
const recorder = require('../../services/recorder')
const conversation = require('../../services/conversation')

const demoRecent = [
  { characterId: 'david', name: '大卫', avatarKey: 'david', unreadCount: 1, preview: '给你留了一条 0:12', timeText: '' },
  { characterId: 'moses', name: '摩西', avatarKey: 'moses', unreadCount: 0, preview: '上次聊到这里…', timeText: '2天前' },
  { characterId: 'saul', name: '扫罗', avatarKey: 'saul', unreadCount: 0, preview: '上次聊到这里…', timeText: '5天前' }
]

Page({
  data: {
    profiles,
    activeProfile: profiles[0],
    showProfiles: false,
    showTextInput: false,
    inputText: '我们刚读了大卫打败歌利亚的故事',
    processing: false,
    recording: false,
    recordSeconds: 0,
    toast: '',
    recent: demoRecent
  },

  onLoad() {
    this.recordTimer = null
    this.recordStartedAt = 0
  },

  onShow() {
    const app = getApp()
    const activeProfile = profiles.find((profile) => profile.id === app.globalData.activeProfileId) || profiles[0]
    this.setData({ activeProfile, recent: this.buildRecent(activeProfile.id) })
  },

  onUnload() {
    this.clearRecordTimer()
  },

  buildRecent(profileId) {
    const threads = storage.getThreads(profileId)
    if (!threads.length) return demoRecent
    return threads.slice(0, 6).map((thread) => {
      const character = characters.find((item) => item.id === thread.characterId) || characters[0]
      return {
        threadId: thread.id,
        characterId: character.id,
        name: character.name,
        avatarKey: character.avatarKey || 'david',
        unreadCount: thread.unreadCount || 0,
        preview: thread.unreadCount ? '给你留了一条新消息' : '继续上次的对讲',
        timeText: this.formatTime(thread.lastMessageAt)
      }
    })
  },

  formatTime(timestamp) {
    const minutes = Math.floor((Date.now() - timestamp) / 60000)
    if (minutes < 1) return '刚刚'
    if (minutes < 60) return `${minutes}分钟前`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}小时前`
    return `${Math.floor(hours / 24)}天前`
  },

  toggleProfiles() {
    this.setData({ showProfiles: !this.data.showProfiles })
  },

  closeProfiles() {
    this.setData({ showProfiles: false })
  },

  chooseProfile(event) {
    const profileId = event.currentTarget.dataset.id
    const activeProfile = profiles.find((profile) => profile.id === profileId)
    if (!activeProfile) return
    getApp().setActiveProfile(profileId)
    this.setData({
      activeProfile,
      showProfiles: false,
      recent: this.buildRecent(profileId)
    })
    this.showToast(`已切换为${activeProfile.name}`)
  },

  toggleTextInput() {
    this.setData({ showTextInput: !this.data.showTextInput })
  },

  onInput(event) {
    this.setData({ inputText: event.detail.value })
  },

  submitText() {
    const text = this.data.inputText.trim()
    if (!text) {
      this.showToast('告诉我一个人物或情节吧')
      return
    }
    this.resolveText(text)
  },

  resolveText(text) {
    if (this.data.processing) return
    this.setData({ processing: true, showTextInput: false })
    api.contentService.resolve(text).then((result) => {
      this.setData({ processing: false })
      if (result.status === 'need_more') {
        this.setData({ showTextInput: true })
        this.showToast(result.clarification)
        return
      }
      wx.navigateTo({
        url: `/pages/recommend/recommend?payload=${encodeURIComponent(JSON.stringify(result))}`
      })
    }).catch(() => {
      this.setData({ processing: false })
      this.showToast('刚才没听清，再试一次吧')
    })
  },

  startRecord() {
    if (this.data.processing || this.data.recording) return
    this.recordStartedAt = Date.now()
    recorder.start({
      onStart: () => {
        this.setData({ recording: true, recordSeconds: 0 })
        this.recordTimer = setInterval(() => {
          this.setData({ recordSeconds: Math.floor((Date.now() - this.recordStartedAt) / 1000) })
        }, 500)
      },
      onStop: (result) => {
        this.clearRecordTimer()
        const duration = result.duration || Date.now() - this.recordStartedAt
        this.setData({ recording: false })
        if (duration < 700) {
          this.showToast('时间有点短，再说一次吧')
          return
        }
        // 本地阶段尚未接 ASR，用默认测试文本跑通真实录音后的流程。
        this.resolveText('我们刚读了大卫打败歌利亚的故事')
      },
      onError: (error) => {
        this.clearRecordTimer()
        this.setData({ recording: false })
        if (error && error.denied) {
          wx.showModal({
            title: '需要麦克风权限',
            content: '录音只会在你按住按钮时开始。是否前往设置开启？',
            confirmText: '去设置',
            success: (res) => res.confirm && wx.openSetting()
          })
        } else {
          this.showToast((error && error.errMsg) || '录音没有成功')
        }
      }
    }).catch((error) => {
      if (error && error.denied) {
        wx.showModal({
          title: '需要麦克风权限',
          content: '录音只会在你按住按钮时开始。是否前往设置开启？',
          confirmText: '去设置',
          success: (res) => res.confirm && wx.openSetting()
        })
      } else {
        this.showToast('暂时无法开始录音')
      }
    })
  },

  stopRecord() {
    if (!this.data.recording) return
    recorder.stop()
  },

  clearRecordTimer() {
    if (this.recordTimer) clearInterval(this.recordTimer)
    this.recordTimer = null
  },

  openRecent(event) {
    const item = event.currentTarget.dataset.item
    if (item.threadId) {
      wx.navigateTo({ url: `/pages/chat/chat?threadId=${item.threadId}` })
      return
    }
    const result = {
      status: 'matched',
      originalText: '大卫和歌利亚',
      source: require('../../data/content').stories.find((story) => story.id === 'david_goliath'),
      characters: require('../../data/content').characters.filter((character) => ['david', 'goliath', 'saul'].includes(character.id))
    }
    wx.navigateTo({ url: `/pages/recommend/recommend?payload=${encodeURIComponent(JSON.stringify(result))}` })
  },

  goMine() {
    wx.switchTab({ url: '/pages/mine/mine' })
  },

  showToast(message) {
    this.setData({ toast: message })
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => this.setData({ toast: '' }), 2200)
  }
})
