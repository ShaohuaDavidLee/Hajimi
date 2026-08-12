let audioContext = null
let activeSrc = ''

function getContext() {
  if (!audioContext) {
    audioContext = wx.createInnerAudioContext()
    audioContext.obeyMuteSwitch = true
  }
  return audioContext
}

function play(src, rate = 1) {
  return new Promise((resolve, reject) => {
    if (!src) {
      resolve({ mock: true })
      return
    }
    const audio = getContext()
    if (activeSrc === src && !audio.paused) {
      audio.pause()
      resolve({ paused: true })
      return
    }
    activeSrc = src
    audio.stop()
    audio.src = src
    audio.playbackRate = rate
    audio.onPlay(() => resolve({ playing: true }))
    audio.onError(reject)
    audio.play()
  })
}

function stop() {
  if (audioContext) audioContext.stop()
}

function destroy() {
  if (audioContext) {
    audioContext.destroy()
    audioContext = null
    activeSrc = ''
  }
}

module.exports = { play, stop, destroy }
