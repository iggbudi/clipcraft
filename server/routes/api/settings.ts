import { getPublicConfig } from '../../utils/config'
import { query } from '../../utils/db'

export default defineEventHandler(async () => {
  const config = getPublicConfig()

  // Get prompt templates
  const templatesResult = await query(
    'SELECT key, title, version, created_at FROM prompt_templates ORDER BY key'
  )

  return {
    providers: {
      ...config,
      dryRun: config.dryRun || false,
    },
    templates: templatesResult.rows,
  }
})
