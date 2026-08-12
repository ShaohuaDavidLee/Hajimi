const content = require('./content')
const conversation = require('./conversation')

// 页面只依赖此适配层。接入服务端后替换实现，不改页面。
module.exports = {
  mode: 'mock',
  contentService: {
    resolve: content.resolveSource
  },
  conversationService: conversation,
  authService: {
    login() {
      return Promise.resolve({ mode: 'local', familyId: 'family_local' })
    }
  },
  mediaService: {
    upload() {
      return Promise.reject(new Error('MVP 本地版暂未接入上传服务'))
    },
    transcribe() {
      return Promise.reject(new Error('MVP 本地版暂未接入语音识别服务'))
    },
    tts() {
      return Promise.reject(new Error('MVP 本地版暂未接入语音合成服务'))
    }
  }
}
