const stories = [
  { id: 'noahs_ark', title: '诺亚造方舟', ref: '创世记 6–9', aliases: ['诺亚方舟', '大洪水', "noah's ark"], keywords: ['诺亚', '方舟', '洪水', '彩虹', '动物'], summary: '诺亚一家预备方舟、经历洪水，并在洪水后重新开始生活。', characterIds: ['noah', 'shem'] },
  { id: 'abraham_sarah', title: '亚伯拉罕和撒拉等候应许', ref: '创世记 18；21', aliases: ['亚伯拉罕和撒拉', '以撒出生'], keywords: ['亚伯拉罕', '撒拉', '应许', '等待', '以撒'], summary: '亚伯拉罕和撒拉经历漫长等待，后来迎来儿子以撒。', characterIds: ['abraham', 'sarah'] },
  { id: 'joseph_reunites', title: '约瑟与兄弟相认', ref: '创世记 42–45', aliases: ['约瑟和他的兄弟', '约瑟在埃及'], keywords: ['约瑟', '犹大', '埃及', '饥荒', '饶恕', '兄弟相认'], summary: '饥荒中，约瑟再次遇见曾伤害他的兄弟，最终选择相认并帮助家人。', characterIds: ['joseph', 'judah'] },
  { id: 'crossing_red_sea', title: '以色列人过红海', ref: '出埃及记 13–15', aliases: ['摩西过红海', '出埃及'], keywords: ['摩西', '米利暗', '红海', '埃及', '逃离', '旷野'], summary: '离开埃及的人们在追兵和大海之间陷入困境，最终渡过红海。', characterIds: ['moses', 'miriam'] },
  { id: 'ruth_bethlehem', title: '路得陪拿俄米回伯利恒', ref: '路得记 1–2', aliases: ['路得和拿俄米', '路得记'], keywords: ['路得', '拿俄米', '伯利恒', '陪伴', '麦田'], summary: '路得选择陪伴拿俄米回到伯利恒，在陌生环境中开始新的生活。', characterIds: ['ruth', 'naomi'] },
  { id: 'david_goliath', title: '大卫与歌利亚', ref: '撒母耳记上 17', aliases: ['大卫打歌利亚', '大卫和巨人', '大卫打败歌利亚', 'david and goliath'], keywords: ['大卫', '歌利亚', '扫罗', '巨人', '石子', '甩石机', '勇气'], summary: '年轻的大卫面对强大的歌利亚，使用自己熟悉的方法接受挑战。', characterIds: ['david', 'goliath', 'saul'] },
  { id: 'esther_speaks', title: '以斯帖勇敢进言', ref: '以斯帖记 4–8', aliases: ['以斯帖救族人', '以斯帖王后'], keywords: ['以斯帖', '末底改', '王后', '勇气', '计划', '进言'], summary: '以斯帖在危险中谨慎准备，并选择为受到威胁的人勇敢进言。', characterIds: ['esther', 'mordecai'] },
  { id: 'daniel_lions', title: '但以理在狮子坑', ref: '但以理书 6', aliases: ['但以理和狮子'], keywords: ['但以理', '大利乌', '狮子坑', '坚持', '法令'], summary: '但以理因坚持自己的信念被投入狮子坑，后来平安获救。', characterIds: ['daniel', 'darius'] },
  { id: 'jonah_nineveh', title: '约拿前往尼尼微', ref: '约拿书 1–4', aliases: ['约拿和大鱼', '约拿逃跑'], keywords: ['约拿', '尼尼微', '大鱼', '风浪', '逃跑', '改变'], summary: '约拿起初逃避任务，经历海上风浪和大鱼事件后前往尼尼微。', characterIds: ['jonah', 'ship_captain'] },
  { id: 'beautiful_gate', title: '彼得和约翰在美门口', ref: '使徒行传 3:1–10', aliases: ['彼得医治瘸腿的人', '美门口'], keywords: ['彼得', '约翰', '美门', '帮助', '行走'], summary: '彼得和约翰在圣殿门口遇见一位求帮助的人，并以他们能够给予的方式回应。', characterIds: ['peter', 'john'] }
]

