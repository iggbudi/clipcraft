import { z } from 'zod'

export const PublishDraftSchema = z.object({
  caption: z.string().trim().min(1).max(1500),
  hashtags: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
  cta: z.string().trim().min(1).max(500),
  endCardText: z.string().trim().min(1).max(500),
  preset: z.enum(['9:16', '1:1', '16:9']),
}).strict()

function cleanText(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
}

function cleanHashtag(value: string) {
  return value.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]+/gu, '').slice(0, 40)
}

export type PublishDraft = z.infer<typeof PublishDraftSchema>

export function parsePublishDraft(raw: string): PublishDraft {
  const cleaned = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  let value: unknown
  try {
    value = JSON.parse(cleaned)
  } catch {
    throw new Error('LLM tidak mengembalikan JSON draf publikasi yang valid.')
  }
  const parsed = PublishDraftSchema.safeParse(value)
  if (!parsed.success) {
    throw new Error(`Draf publikasi LLM tidak lengkap: ${parsed.error.issues.map(issue => issue.path.join('.') || issue.message).join(', ')}`)
  }
  const hashtags = [...new Set(parsed.data.hashtags.map(cleanHashtag).filter(Boolean))]
  if (!hashtags.length) throw new Error('Draf publikasi LLM tidak memiliki hashtag yang valid.')
  return {
    caption: cleanText(parsed.data.caption),
    hashtags,
    cta: cleanText(parsed.data.cta),
    endCardText: cleanText(parsed.data.endCardText),
    preset: parsed.data.preset,
  }
}

export function captionWithHashtags(caption: string, hashtags: string[]) {
  const tags = hashtags.map(tag => `#${tag}`).join(' ')
  return `${caption.trim()}${tags ? `\n\n${tags}` : ''}`.slice(0, 5000)
}
