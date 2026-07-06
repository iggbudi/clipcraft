import { z } from 'zod'

const UpdateSettingsSchema = z.object({
  dryRun: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  const method = getMethod(event)

  // GET /api/settings — Read settings
  if (method === 'GET') {
    const config = getPublicConfig()
    const dryRunStatus = await isDryRun()

    // Get prompt templates
    const templatesResult = await query(
      'SELECT key, title, version, created_at FROM prompt_templates ORDER BY key'
    )

    return {
      providers: {
        ...config,
        dryRun: dryRunStatus,
      },
      templates: templatesResult.rows,
    }
  }

  // PATCH /api/settings — Update settings
  if (method === 'PATCH') {
    const body = await readBody(event)
    const parsed = UpdateSettingsSchema.safeParse(body)

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `Invalid input: ${parsed.error.issues.map(i => i.message).join(', ')}`,
      })
    }

    const { dryRun } = parsed.data

    if (dryRun !== undefined) {
      await setDryRun(dryRun)
    }

    return {
      success: true,
      dryRun: await isDryRun(),
    }
  }

  throw createError({ statusCode: 405, message: 'Method not allowed' })
})
