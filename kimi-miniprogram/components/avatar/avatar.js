Component({
  properties: {
    kind: { type: String, value: 'member' },
    avatarKey: { type: String, value: 'dad' },
    size: { type: Number, value: 96 },
    selected: { type: Boolean, value: false }
  },

  data: {
    spritePath: '/assets/family-sprite.png',
    position: '0% 0%'
  },

  observers: {
    'kind,avatarKey': function (kind, avatarKey) {
      const positions = {
        dad: '0% 0%',
        mom: '100% 0%',
        son: '0% 100%',
        daughter: '100% 100%',
        david: '0% 0%',
        goliath: '100% 0%',
        saul: '0% 100%',
        moses: '100% 100%'
      }
      this.setData({
        spritePath: kind === 'character' ? '/assets/characters-sprite.png' : '/assets/family-sprite.png',
        position: positions[avatarKey] || '0% 0%'
      })
    }
  }
})
