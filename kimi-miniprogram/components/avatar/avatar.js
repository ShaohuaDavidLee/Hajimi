Component({
  properties: {
    kind: { type: String, value: 'member' },
    avatarKey: { type: String, value: 'dad' },
    size: { type: Number, value: 96 },
    selected: { type: Boolean, value: false }
  },

  data: {
    spritePath: '/assets/family-sprite.jpg',
    quadrant: 'tl'
  },

  observers: {
    'kind,avatarKey': function (kind, avatarKey) {
      const quadrants = {
        dad: 'tl',
        mom: 'tr',
        son: 'bl',
        daughter: 'br',
        david: 'tl',
        goliath: 'tr',
        saul: 'bl',
        moses: 'br'
      }
      this.setData({
        spritePath: kind === 'character' ? '/assets/characters-sprite.jpg' : '/assets/family-sprite.jpg',
        quadrant: quadrants[avatarKey] || 'tl'
      })
    }
  }
})
