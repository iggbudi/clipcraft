import { readFileSync } from 'fs'
import { join } from 'path'
import { query } from '../utils/db'
import { randomUUID } from 'crypto'

const PROMPTS = [
  {
    key: 'character_sheet_prompt_v1',
    title: 'Character Sheet — Actor Identity Lock',
    file: 'prompts/character-sheet.md',
  },
  {
    key: 'environment_sheet_prompt_v1',
    title: 'Environment Sheet — Place Identity Lock',
    file: 'prompts/environment-sheet.md',
  },
  {
    key: 'product_sheet_prompt_v1',
    title: 'Product Sheet — Product Identity Lock',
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
    title: 'Audio Script — ElevenLabs v3 Style',
    file: 'prompts/audio-script.md',
  },
  {
    key: 'seedance2_video_prompt_v1',
    title: 'Seedance 2 Video Prompt — OptiPro Stable',
    file: 'prompts/video-prompt.md',
  },
]

export default defineNitroPlugin(async () => {
  try {
    console.log('[seed-prompts] Seeding master prompts...')

    for (const prompt of PROMPTS) {
      // Check if template already exists
      const existing = await query(
        'SELECT id FROM prompt_templates WHERE key = ?',
        [prompt.key]
      )

      if (existing.rows.length > 0) {
        console.log(`[seed-prompts] Template "${prompt.key}" already exists, skipping`)
        continue
      }

      // Read prompt content from file
      const filePath = join(process.cwd(), prompt.file)
      const content = readFileSync(filePath, 'utf-8')

      const templateId = randomUUID()
      const versionId = randomUUID()

      // Insert into prompt_templates
      await query(
        `INSERT INTO prompt_templates (id, key, title, content, version, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, datetime('now'), datetime('now'))`,
        [templateId, prompt.key, prompt.title, content]
      )

      // Insert into prompt_template_versions (immutable copy)
      await query(
        `INSERT INTO prompt_template_versions (id, template_id, key, title, content, version, created_at)
         VALUES (?, ?, ?, ?, ?, 1, datetime('now'))`,
        [versionId, templateId, prompt.key, prompt.title, content]
      )

      console.log(`[seed-prompts] Seeded "${prompt.key}"`)
    }

    console.log('[seed-prompts] Master prompts seeding completed')
  } catch (error) {
    console.error('[seed-prompts] Seeding failed:', error)
  }
})
