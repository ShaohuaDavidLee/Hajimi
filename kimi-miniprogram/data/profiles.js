const profiles = [
  {
    id: 'dad',
    name: '爸爸',
    avatarKey: 'dad',
    type: 'adult',
    level: 'A2-B1',
    detail: '成人进阶 · 本机默认',
    difficulty: '成人进阶',
    interests: ['海外播客', '观点表达'],
    learning: { maxWords: 34, speechRate: 1, showTranslation: false }
  },
  {
    id: 'mom',
    name: '妈妈',
    avatarKey: 'mom',
    type: 'adult',
    level: 'A2-B1',
    detail: '成人启口练习',
    difficulty: '成人启口',
    interests: ['日常表达', '家庭话题'],
    learning: { maxWords: 28, speechRate: 0.94, showTranslation: true }
  },
  {
    id: 'son',
    name: '哥哥',
    avatarKey: 'son',
    type: 'child',
    age: 10,
    level: 'A1-A2',
    detail: '10岁 · 游戏和侦探',
    difficulty: '少年任务',
    interests: ['三角洲', '我的世界', '侦探'],
    learning: { maxWords: 18, speechRate: 0.9, showTranslation: true }
  },
  {
    id: 'daughter',
    name: '妹妹',
    avatarKey: 'daughter',
    type: 'child',
    age: 7,
    level: 'Pre-A1-A1',
    detail: '7岁 · 简单慢速',
    difficulty: '少儿启蒙',
    interests: ['动画', '游戏化闯关'],
    learning: { maxWords: 10, speechRate: 0.82, showTranslation: true }
  }
]

module.exports = { profiles }
