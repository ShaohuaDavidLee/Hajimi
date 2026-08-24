const content = require('./content')
const conversation = require('./conversation')

function createMediaError(code, message, cause) {
  const error = new Error(message)
  error.code = code
  error.cause = cause
  return error
}

function getFileExtension(filePath) {
  const matched = String(filePath || '').match(/\.([a-zA-Z0-9]+)$/)
  return matched ? matched[1].toLowerCase() : 'mp3'
}

function buildCloudPath(filePath) {
  const date = new Date()
  const datePath = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('/')
  const random = Math.random().toString(36).slice(2, 10)
  return `voice/source/${datePath}/${Date.now()}-${random}.${getFileExtension(filePath)}`
}

function removeCloudFile(fileID) {
  if (!fileID || !wx.cloud) return Promise.resolve()
  return wx.cloud.deleteFile({ fileList: [fileID] }).catch(() => undefined)
}

function getLocalFileSize(filePath) {
  return new Promise((resolve, reject) => {
    wx.getFileSystemManager().getFileInfo({
      filePath,
      success: (result) => resolve(Number(result.size || 0)),
      fail: reject
    })
  })
}

// 页面只依赖此适配层。接入服务端后替换实现，不改页面。
module.exports = {
  mode: 'cloud-asr',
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
    upload(filePath) {
      if (!wx.cloud) {
        return Promise.reject(createMediaError('CLOUD_UNAVAILABLE', '当前微信版本不支持云开发'))
      }
      if (!filePath) {
        return Promise.reject(createMediaError('AUDIO_MISSING', '没有找到录音文件'))
      }
      return getLocalFileSize(filePath)
        .then((size) => {
          if (size <= 0) {
            throw createMediaError('AUDIO_EMPTY', '录音内容为空，请重新录制')
          }
          return wx.cloud.uploadFile({
            cloudPath: buildCloudPath(filePath),
            filePath
          }).then((result) => ({
            fileID: result.fileID,
            cloudPath: result.fileID,
            size
          }))
        })
        .catch((error) => {
          if (error && error.code === 'AUDIO_EMPTY') throw error
          throw createMediaError('UPLOAD_FAILED', '录音上传失败', error)
        })
    },
    transcribe(fileID, options = {}) {
      if (!wx.cloud) {
        return Promise.reject(createMediaError('CLOUD_UNAVAILABLE', '当前微信版本不支持云开发'))
      }
      return wx.cloud.callFunction({
        name: 'asr',
        data: {
          fileID,
          language: options.language || 'zh',
          localBytes: Number(options.localBytes || 0)
        }
      }).then((response) => {
        const result = response && response.result
        if (!result || !result.ok) {
          const code = (result && result.code) || 'ASR_FAILED'
          const message = (result && result.message) || '语音识别失败'
          throw createMediaError(code, message)
        }
        return result
      }).catch((error) => {
        return removeCloudFile(fileID).then(() => {
          const errMsg = (error && error.errMsg) || ''
          if (error && [
            'CONFIG_REQUIRED',
            'AUDIO_UNAVAILABLE',
            'AUDIO_EMPTY',
            'AUDIO_TOO_LARGE',
            'UNSUPPORTED_AUDIO_FORMAT',
            'INVALID_AUDIO',
            'ASR_FAILED'
          ].includes(error.code)) {
            throw error
          }
          const code = /FunctionName|function.*not.*found|FUNCTION_NOT_FOUND/i.test(errMsg)
            ? 'FUNCTION_NOT_DEPLOYED'
            : 'ASR_FAILED'
          throw createMediaError(code, code === 'FUNCTION_NOT_DEPLOYED' ? 'ASR 云函数尚未部署' : '语音识别失败', error)
        })
      })
    },
    tts() {
      return Promise.reject(new Error('MVP 本地版暂未接入语音合成服务'))
    }
  },
  llmService: {
    generateCharacterReply(payload) {
      if (!wx.cloud) {
        return Promise.reject(createMediaError('CLOUD_UNAVAILABLE', '当前微信版本不支持云开发'))
      }
      return wx.cloud.callFunction({
        name: 'character-reply',
        data: payload
      }).then((response) => {
        const result = response && response.result
        if (!result || !result.ok) {
          const code = (result && result.code) || 'LLM_FAILED'
          const message = (result && result.message) || '人物回复失败'
          throw createMediaError(code, message)
        }
        return result
      }).catch((error) => {
        if (error && [
          'CONFIG_REQUIRED',
          'UNSUPPORTED_CHARACTER',
          'SAFETY_BLOCKED',
          'INVALID_REPLY',
          'FUNCTION_NOT_DEPLOYED',
          'CLOUD_UNAVAILABLE',
          'LLM_FAILED'
        ].includes(error.code)) {
          throw error
        }
        const errMsg = (error && error.errMsg) || ''
        const code = /FunctionName|function.*not.*found|FUNCTION_NOT_FOUND/i.test(errMsg)
          ? 'FUNCTION_NOT_DEPLOYED'
          : 'LLM_FAILED'
        throw createMediaError(
          code,
          code === 'FUNCTION_NOT_DEPLOYED' ? '人物回复云函数尚未部署' : '人物回复失败',
          error
        )
      })
    }
  }
}
