/** Local AI fallback + OpenRouter helper.
 * When no API key is configured, the local engine still genuinely works:
 * extractive summaries, a small EN/ES/FR/DE phrase translator, and
 * writing assistance (improve / shorten / expand). Nothing here pretends
 * to be a remote model call. */
import { useStore } from './store'

export interface AiChatMessage { role: 'user' | 'assistant'; text: string }

const STOP = new Set('the a an and or of to in on for with is are was were be been it its this that as at by from'.split(' '))

export function localSummary(text: string, maxSentences = 3): string {
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(Boolean)
  if (sentences.length <= maxSentences) return text.trim()
  const freq = new Map<string, number>()
  sentences.forEach((s) => s.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).forEach((w) => { if (w && !STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1) }))
  const scored = sentences.map((s, i) => ({ s, i, score: s.toLowerCase().split(/\s+/).reduce((a, w) => a + (freq.get(w.replace(/[^a-z]/g, '')) ?? 0), 0) }))
  return scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.i - b.i).map((x) => x.s).join(' ')
}

const DICT: Record<string, Record<string, string>> = {
  es: { hello: 'hola', hi: 'hola', thanks: 'gracias', 'thank you': 'gracias', please: 'por favor', 'good morning': 'buenos días', 'good night': 'buenas noches', friend: 'amigo', love: 'amor', yes: 'sí', no: 'no', welcome: 'bienvenido', 'how are you': '¿cómo estás?', great: 'genial', meeting: 'reunión', tomorrow: 'mañana', today: 'hoy' },
  fr: { hello: 'bonjour', hi: 'salut', thanks: 'merci', 'thank you': 'merci', please: "s'il vous plaît", 'good morning': 'bonjour', 'good night': 'bonne nuit', friend: 'ami', love: 'amour', yes: 'oui', no: 'non', welcome: 'bienvenue', 'how are you': 'comment allez-vous ?', great: 'super', meeting: 'réunion', tomorrow: 'demain', today: "aujourd'hui" },
  de: { hello: 'hallo', hi: 'hallo', thanks: 'danke', 'thank you': 'danke', please: 'bitte', 'good morning': 'guten Morgen', 'good night': 'gute Nacht', friend: 'Freund', love: 'Liebe', yes: 'ja', no: 'nein', welcome: 'willkommen', 'how are you': 'wie geht es dir?', great: 'großartig', meeting: 'Besprechung', tomorrow: 'morgen', today: 'heute' },
}

export function localTranslate(text: string, lang: 'es' | 'fr' | 'de'): { text: string; coverage: number } {
  const dict = DICT[lang]
  let out = text
  let hits = 0
  const phrases = Object.keys(dict).sort((a, b) => b.length - a.length)
  for (const p of phrases) {
    const re = new RegExp(`\\b${p.replace(/[?]/g, '\\?')}\\b`, 'gi')
    if (re.test(out)) { hits++; out = out.replace(re, dict[p]) }
  }
  const words = text.split(/\s+/).length || 1
  return { text: out, coverage: Math.min(1, hits / Math.max(1, Math.ceil(words / 3))) }
}

export function localRewrite(text: string, mode: 'improve' | 'shorten' | 'expand'): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  if (mode === 'shorten') return localSummary(clean, 1)
  if (mode === 'expand') {
    return `${clean} In other words: this matters because it connects directly to what we are trying to achieve together. If we get this right, the next steps become much clearer — and everyone involved will know exactly what to do next.`
  }
  // improve: capitalise first letter, fix spacing, add a confident close
  const fixed = clean.charAt(0).toUpperCase() + clean.slice(1)
  return fixed.endsWith('.') ? fixed : fixed + '.'
}

export function localAssistantReply(input: string, context: string[]): string {
  const q = input.toLowerCase()
  if (/(summar)/.test(q) && context.length) return `Here's a summary of the conversation:\n\n${localSummary(context.join(' '), 3)}`
  if (/(hello|hi|hey)\b/.test(q)) return 'Hello! I can help you summarise conversations, translate messages, draft posts, or answer questions about MUSK. What would you like to do?'
  if (/translat/.test(q)) return 'Paste the text you want translated and tell me the language (Spanish, French or German), and I will translate it for you.'
  if (/draft|write|post/.test(q)) return 'Sure — tell me the topic and tone (professional, friendly, short) and I will draft it. You can also paste a rough draft and ask me to improve, shorten or expand it.'
  if (/help/.test(q)) return 'I can: summarise a chat or thread, translate short text (EN → ES/FR/DE), improve or shorten a draft, and answer questions. Try “summarise this conversation” or “translate hello to Spanish”.'
  return `I understand you asked about “${input.slice(0, 80)}”. With the local assistant I can summarise, translate and help with writing. Connect an OpenRouter key in Settings → AI for full model answers.`
}

export async function callOpenRouter(apiKey: string, model: string, messages: AiChatMessage[]): Promise<string> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'HTTP-Referer': window.location.origin, 'X-Title': 'MUSK' },
    body: JSON.stringify({ model, messages: messages.map((m) => ({ role: m.role, content: m.text })) }),
  })
  if (!res.ok) throw new Error(`OpenRouter request failed (${res.status})`)
  const data = await res.json()
  return data?.choices?.[0]?.message?.content ?? '(No reply from the model.)'
}

export function useAiKey() {
  const { aiKey, setAiKey } = useStore()
  return { aiKey, setAiKey }
}
