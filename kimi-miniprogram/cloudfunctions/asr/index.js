const cloud = require('wx-server-sdk')
const tencentcloud = require('tencentcloud-sdk-nodejs-asr')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const AsrClient = tencentcloud.asr.v20190614.Client

function serviceError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

function getModelType(language) {
  return language === 'en' ? '16k_en' : '16k_zh'
}

function getVoiceFormat(fileID) {
  const matched = String(fileID || '').match(/\.([a-zA-Z0-9]+)(?:\?|$)/)
  return matched ? matched[1].toLowerCase() : 'mp3'
}

function getSecretIdHint(secretId) {
  const value = String(secretId || '')
  if (value.length < 12) return 'invalid'
  return `${value.slice(0, 6)}...${value.slice(-4)}`
}

async function getTemporaryURL(fileID) {
  const response = await cloud.getTempFileURL({ fileList: [fileID] })
  const file = response.fileList && response.fileList[0]
  if (!file || file.status !== 0 || !file.tempFileURL) {
    throw serviceError('AUDIO_UNAVAILABLE', '无法读取这条录音')
  }
  return file.tempFileURL
}

async function deleteSourceAudio(fileID) {
  if (!fileID) return
  try {
    await cloud.deleteFile({ fileList: [fileID] })
  } catch (error) {
    console.warn('[asr] source audio cleanup failed')
  }
}

exports.main = async (event = {}) => {
  const fileID = event.fileID
  let credentialInfo = { source: 'missing', secretIdHint: 'missing' }
  try {
    if (!fileID || !String(fileID).startsWith('cloud://')) {
      throw serviceError('INVALID_AUDIO', '录音文件无效')
    }

    const configuredSecretId = String(process.env.TENCENT_SECRET_ID || '').trim()
    const configuredSecretKey = String(process.env.TENCENT_SECRET_KEY || '').trim()
    const hasConfiguredCredential = Boolean(configuredSecretId && configuredSecretKey)
    const secretId = hasConfiguredCredential
      ? configuredSecretId
      : process.env.TENCENTCLOUD_SECRETID
    const secretKey = hasConfiguredCredential
      ? configuredSecretKey
      : process.env.TENCENTCLOUD_SECRETKEY
    const token = hasConfiguredCredential ? undefined : process.env.TENCENTCLOUD_SESSIONTOKEN
    credentialInfo = {
      source: hasConfiguredCredential ? 'configured' : 'cloudbase',
      secretIdHint: getSecretIdHint(secretId)
    }
    if (!secretId || !secretKey) {
      throw serviceError('CONFIG_REQUIRED', '云函数未获得语音识别调用凭证')
    }

    const tempFileURL = await getTemporaryURL(fileID)
    const credential = { secretId, secretKey }
    if (token) credential.token = token
    const client = new AsrClient({
      credential,
      region: '',
      profile: {
        httpProfile: { endpoint: 'asr.tencentcloudapi.com' }
      }
    })
    const response = await client.SentenceRecognition({
      EngSerViceType: getModelType(event.language),
      SourceType: 0,
      VoiceFormat: getVoiceFormat(fileID),
      Url: tempFileURL,
      UsrAudioKey: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    })

    return {
      ok: true,
      text: String(response.Result || '').trim(),
      audioDuration: response.AudioDuration || 0,
      requestId: response.RequestId || ''
    }
  } catch (error) {
    const code = error.code || 'ASR_FAILED'
    console.error(
      `[asr] ${code}: ${error.message || 'unknown error'} ` +
      `[credential=${credentialInfo.source}:${credentialInfo.secretIdHint}]`
    )
    return {
      ok: false,
      code,
      message: code === 'CONFIG_REQUIRED' ? '语音服务待配置' : '这次没听清，请重试',
      credentialInfo
    }
  } finally {
    await deleteSourceAudio(fileID)
  }
}
