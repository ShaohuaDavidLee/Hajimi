const storage = require('./services/storage')

const CLOUD_ENV_ID = 'cloud1-d4gudd3p6977a1ca6'
const BUILD_TAG = 'david-llm-78be'

App({
  globalData: {
    mode: 'cloud-asr',
    cloudEnvId: CLOUD_ENV_ID,
    buildTag: BUILD_TAG,
    cloudReady: false,
    familyId: 'family_local',
    activeProfileId: 'dad',
    featureFlags: {
      backend: true,
      typedInput: true
    }
  },

  onLaunch() {
    if (wx.cloud) {
      wx.cloud.init({
        env: CLOUD_ENV_ID,
        traceUser: true
      })
      this.globalData.cloudReady = true
    } else {
      console.error('当前微信基础库不支持云开发')
    }

    const bootstrap = storage.ensureBootstrap()
    this.globalData.activeProfileId = bootstrap.activeProfileId
    this.globalData.familyId = bootstrap.family.id
    console.info('[kimi] build', BUILD_TAG, 'env', CLOUD_ENV_ID)
  },

  setActiveProfile(profileId) {
    this.globalData.activeProfileId = profileId
    storage.setActiveProfile(profileId)
  }
})
