import { z } from 'zod'

const SceneOutputSchema = z.object({
  concept: z.string().max(5000).default(''),
  timeline: z.array(z.unknown()).max(100).default([]),
  dialogue: z.string().max(10000).default(''),
  hook: z.object({ options: z.array(z.string().max(2000)).max(20).default([]) }).optional(),
  hooks: z.array(z.string().max(2000)).max(20).optional(),
  ending: z.string().max(5000).default(''),
  production_notes: z.string().max(10000).default(''),
})

export function sanitizeSceneText(value: string, maxLength = 10000): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/<[^>]*>/g, '').trim().slice(0, maxLength)
}

function sanitizeStructuredValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return null
  if (typeof value === 'string') return sanitizeSceneText(value, 5000)
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value
  if (Array.isArray(value)) return value.slice(0, 100).map(item => sanitizeStructuredValue(item, depth + 1))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([key]) => !['__proto__','prototype','constructor'].includes(key)).slice(0, 50).map(([key, item]) => [sanitizeSceneText(key, 100), sanitizeStructuredValue(item, depth + 1)]))
  return null
}

export function parseSceneOutput(raw: string) {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new Error('Scene provider returned invalid JSON') }
  const parsed = SceneOutputSchema.safeParse(value)
  if (!parsed.success) throw new Error(`Scene provider returned invalid structure: ${parsed.error.issues.map(issue => issue.path.join('.') || 'root').join(', ')}`)
  return {
    concept: sanitizeSceneText(parsed.data.concept, 5000),
    timeline: sanitizeStructuredValue(parsed.data.timeline),
    dialogue: sanitizeSceneText(parsed.data.dialogue),
    hooks: (parsed.data.hook?.options || parsed.data.hooks || []).map(value => sanitizeSceneText(value, 2000)),
    ending: sanitizeSceneText(parsed.data.ending, 5000),
    production_notes: sanitizeSceneText(parsed.data.production_notes),
  }
}

export function safeJsonArray(value: unknown): unknown[] {
  if (!value) return []
  try { const parsed = JSON.parse(String(value)); return Array.isArray(parsed) ? parsed : [] } catch { return [] }
}

export function normalizeSceneRecord(row: any) {
  return { ...row, timeline: safeJsonArray(row.timeline), hooks: safeJsonArray(row.hooks), selected: Boolean(row.selected) }
}
