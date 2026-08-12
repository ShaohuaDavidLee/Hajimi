const { stories, characters } = require('../data/content')

function normalize(text) {
  return String(text || '').toLowerCase().replace(/[\s，。！？、,.!?]/g, '')
}

function scoreStory(story, rawText) {
  const text = normalize(rawText)
  let score = 0
  const matchedTerms = []
  ;[story.title].concat(story.aliases).forEach((term) => {
    if (text.includes(normalize(term))) {
      score += 5
      matchedTerms.push(term)
    }
  })
  story.keywords.forEach((term) => {
    if (text.includes(normalize(term))) {
      score += 1.5
      matchedTerms.push(term)
    }
  })
  return { score, matchedTerms }
}

function resolveSource(text) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const ranked = stories
        .map((story) => ({ story, ...scoreStory(story, text) }))
        .sort((a, b) => b.score - a.score)
      const best = ranked[0]
      if (!best || best.score < 1.5) {
        resolve({
          status: 'need_more',
          originalText: text,
          clarification: '我还没找到具体故事。记得哪个人物，或者发生了什么吗？'
        })
        return
      }
      const confidence = Math.min(0.98, 0.42 + best.score * 0.075)
      const matchedCharacters = best.story.characterIds
        .map((id) => characters.find((character) => character.id === id))
        .filter(Boolean)
      resolve({
        status: confidence >= 0.7 ? 'matched' : 'clarify',
        originalText: text,
        confidence,
        matchedTerms: best.matchedTerms,
        source: best.story,
        characters: matchedCharacters,
        clarification: confidence < 0.7 ? `你说的是《${best.story.title}》这个故事吗？` : null
      })
    }, 650)
  })
}

module.exports = { resolveSource }
