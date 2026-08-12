const { profiles } = require('../../data/profiles')
const conversation = require('../../services/conversation')

Page({
  data: {
    result: null,
    activeProfile: profiles[0],
    preparingId: ''
  },

  onLoad(options) {
    try {
      const result = JSON.parse(decodeURIComponent(options.payload || ''))
      const profileId = getApp().globalData.activeProfileId
      const activeProfile = profiles.find((profile) => profile.id === profileId) || profiles[0]
      const displayCharacters = (result.characters || []).map((character, index) => ({
        ...character,
        avatarKey: character.avatarKey || 'david',
        recommended: index === 0
      }))
      this.setData({ result: { ...result, characters: displayCharacters }, activeProfile })
    } catch (error) {
      wx.showToast({ title: '没有取得故事内容', icon: 'none' })
      setTimeout(() => wx.navigateBack(), 900)
    }
  },

  goBack() {
    wx.navigateBack()
  },

  chooseCharacter(event) {
    if (this.data.preparingId) return
    const characterId = event.currentTarget.dataset.id
    this.setData({ preparingId: characterId })
    setTimeout(() => {
      const thread = conversation.startThread({
        profileId: this.data.activeProfile.id,
        source: this.data.result.source,
        characterId,
        originalText: this.data.result.originalText
      })
      wx.redirectTo({ url: `/pages/chat/chat?threadId=${thread.id}` })
    }, 650)
  }
})
