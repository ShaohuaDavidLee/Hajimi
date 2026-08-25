const { profiles } = require('../../data/profiles')
const storage = require('../../services/storage')

Page({
  data: {
    profiles,
    activeProfile: profiles[0],
    buildTag: '',
    toast: ''
  },

  onShow() {
    const app = getApp()
    const profileId = app.globalData.activeProfileId
    this.setData({
      activeProfile: profiles.find((profile) => profile.id === profileId) || profiles[0],
      buildTag: app.globalData.buildTag || ''
    })
  },

  chooseProfile(event) {
    const profile = profiles.find((item) => item.id === event.currentTarget.dataset.id)
    if (!profile) return
    getApp().setActiveProfile(profile.id)
    this.setData({ activeProfile: profile })
    this.showToast(`本机默认身份已设为${profile.name}`)
  },

  inviteFamily() {
    wx.showModal({
      title: '邀请另一个微信加入',
      content: '真实家庭邀请码会在接入微信登录与服务端后启用。当前本地版的四个学习档案已可使用。',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  showPrivacy() {
    wx.showModal({
      title: '儿童与隐私',
      content: '录音只在按住时开始。为转成文字，音频会短时上传至腾讯云，识别完成或失败后会自动删除。对话文字目前仅保存在本机，可在“对话记录与删除”中清除。',
      showCancel: false,
      confirmText: '知道了'
    })
  },

  showDifficulty() {
    wx.showModal({
      title: `${this.data.activeProfile.name}的英语难度`,
      content: `${this.data.activeProfile.difficulty} · ${this.data.activeProfile.level}\n语速 ${this.data.activeProfile.learning.speechRate} 倍 · 每条最多约 ${this.data.activeProfile.learning.maxWords} 个词`,
      showCancel: false,
      confirmText: '知道了'
    })
  },

  clearData() {
    wx.showModal({
      title: '删除本机对话记录？',
      content: '这会删除本机的家庭档案选择和所有对话记录，暂时无法恢复。',
      confirmText: '删除',
      confirmColor: '#ef6247',
      success: (res) => {
        if (!res.confirm) return
        const bootstrap = storage.clearAll()
        getApp().globalData.activeProfileId = bootstrap.activeProfileId
        this.setData({ activeProfile: profiles[0] })
        this.showToast('本机记录已删除')
      }
    })
  },

  showToast(message) {
    this.setData({ toast: message })
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => this.setData({ toast: '' }), 2200)
  }
})
