const storage = require('./services/storage')

App({
  globalData: {
    mode: 'mock',
    familyId: 'family_local',
    activeProfileId: 'dad',
    featureFlags: {
      backend: false,
      typedInput: true
    }
  },

  onLaunch() {
    const bootstrap = storage.ensureBootstrap()
    this.globalData.activeProfileId = bootstrap.activeProfileId
    this.globalData.familyId = bootstrap.family.id
  },

  setActiveProfile(profileId) {
    this.globalData.activeProfileId = profileId
    storage.setActiveProfile(profileId)
  }
})
