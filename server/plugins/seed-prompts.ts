import { readFileSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import { query } from '../utils/db'

const PROMPTS = [
  {
    key: 'character_sheet_prompt_v1',
    title: 'Character Sheet - Actor Identity Lock',
    file: 'prompts/character-sheet.md',
  },
  {
    key: 'environment_sheet_prompt_v1',
    title: 'Environment Sheet - Place Identity Lock',
    file: 'prompts/environment-sheet.md',
  },
  {
    key: 'product_sheet_prompt_v1',
    title: 'Product Sheet - Product Identity Lock',
    file: 'prompts/product-sheet.md',
  },
  {
    key: 'scene_generator_v1',
    title: 'UGC Ads Scene Generator',
    file: 'prompts/scene-generator.md',
  },
  {
    key: 'storyboard_prompt_v1',
    title: 'Storyboard Prompt - Shot Sheet',
    file: 'prompts/storyboard-prompt.md',
  },
  {
    key: 'audio_script_v1',
    title: 'Audio Script - ElevenLabs Turbo 2.5',
    file: 'prompts/audio-script.md',
  },
  {
    key: 'seedance2_video_prompt_v1',
    // Legacy key retained so existing prompt lineage remains readable.
    title: 'Provider-Aware Video Prompt',
    file: 'prompts/video-prompt.md',
  },
  {
    key: 'publish_draft_v1',
    title: 'Editable Publication Draft',
    file: 'prompts/publish-draft.md',
  },
]

export default defineNitroPlugin(async () => {
  try {
    console.log('[seed-prompts] Seeding master prompts...')

    for (const prompt of PROMPTS) {
      const filePath = join(process.cwd(), prompt.file)
      const content = readFileSync(filePath, 'utf-8')

      const existing = await query(
        'SELECT id, content, version FROM prompt_templates WHERE key = ?',
        [prompt.key],
      )

      if (existing.rows.length > 0) {
        const row = existing.rows[0] as any

        if (String(row.content || '') !== content) {
          const nextVersion = Number(row.version || 1) + 1
          const versionId = randomUUID()

          await query(
            `UPDATE prompt_templates
             SET title = ?, content = ?, version = ?, updated_at = datetime('now')
             WHERE id = ?`,
            [prompt.title, content, nextVersion, row.id],
          )

          await query(
            `INSERT INTO prompt_template_versions (id, template_id, key, title, content, version, created_at)
             VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
            [versionId, row.id, prompt.key, prompt.title, content, nextVersion],
          )

          console.log(`[seed-prompts] Updated "${prompt.key}" to version ${nextVersion}`)
        } else {
          console.log(`[seed-prompts] Template "${prompt.key}" already up to date`)
        }

        continue
      }

      const templateId = randomUUID()
      const versionId = randomUUID()

      await query(
        `INSERT INTO prompt_templates (id, key, title, content, version, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, datetime('now'), datetime('now'))`,
        [templateId, prompt.key, prompt.title, content],
      )

      await query(
        `INSERT INTO prompt_template_versions (id, template_id, key, title, content, version, created_at)
         VALUES (?, ?, ?, ?, ?, 1, datetime('now'))`,
        [versionId, templateId, prompt.key, prompt.title, content],
      )

      console.log(`[seed-prompts] Seeded "${prompt.key}"`)
    }

    console.log('[seed-prompts] Master prompts seeding completed')
  } catch (error) {
    console.error('[seed-prompts] Seeding failed:', error)
  }
})
