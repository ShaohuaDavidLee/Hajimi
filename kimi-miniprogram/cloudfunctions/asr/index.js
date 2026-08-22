const cloud = require('wx-server-sdk')
const tencentcloud = require('tencentcloud-sdk-nodejs-asr')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const AsrClient = tencentcloud.asr.v20190614.Client
const MAX_AUDIO_BYTES = 2 * 1024 * 1024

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

function readEnv(name) {
  return String(process.env[name] || '').trim()
}

function getCredentialConfig() {
  const envPresence = {
    ASR_SECRET_ID: Boolean(readEnv('ASR_SECRET_ID')),
    ASR_SECRET_KEY: Boolean(readEnv('ASR_SECRET_KEY')),
    TENCENT_SECRET_ID: Boolean(readEnv('TENCENT_SECRET_ID')),
    TENCENT_SECRET_KEY: Boolean(readEnv('TENCENT_SECRET_KEY'))
  }
  const candidates = [
    {
      source: 'asr-env',
      secretId: readEnv('ASR_SECRET_ID'),
      secretKey: readEnv('ASR_SECRET_KEY')
    },
    {
      source: 'tencent-env',
      secretId: readEnv('TENCENT_SECRET_ID'),
      secretKey: readEnv('TENCENT_SECRET_KEY')
    }
  ]
  const configured = candidates.find(({ secretId, secretKey }) => secretId && secretKey)
  if (configured) {
    return { ...configured, token: undefined, envPresence }
  }
  return {
    source: 'cloudbase',
    secretId: readEnv('TENCENTCLOUD_SECRETID'),
    secretKey: readEnv('TENCENTCLOUD_SECRETKEY'),
    token: readEnv('TENCENTCLOUD_SESSIONTOKEN') || undefined,
    envPresence
  }
}

async function downloadAudio(fileID) {
  const response = await cloud.downloadFile({ fileID })
  const fileContent = response && response.fileContent
  const audio = Buffer.isBuffer(fileContent)
    ? fileContent
    : Buffer.from(fileContent || '')
  if (!audio.length) {
    throw serviceError('AUDIO_EMPTY', '录音内容为空')
  }
  if (audio.length > MAX_AUDIO_BYTES) {
    throw serviceError('AUDIO_TOO_LARGE', '录音时间太长')
  }
  return audio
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
  let audioInfo = {
    clientBytes: Number(event.localBytes || 0)
  }
  let credentialInfo = {
    source: 'missing',
    secretIdHint: 'missing',
    envPresence: {}
  }
  try {
    if (!fileID || !String(fileID).startsWith('cloud://')) {
      throw serviceError('INVALID_AUDIO', '录音文件无效')
    }

    const { source, secretId, secretKey, token, envPresence } = getCredentialConfig()
    credentialInfo = {
      source,
      secretIdHint: getSecretIdHint(secretId),
      envPresence
    }
    if (!secretId || !secretKey) {
      throw serviceError('CONFIG_REQUIRED', '云函数未获得语音识别调用凭证')
    }

    const audio = await downloadAudio(fileID)
    const voiceFormat = getVoiceFormat(fileID)
    const encodedAudio = audio.toString('base64')
    audioInfo = {
      clientBytes: Number(event.localBytes || 0),
      cloudBytes: audio.length,
      base64Chars: encodedAudio.length,
      voiceFormat,
      headerHex: audio.subarray(0, 12).toString('hex')
    }
    console.info(
      `[asr] audio client=${audioInfo.clientBytes} cloud=${audioInfo.cloudBytes} ` +
      `base64=${audioInfo.base64Chars} format=${voiceFormat} header=${audioInfo.headerHex}`
    )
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
      SourceType: 1,
      VoiceFormat: voiceFormat,
      ProjectId: 0,
      SubServiceType: 2,
      Data: encodedAudio,
      DataLen: audio.length,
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
      message: code === 'CONFIG_REQUIRED'
        ? '语音服务待配置'
        : code === 'AUDIO_EMPTY'
          ? '录音内容为空，请重新录制'
          : code === 'AUDIO_TOO_LARGE'
            ? '录音时间太长，请说短一点'
            : '这次没听清，请重试',
      credentialInfo,
      audioInfo
    }
  } finally {
    await deleteSourceAudio(fileID)
  }
}
