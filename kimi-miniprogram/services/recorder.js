const recorder = wx.getRecorderManager()
let listenersReady = false
let callbacks = {}

function setupListeners() {
  if (listenersReady) return
  listenersReady = true
  recorder.onStart(() => callbacks.onStart && callbacks.onStart())
  recorder.onStop((result) => callbacks.onStop && callbacks.onStop(result))
  recorder.onError((error) => callbacks.onError && callbacks.onError(error))
  recorder.onInterruptionBegin(() => callbacks.onError && callbacks.onError({ errMsg: '录音被系统中断' }))
}

function ensurePermission() {
  return new Promise((resolve, reject) => {
    wx.getSetting({
      success(setting) {
        if (setting.authSetting['scope.record'] === true) {
          resolve()
          return
        }
        if (setting.authSetting['scope.record'] === false) {
          reject({ denied: true, errMsg: '需要在设置中开启麦克风权限' })
          return
        }
        wx.authorize({ scope: 'scope.record', success: resolve, fail: reject })
      },
      fail: reject
    })
  })
}

function start(nextCallbacks) {
  callbacks = nextCallbacks || {}
  setupListeners()
  return ensurePermission().then(() => {
    recorder.start({
      duration: 60000,
      sampleRate: 16000,
      numberOfChannels: 1,
      encodeBitRate: 48000,
      format: 'mp3'
    })
  })
}

function stop() {
  recorder.stop()
}

module.exports = { start, stop, ensurePermission }