const characters = [
  { id: 'noah', name: '诺亚', enName: 'Noah', role: '方舟建造者、一家之长', angle: '面对不理解时，如何长期准备' },
  { id: 'shem', name: '闪', enName: 'Shem', role: '诺亚的儿子', angle: '一家人怎样合作度过漫长等待' },
  { id: 'abraham', name: '亚伯拉罕', enName: 'Abraham', role: '经历长期等待的人', angle: '如何进入陌生环境并继续相信' },
  { id: 'sarah', name: '撒拉', enName: 'Sarah', role: '以撒的母亲', angle: '等待中的情绪和意外的好消息' },
  { id: 'joseph', name: '约瑟', enName: 'Joseph', role: '在埃及管理粮食的人', angle: '受到伤害后如何重新信任' },
  { id: 'judah', name: '犹大', enName: 'Judah', role: '约瑟的兄弟', angle: '承认过错和为家人承担责任' },
  { id: 'moses', name: '摩西', enName: 'Moses', role: '带领以色列人离开埃及的人', angle: '压力下如何继续带领别人', avatarKey: 'moses' },
  { id: 'miriam', name: '米利暗', enName: 'Miriam', role: '摩西的姐姐', angle: '用音乐和鼓励凝聚大家' },
  { id: 'ruth', name: '路得', enName: 'Ruth', role: '陪伴拿俄米的人', angle: '如何适应新环境并忠诚陪伴' },
  { id: 'naomi', name: '拿俄米', enName: 'Naomi', role: '回到伯利恒的长者', angle: '失落后如何接受陪伴' },
  { id: 'david', name: '大卫', enName: 'David', role: '年轻牧羊人', angle: '我其实也害怕过', avatarKey: 'david' },
  { id: 'goliath', name: '歌利亚', enName: 'Goliath', role: '非利士军队中的强大战士', angle: '为什么所有人都怕我？', avatarKey: 'goliath' },
  { id: 'saul', name: '扫罗', enName: 'Saul', role: '当时的以色列王', angle: '作为国王，我当时很犹豫', avatarKey: 'saul' },
  { id: 'esther', name: '以斯帖', enName: 'Esther', role: '勇敢进言的王后', angle: '怎样选择合适的时机开口' },
  { id: 'mordecai', name: '末底改', enName: 'Mordecai', role: '以斯帖的养父', angle: '如何支持年轻人成长' },
  { id: 'daniel', name: '但以理', enName: 'Daniel', role: '在异国坚持信念的人', angle: '压力下如何保持平静' },
  { id: 'darius', name: '大利乌王', enName: 'King Darius', role: '为但以理担忧的君王', angle: '做错决定后如何补救' },
  { id: 'jonah', name: '约拿', enName: 'Jonah', role: '起初逃避任务的先知', angle: '为什么人会逃避困难' },
  { id: 'ship_captain', name: '船长', enName: 'The Ship Captain', role: '约拿故事中的船长', angle: '危机中怎样保护船员' },
  { id: 'peter', name: '彼得', enName: 'Peter', role: '早期教会领袖', angle: '给予自己拥有的东西' },
  { id: 'john', name: '约翰', enName: 'John', role: '彼得的同行者', angle: '如何与同伴一起帮助别人' }
]

const davidOpenings = {
  dad: { en: 'Before I faced Goliath, I chose the tools I already knew. When you speak English with overseas guests, what helps you feel ready?', zh: '面对歌利亚之前，我选择了自己熟悉的工具。你和海外来宾说英语时，什么会让你更有准备？', hint: 'I feel more ready when I...', duration: 16 },
  mom: { en: 'Everyone around me was afraid, so I focused on one small action. What is one English sentence you want to say with confidence this week?', zh: '周围的人都很害怕，所以我先专注于一个小行动。这周你最想自信地说出哪一句英语？', hint: 'This week, I want to say...', duration: 15 },
  son: { en: 'Facing Goliath was like meeting a strong boss in a game. I used a skill I had practiced. What would your plan be?', zh: '面对歌利亚，就像在游戏里遇到一个很强的首领。我用了自己练过的技能。你会怎么计划？', hint: 'My plan would be to...', duration: 10 },
  daughter: { en: 'I was small, but I took one brave step. What makes you feel brave?', zh: '我虽然个子小，但还是勇敢地向前走了一步。什么会让你觉得勇敢？', hint: 'I feel brave when...', duration: 7 }
}

module.exports = { stories, characters, davidOpenings }
