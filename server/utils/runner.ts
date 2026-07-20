import { query } from './db'
import { getJob, updateJobStatus, updateJobError, addJobEvent, incrementJobAttempts } from './jobs'
import { callPromptLlm, buildPromptMessages } from './prompt-llm'
import { parseSceneOutput } from './scene-security'
import { submitKieImageJob, getKieTask, uploadKieFile } from './kie'
import { saveFile } from './media-store'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { readFile } from 'fs/promises'
import { extname } from 'path'
import { getFilePath, getProjectFilePath } from './media-store'
import { setActiveStage } from './workflow'
import { getVideoBinaryIssues, getVideoOutputIssues, getVideoPromptIssues, inspectVideoPreflight, type VideoPreflightIssue } from './video-preflight'
import { sha256, type PlannedVideoLineage } from './video-lineage'
import { buildActualProviderRequestSnapshot } from './video-provider-contract'
import { constrainStoryboardTimeline } from './storyboard-timeline'
import { compactVideoProviderPrompt } from './video-prompt-assembly'
import { aspectRatioMatches, formatDimensions, readImageDimensions, readMp4Dimensions, type MediaDimensions, type SupportedAspectRatio } from './media-dimensions'
import { normalizeSubtitleCues, prepareEstimatedSubtitleCues, validateSubtitleCues } from './subtitle-cues'
import { getConfig } from './config'
import { getVideoModelCapability } from './video-capabilities'

const PROMPT_IMAGE_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif',
}

// Template key mapping for job kinds
const TEMPLATE_KEY_MAP: Record<string, string> = {
  'prompt_character': 'character_sheet_prompt_v1',
  'prompt_product': 'product_sheet_prompt_v1',
  'prompt_environment': 'environment_sheet_prompt_v1',
  'prompt_scene': 'scene_generator_v1',
  'prompt_storyboard': 'storyboard_prompt_v1',
  'prompt_audio_script': 'audio_script_v1',
  'prompt_video': 'seedance2_video_prompt_v1',
}

// Image type to template key mapping
const IMAGE_TYPE_MAP: Record<string, string> = {
  'character': 'character_sheet_prompt_v1',
  'product': 'product_sheet_prompt_v1',
  'environment': 'environment_sheet_prompt_v1',
  'storyboard': 'storyboard_prompt_v1',
}

export async function processPromptJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  const jobKind = String(job.kind || '')
  const templateKey = TEMPLATE_KEY_MAP[jobKind]
  if (!templateKey) {
    throw new Error(`Unknown prompt job kind: ${jobKind}`)
  }

  // Update status to running
  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    // Get template content
    const templateResult = await query(
      'SELECT content, version FROM prompt_template_versions WHERE key = ? ORDER BY version DESC LIMIT 1',
      [templateKey]
    )

    if (templateResult.rows.length === 0) {
      throw new Error(`Template "${templateKey}" not found`)
    }

    const template = templateResult.rows[0]
    const templateContent = String(template.content || '')
    const templateVersion = Number(template.version || 1)

    const payload = JSON.parse(String(job.payload || '{}'))

    // Build messages for LLM
    const messages = buildPromptMessages(
      templateContent,
      payload.userInput || '',
      payload.references
    )

    // Reference URLs from the browser are not accessible to an external LLM.
    // Attach project-owned image bytes directly to the user message instead.
    if (Array.isArray(payload.referenceIds) && payload.referenceIds.length > 0) {
      const placeholders = payload.referenceIds.map(() => '?').join(',')
      const refs = await query(
        `SELECT id, path FROM assets WHERE project_id = ? AND id IN (${placeholders})`,
        [String(job.project_id || ''), ...payload.referenceIds]
      )
      if (refs.rows.length !== payload.referenceIds.length) throw new Error('One or more prompt references are outside the job project')

      const byId = new Map(refs.rows.map((row: any) => [String(row.id), String(row.path || '')]))
      const imageParts: Array<{ type: 'image_url'; image_url: { url: string; detail: 'high' } }> = []
      for (const id of payload.referenceIds) {
        const relativePath = byId.get(String(id)) || ''
        const mime = PROMPT_IMAGE_MIME[extname(relativePath).toLowerCase()]
        const filePath = mime && getFilePath(relativePath)
        if (!filePath) continue
        const bytes = await readFile(filePath)
        imageParts.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${bytes.toString('base64')}`, detail: 'high' } })
      }
      if (imageParts.length > 0) {
        const userMessage = messages.find(message => message.role === 'user')!
        userMessage.content = [{ type: 'text', text: String(userMessage.content) }, ...imageParts]
      }
    }

    // Call LLM
    const result = await callPromptLlm({
      messages,
      responseFormat: payload.responseFormat,
    })

    const outputText = jobKind === 'prompt_audio_script'
      ? constrainAudioScript(result.text, Number(payload.targetDuration || 15))
      : jobKind === 'prompt_storyboard'
        ? constrainStoryboardTimeline(result.text, payload.storyboardTimeline)
        : jobKind === 'prompt_video'
          ? compactVideoProviderPrompt(result.text)
          : result.text

    if (jobKind === 'prompt_video' && outputText.length < result.text.trim().length) {
      await addJobEvent(jobId, 'prompt_compacted', { originalLength: result.text.trim().length, finalLength: outputText.length })
    }

    if (jobKind === 'prompt_video') {
      const validationIssues = getVideoPromptIssues(outputText, payload.videoPromptContract)
      if (validationIssues.length) {
        await addJobEvent(jobId, 'validation_failed', { phase: 'prompt_output', issues: validationIssues })
        throw new Error(formatVideoValidationError('Prompt video ditolak', validationIssues))
      }
    }

    // Save to prompt_records
    const recordId = randomUUID()
    await query(
      `INSERT INTO prompt_records (id, project_id, template_key, template_version, input_refs, output_text, model, provider, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        recordId,
        String(job.project_id || ''),
        templateKey,
        templateVersion,
        JSON.stringify(jobKind === 'prompt_video' ? (payload.inputRecordIds || []) : (payload.referenceIds || [])),
        outputText,
        result.model,
        result.provider,
      ]
    )

    // If this is a scene job, parse and save to scenes table
    if (jobKind === 'prompt_scene') {
      try {
        const sceneData = parseSceneOutput(result.text)
        const sceneId = randomUUID()
        await query(
          `INSERT INTO scenes (id, project_id, concept, timeline, dialogue, hooks, ending, production_notes, selected, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), datetime('now'))`,
          [
            sceneId,
            String(job.project_id || ''),
            sceneData.concept || '',
            JSON.stringify(sceneData.timeline || []),
            sceneData.dialogue || '',
            JSON.stringify(sceneData.hooks),
            sceneData.ending || '',
            sceneData.production_notes || '',
          ]
        )
        await query("UPDATE scenes SET selected = 0, updated_at = datetime('now') WHERE project_id = ? AND id != ?", [String(job.project_id || ''), sceneId])
        await setActiveStage(String(job.project_id || ''), 'scene', 'scene', sceneId)
        await addJobEvent(jobId, 'scene_created', { sceneId })
      } catch (parseError) {
        throw new Error(parseError instanceof Error ? parseError.message : 'Scene provider returned invalid output')
      }
    }

    // Update job status to completed
    await updateJobStatus(jobId, 'completed', {
      promptRecordId: recordId,
      model: result.model,
      provider: result.provider,
      usage: result.usage,
    })

    await addJobEvent(jobId, 'completed', {
      promptRecordId: recordId,
      model: result.model,
    })
    await query("UPDATE generation_runs SET status='completed', output_type='prompt', output_id=?, updated_at=datetime('now') WHERE job_id=?", [recordId, jobId])
    if (jobKind === 'prompt_audio_script') {
      const run = await query('SELECT id FROM generation_runs WHERE job_id = ? ORDER BY created_at DESC LIMIT 1', [jobId])
      await setActiveStage(String(job.project_id || ''), 'audio', 'prompt', recordId, String((run.rows[0] as any)?.id || '') || undefined)
    }

    return { recordId, text: outputText }

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'

    await addJobEvent(jobId, 'failed', { error: errorMessage })
    if (jobKind === 'prompt_video') {
      await query("UPDATE generation_runs SET status='failed', updated_at=datetime('now') WHERE job_id=?", [jobId])
    }
    await incrementJobAttempts(jobId)
    await updateJobError(jobId, errorMessage)

    throw error
  }
}

export async function processImageJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  const resumingRunningImage = String(job.status) === 'running'
  if (!resumingRunningImage) {
    await updateJobStatus(jobId, 'running')
    await addJobEvent(jobId, 'started')
  }

  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const { promptRecordId, referenceAssetIds, imageType, aspectRatio } = payload

    // Get prompt text
    const promptResult = await query(
      'SELECT output_text FROM prompt_records WHERE id = ?',
      [promptRecordId]
    )

    if (promptResult.rows.length === 0) {
      throw new Error(`Prompt record ${promptRecordId} not found`)
    }

    const promptText = String(promptResult.rows[0].output_text || '')

    // Get reference image URLs
    const refUrls: string[] = []
    if (referenceAssetIds && referenceAssetIds.length > 0) {
      const placeholders = referenceAssetIds.map(() => '?').join(',')
      const refsResult = await query(
        `SELECT path FROM assets WHERE project_id = ? AND id IN (${placeholders})`,
        [String(job.project_id || ''), ...referenceAssetIds]
      )
      if (refsResult.rows.length !== referenceAssetIds.length) throw new Error('One or more image references are outside the job project')
      for (const row of refsResult.rows) {
        const path = String((row as any).path || '')
        const mime = PROMPT_IMAGE_MIME[extname(path).toLowerCase()]
        const filePath = mime && getFilePath(path)
        if (filePath) refUrls.push(await uploadKieFile(filePath, mime))
      }
    }

    // A dev-server reload or process restart can interrupt polling after Kie has
    // accepted the task. Resume that provider task instead of submitting (and
    // charging for) a duplicate generation.
    const existingMetadata = parseJobMetadata(job.metadata)
    const resumableTaskId = String(existingMetadata.kieTaskId || '')
    const canResume = String(job.status) === 'running' && /^[A-Za-z0-9._:-]{1,200}$/.test(resumableTaskId)
    const kieResult = canResume
      ? { taskId: resumableTaskId, provider: 'kie' }
        : await submitKieImageJob({
          prompt: promptText,
          images: refUrls.length > 0 ? refUrls : undefined,
          aspectRatio: imageType === 'storyboard' ? aspectRatio : undefined,
        })

    if (canResume) {
      await addJobEvent(jobId, 'resumed', { kieTaskId: kieResult.taskId })
    } else {
      // Update job with Kie task ID
      await updateJobStatus(jobId, 'running', { kieTaskId: kieResult.taskId })
      await addJobEvent(jobId, 'submitted', { kieTaskId: kieResult.taskId })
    }

    // Poll for completion
    let attempts = 0
    const maxAttempts = 60 // 5 minutes with 5-second intervals
    const pollInterval = 5000 // 5 seconds

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, pollInterval))
      attempts++

      const taskStatus = await getKieTask(kieResult.taskId)

      if (taskStatus.status === 'completed' && taskStatus.outputUrl) {
        let saveResult: any
        let imageDimensions: MediaDimensions | null = null
        
        // Check if this is a dry run
        if (taskStatus.outputUrl.startsWith('dry-run://')) {
          // Generate placeholder image
          const { generatePlaceholderImage } = await import('./dry-run')
          const placeholder = generatePlaceholderImage(
            String(job.project_id || ''),
            imageType || 'generated'
          )
          
          saveResult = {
            id: placeholder.id,
            path: placeholder.path,
            url: placeholder.url,
            filename: `dry_run_${imageType || 'generated'}_${Date.now()}.png`,
            mime: 'image/png',
            size: 1024,
          }
        } else {
          // Download and save the generated image
          const imageResponse = await fetch(taskStatus.outputUrl)
          if (!imageResponse.ok) {
            throw new Error(`Failed to download generated image: ${imageResponse.status}`)
          }

          const imageBuffer = Buffer.from(await imageResponse.arrayBuffer())
          imageDimensions = readImageDimensions(imageBuffer)
          if (imageType === 'storyboard' && (!imageDimensions || !aspectRatioMatches(imageDimensions, aspectRatio as SupportedAspectRatio))) {
            const actual = imageDimensions ? formatDimensions(imageDimensions) : 'tidak dapat dibaca'
            await addJobEvent(jobId, 'validation_failed', { phase: 'storyboard_dimensions', expectedAspectRatio: aspectRatio, actual })
            throw new Error(`Storyboard provider berukuran ${actual}, bukan format ${String(aspectRatio || 'yang diminta')}.`)
          }
          const filename = `${imageType || 'generated'}_${Date.now()}.png`

          saveResult = await saveFile(
            imageBuffer,
            filename,
            'image/png',
            String(job.project_id || '')
          )
        }

        // Insert as generated asset
        const assetId = saveResult.id
        await query(
          `INSERT INTO assets (id, project_id, type, path, filename, mime, size, metadata, created_at)
           VALUES (?, ?, 'generated', ?, ?, ?, ?, ?, datetime('now'))`,
          [
            assetId,
            String(job.project_id || ''),
            saveResult.path,
            saveResult.filename,
            saveResult.mime,
            saveResult.size,
            JSON.stringify({
              imageType: imageType || 'unknown',
              promptRecordId,
              referenceAssetIds,
              kieTaskId: kieResult.taskId,
              aspectRatio: imageType === 'storyboard' ? aspectRatio : undefined,
              dimensions: imageType === 'storyboard' ? imageDimensions : undefined,
            }),
          ]
        )

        // Update job status
        await updateJobStatus(jobId, 'needs_review', {
          assetId,
          kieTaskId: kieResult.taskId,
        })

        await addJobEvent(jobId, 'completed', {
          assetId,
          kieTaskId: kieResult.taskId,
        })
        await query("UPDATE generation_runs SET status='needs_review', output_type='asset', output_id=?, updated_at=datetime('now') WHERE job_id=?", [assetId, jobId])

        return { assetId, url: saveResult.url }

      } else if (taskStatus.status === 'failed') {
        throw new Error(`Kie task failed: ${taskStatus.error || 'Unknown error'}`)
      }

      // Update progress
      await updateJobStatus(jobId, 'running', {
        kieTaskId: kieResult.taskId,
        pollAttempts: attempts,
      })
    }

    throw new Error('Kie task timeout: exceeded maximum polling attempts')

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'

    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)

    throw error
  }
}

export async function processAudioJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const { promptRecordId, voice } = payload

    // Get audio script
    const promptResult = await query(
      'SELECT output_text FROM prompt_records WHERE id = ?',
      [promptRecordId]
    )

    if (promptResult.rows.length === 0) {
      throw new Error(`Prompt record ${promptRecordId} not found`)
    }

    const scriptText = String(promptResult.rows[0].output_text || '')

    // Submit to Kie audio
    const kieResult = await submitKieAudioJob({
      script: scriptText,
      voice,
    })

    // Update job with Kie task ID
    await updateJobStatus(jobId, 'running', { kieTaskId: kieResult.taskId })
    await addJobEvent(jobId, 'submitted', { kieTaskId: kieResult.taskId })

    // Poll for completion
    let attempts = 0
    const maxAttempts = 60
    const pollInterval = 5000

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, pollInterval))
      attempts++

      const taskStatus = await getKieTask(kieResult.taskId)

      if (taskStatus.status === 'completed' && taskStatus.outputUrl) {
        let saveResult: any
        let duration = 15.5 // Default mock duration
        
        // Check if this is a dry run
        if (taskStatus.outputUrl.startsWith('dry-run://')) {
          // Generate placeholder audio
          const { generatePlaceholderAudio } = await import('./dry-run')
          const placeholder = generatePlaceholderAudio(
            String(job.project_id || '')
          )
          
          saveResult = {
            id: placeholder.id,
            path: placeholder.path,
            url: placeholder.url,
            filename: `dry_run_audio_${Date.now()}.mp3`,
            mime: 'audio/mpeg',
            size: 1024,
          }
          duration = placeholder.duration
        } else {
          // Download and save the audio
          const audioResponse = await fetch(taskStatus.outputUrl)
          if (!audioResponse.ok) {
            throw new Error(`Failed to download audio: ${audioResponse.status}`)
          }

          const audioBuffer = Buffer.from(await audioResponse.arrayBuffer())
          const filename = `audio_raw_${Date.now()}.mp3`

          saveResult = await saveFile(
            audioBuffer,
            filename,
            'audio/mpeg',
            String(job.project_id || '')
          )

          // Get duration
          const { getAudioDuration } = await import('./audio-processor')
          const fullPath = join(process.cwd(), 'storage', 'media', saveResult.path)
          const durationResult = await getAudioDuration(fullPath)
          duration = durationResult.duration
        }

        const assetId = saveResult.id

        // Insert as raw audio asset
        await query(
          `INSERT INTO assets (id, project_id, type, path, filename, mime, size, metadata, created_at)
           VALUES (?, ?, 'audio_raw', ?, ?, ?, ?, ?, datetime('now'))`,
          [
            assetId,
            String(job.project_id || ''),
            saveResult.path,
            saveResult.filename,
            saveResult.mime,
            saveResult.size,
            JSON.stringify({
              duration,
              promptRecordId,
              kieTaskId: kieResult.taskId,
              voice,
            }),
          ]
        )

        // Update job status
        await updateJobStatus(jobId, 'completed', {
          assetId,
          duration,
          kieTaskId: kieResult.taskId,
        })

        await addJobEvent(jobId, 'completed', {
          assetId,
          duration,
        })
        await query("UPDATE generation_runs SET status='completed', output_type='asset', output_id=?, updated_at=datetime('now') WHERE job_id=?", [assetId, jobId])

        return { assetId, duration, url: saveResult.url }
      } else if (taskStatus.status === 'failed') {
        throw new Error(`Kie audio task failed: ${taskStatus.error || 'Unknown error'}`)
      }

      await updateJobStatus(jobId, 'running', {
        kieTaskId: kieResult.taskId,
        pollAttempts: attempts,
      })
    }

    throw new Error('Kie audio task timeout')

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'
    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)
    throw error
  }
}

export async function processAudioFitJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const { rawAudioAssetId, targetDuration } = payload

    // Get raw audio asset
    const assetResult = await query('SELECT * FROM assets WHERE id = ?', [rawAudioAssetId])
    if (assetResult.rows.length === 0) {
      throw new Error(`Asset ${rawAudioAssetId} not found`)
    }

    const asset = assetResult.rows[0] as any
    const inputPath = join(process.cwd(), 'storage', 'media', asset.path)

    // Fit audio duration
    const { fitAudioDuration } = await import('./audio-processor')
    const result = await fitAudioDuration(inputPath, targetDuration, String(job.project_id || ''))

    // Insert fitted audio asset
    const assetId = randomUUID()
    await query(
      `INSERT INTO assets (id, project_id, type, path, filename, mime, size, metadata, created_at)
       VALUES (?, ?, 'audio_fitted', ?, ?, ?, ?, ?, datetime('now'))`,
      [
        assetId,
        String(job.project_id || ''),
        result.path,
        `fitted_${Date.now()}.mp3`,
        'audio/mpeg',
        0, // Size will be updated later
        JSON.stringify({
          originalDuration: result.originalDuration,
          fittedDuration: result.fittedDuration,
          speedFactor: result.speedFactor,
          needsReview: result.needsReview,
          reviewReason: result.reviewReason,
          rawAudioAssetId,
        }),
      ]
    )

    // Update job status
    const status = result.needsReview ? 'needs_review' : 'completed'
    await updateJobStatus(jobId, status, {
      assetId,
      speedFactor: result.speedFactor,
      needsReview: result.needsReview,
    })

    await addJobEvent(jobId, 'completed', {
      assetId,
      speedFactor: result.speedFactor,
    })
    await query("UPDATE generation_runs SET status=?, output_type='asset', output_id=?, updated_at=datetime('now') WHERE job_id=?", [status, assetId, jobId])

    return { ...result, assetId }

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'
    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)
    throw error
  }
}

export async function processVideoJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const { sceneId, promptRecordId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio, resolution, model, variationKey } = payload
    const lineageResult = await query('SELECT planned_input_snapshot FROM generation_runs WHERE job_id = ?', [jobId])
    let plannedLineage: PlannedVideoLineage | null = null
    try { plannedLineage = JSON.parse(String((lineageResult.rows[0] as any)?.planned_input_snapshot || 'null')) } catch {}
    if (!plannedLineage?.prompt?.sha256 || !Array.isArray(plannedLineage.references)) {
      throw new Error('Planned input lineage video tidak lengkap')
    }

    const runnerPreflight = await inspectVideoPreflight({
      projectId: String(job.project_id || ''),
      sceneId,
      promptRecordId,
      referenceAssetIds,
      fittedAudioAssetId,
      variationKey,
      duration,
      aspectRatio,
      resolution,
      model,
    })
    if (!runnerPreflight.ready) {
      await addJobEvent(jobId, 'validation_failed', { phase: 'runner_preflight', issues: runnerPreflight.issues })
      throw new Error(formatVideoValidationError('Preflight video berubah setelah job dibuat', runnerPreflight.issues))
    }

    // Get video prompt
    const promptResult = await query(
      'SELECT output_text FROM prompt_records WHERE id = ?',
      [promptRecordId]
    )

    if (promptResult.rows.length === 0) {
      throw new Error(`Prompt record ${promptRecordId} not found`)
    }

    const promptText = String(promptResult.rows[0].output_text || '')
    if (sha256(promptText) !== plannedLineage.prompt.sha256) throw new Error('Prompt video berubah setelah planned lineage dicatat')

    // Get reference image URLs (ordered by priority)
    const refUrls: string[] = []
    if (referenceAssetIds && referenceAssetIds.length > 0) {
      const placeholders = referenceAssetIds.map(() => '?').join(',')
      const refsResult = await query(
        `SELECT id, path, mime FROM assets WHERE project_id = ? AND id IN (${placeholders})`,
        [String(job.project_id || ''), ...referenceAssetIds]
      )
      if (refsResult.rows.length !== referenceAssetIds.length) throw new Error('One or more video references are outside the job project')
      const byId = new Map(refsResult.rows.map((row: any) => [String(row.id), row]))
      for (const id of referenceAssetIds) {
        const reference: any = byId.get(String(id))
        const path = String(reference?.path || '')
        const mime = String(reference?.mime || '')
        const filePath = getProjectFilePath(path, String(job.project_id || ''))
        if (!filePath || !mime.startsWith('image/')) throw new Error(`Video reference ${String(id)} is not a readable project image`)
        const plannedReference = plannedLineage.references.find(item => item.id === String(id))
        if (!plannedReference || sha256(await readFile(filePath)) !== plannedReference.sha256) {
          throw new Error(`Video reference ${String(id)} berubah setelah planned lineage dicatat`)
        }
        refUrls.push(await uploadKieFile(filePath, mime))
      }
    }

    // Resolve the approved fitted audio locally before spending provider cost.
    const audioResult = fittedAudioAssetId ? await query(
      "SELECT id, path, metadata FROM assets WHERE id = ? AND project_id = ? AND type = 'audio_fitted'",
      [fittedAudioAssetId, String(job.project_id || '')],
    ) : { rows: [] }
    const fittedAudioRecord = audioResult.rows[0] as any
    const fittedAudioPath = fittedAudioRecord ? getProjectFilePath(String(fittedAudioRecord.path || ''), String(job.project_id || '')) : null
    if (fittedAudioRecord && plannedLineage.audio && fittedAudioPath && sha256(await readFile(fittedAudioPath)) !== plannedLineage.audio.sha256) {
      throw new Error('Fitted audio berubah setelah planned lineage dicatat')
    }
    let fittedAudioMetadata: any = {}
    try { fittedAudioMetadata = JSON.parse(String(fittedAudioRecord?.metadata || '{}')) } catch {}

    // Submit to Kie video
    const kieResult = await submitKieVideoJob({
      prompt: promptText,
      images: refUrls.length > 0 ? refUrls : undefined,
      duration: duration || 20,
      aspectRatio: aspectRatio || '9:16',
      resolution: resolution || '480p',
      model,
    })

    const providerContract = {
      provider: kieResult.provider,
      requestedModel: kieResult.requestedModel,
      normalizedModel: kieResult.normalizedModel,
      mode: kieResult.mode,
      modeReason: kieResult.modeReason,
      taskId: kieResult.taskId,
      request: buildActualProviderRequestSnapshot(kieResult.requestSnapshot || {}, plannedLineage),
      response: kieResult.responseSnapshot,
    }
    await query(
      `UPDATE generation_runs SET provider_model=?, provider_mode=?, provider_task_id=?,
       provider_request_snapshot=?, provider_response_snapshot=?, prompt_checksum=?, reference_checksums=?,
       audio_source_checksum=?, provider_submitted_at=datetime('now'), updated_at=datetime('now') WHERE job_id=?`,
      [kieResult.normalizedModel || null, kieResult.mode || null, kieResult.taskId,
       JSON.stringify(providerContract.request), JSON.stringify(kieResult.responseSnapshot || {}), plannedLineage.prompt.sha256,
       JSON.stringify(plannedLineage.references.map(reference => ({ id: reference.id, sha256: reference.sha256 }))),
       plannedLineage.audio?.sha256 || null, jobId],
    )
    await addJobEvent(jobId, 'provider_submitted', providerContract)

    // Update job with Kie task ID
    await updateJobStatus(jobId, 'running', { kieTaskId: kieResult.taskId })
    await addJobEvent(jobId, 'submitted', { kieTaskId: kieResult.taskId })

    // Poll for completion (longer interval for video)
    let attempts = 0
    const maxAttempts = 120 // 10 minutes with 5-second intervals
    const pollInterval = 5000

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, pollInterval))
      attempts++

      const taskStatus = await getKieTask(kieResult.taskId)

      if (taskStatus.status === 'completed' && taskStatus.outputUrl) {
        await addJobEvent(jobId, 'provider_completed', { response: taskStatus.responseSnapshot || {}, taskId: kieResult.taskId })
        let saveResult: any
        let audioVerification: any
        let videoDimensions: MediaDimensions | null = null
        let providerOutputChecksum = ''
        let finalOutputChecksum = ''
        let aspectRatioTolerance: number | null = null
        
        // Check if this is a dry run
        if (taskStatus.outputUrl.startsWith('dry-run://')) {
          // Generate placeholder video
          const { generatePlaceholderVideo } = await import('./dry-run')
          const placeholder = generatePlaceholderVideo(
            String(job.project_id || '')
          )
          
          saveResult = {
            id: placeholder.id,
            path: placeholder.path,
            url: placeholder.url,
            filename: `dry_run_video_${Date.now()}.mp4`,
            mime: 'video/mp4',
            size: 1024,
          }
          const placeholderPath = getFilePath(placeholder.path)
          if (placeholderPath) providerOutputChecksum = finalOutputChecksum = sha256(await readFile(placeholderPath))
          audioVerification = {
            verified: false,
            strategy: 'dry_run_provider_audio_simulation',
            sourceFittedAudioAssetId: fittedAudioAssetId,
            targetDuration: duration,
          }
        } else {
          // Download and save the video
          const videoResponse = await fetch(taskStatus.outputUrl, { redirect: 'error' })
          if (!videoResponse.ok) {
            throw new Error(`Failed to download video: ${videoResponse.status}`)
          }
          const outputContentType = String(videoResponse.headers.get('content-type') || '').split(';')[0]!.trim().toLowerCase()
          const genericBinaryTypes = new Set(['', 'application/octet-stream', 'binary/octet-stream'])
          if (outputContentType !== 'video/mp4' && !genericBinaryTypes.has(outputContentType)) {
            throw new Error(`Provider output content type is not video/mp4: ${outputContentType}`)
          }
          if (!outputContentType) await addJobEvent(jobId, 'provider_output_header_missing', { header: 'content-type', verification: 'mp4_binary_signature_required' })
          const outputLength = Number(videoResponse.headers.get('content-length') || 0)
          if (Number.isFinite(outputLength) && outputLength > 20 * 1024 * 1024) throw new Error('Provider video exceeds the 20MB storage limit')

          const videoBuffer = Buffer.from(await videoResponse.arrayBuffer())
          if (videoBuffer.length > 20 * 1024 * 1024) throw new Error('Provider video exceeds the 20MB storage limit')
          providerOutputChecksum = sha256(videoBuffer)
          const binaryIssues = getVideoBinaryIssues(videoBuffer)
          if (binaryIssues.length) {
            await addJobEvent(jobId, 'validation_failed', { phase: 'provider_output_binary', issues: binaryIssues })
            throw new Error(formatVideoValidationError('Output video provider ditolak', binaryIssues))
          }
          videoDimensions = readMp4Dimensions(videoBuffer)
          const outputResolution = resolution === '720p' ? '720p' : '480p'
          const outputCapability = getVideoModelCapability(String(kieResult.normalizedModel || model || ''), refUrls.length > 0)
          aspectRatioTolerance = outputCapability.aspectRatioTolerance[outputResolution]
          if (!videoDimensions || !aspectRatioMatches(videoDimensions, aspectRatio as SupportedAspectRatio, aspectRatioTolerance)) {
            const actual = videoDimensions ? formatDimensions(videoDimensions) : 'tidak dapat dibaca'
            const dimensionIssues = [{ key: 'video_aspect_ratio_mismatch', message: `Output provider berukuran ${actual}, bukan format ${String(aspectRatio || 'yang diminta')}.` }]
            await addJobEvent(jobId, 'validation_failed', { phase: 'provider_output_dimensions', expectedAspectRatio: aspectRatio, actual, tolerance: aspectRatioTolerance, model: outputCapability.model, resolution: outputResolution, issues: dimensionIssues })
            throw new Error(formatVideoValidationError('Output video provider ditolak', dimensionIssues))
          }
          audioVerification = {
            verified: true,
            strategy: 'provider_generated_audio',
            sourceFittedAudioAssetId: null,
            sourceRawAudioAssetId: null,
            referenceScriptAssetId: fittedAudioAssetId,
            targetDuration: Number(duration || 20),
          }
          finalOutputChecksum = providerOutputChecksum
          await addJobEvent(jobId, 'provider_audio_preserved', audioVerification)
          const filename = `video_${Date.now()}.mp4`

          saveResult = await saveFile(
            videoBuffer,
            filename,
            'video/mp4',
            String(job.project_id || '')
          )
        }

        const outputIssues = getVideoOutputIssues(saveResult)
        if (outputIssues.length) {
          await addJobEvent(jobId, 'validation_failed', { phase: 'saved_output_contract', issues: outputIssues })
          throw new Error(formatVideoValidationError('Output video gagal verifikasi kontrak', outputIssues))
        }

        const assetId = saveResult.id

        // Insert as video asset
        await query(
          `INSERT INTO assets (id, project_id, type, path, filename, mime, size, metadata, created_at)
           VALUES (?, ?, 'video', ?, ?, ?, ?, ?, datetime('now'))`,
          [
            assetId,
            String(job.project_id || ''),
            saveResult.path,
            saveResult.filename,
            saveResult.mime,
            saveResult.size,
            JSON.stringify({
              promptRecordId,
              referenceAssetIds,
              fittedAudioAssetId,
              duration,
              aspectRatio,
              resolution: resolution || '480p',
              kieTaskId: kieResult.taskId,
              sourceFittedAudioAssetId: fittedAudioAssetId,
              sourceRawAudioAssetId: fittedAudioMetadata.rawAudioAssetId || null,
              audioVerification,
              providerContract: {
                ...providerContract,
                response: taskStatus.responseSnapshot || providerContract.response,
              },
              dimensions: videoDimensions,
              aspectRatioVerified: Boolean(videoDimensions),
              aspectRatioTolerance,
            }),
          ]
        )

        // Update job status
        await updateJobStatus(jobId, 'needs_review', {
          assetId,
          kieTaskId: kieResult.taskId,
        })

        await addJobEvent(jobId, 'completed', {
          assetId,
          kieTaskId: kieResult.taskId,
        })
        await query("UPDATE generation_runs SET status='needs_review', output_type='asset', output_id=?, updated_at=datetime('now') WHERE job_id=?", [assetId, jobId])
        await query(
          `UPDATE generation_runs SET provider_output_checksum=?, output_checksum=?, lineage_completed_at=datetime('now'), updated_at=datetime('now') WHERE job_id=?`,
          [providerOutputChecksum || null, finalOutputChecksum || null, jobId],
        )

        return { assetId, url: saveResult.url }
      } else if (taskStatus.status === 'failed') {
        await addJobEvent(jobId, 'provider_failed', { response: taskStatus.responseSnapshot || {}, taskId: kieResult.taskId })
        throw new Error(`Kie video task failed: ${taskStatus.error || 'Unknown error'}`)
      }

      await updateJobStatus(jobId, 'running', {
        kieTaskId: kieResult.taskId,
        pollAttempts: attempts,
      })
    }

    throw new Error('Kie video task timeout')

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await query("UPDATE generation_runs SET status='failed', updated_at=datetime('now') WHERE job_id=?", [jobId])
    await incrementJobAttempts(jobId)
    await updateJobError(jobId, errorMessage)
    throw error
  }
}

function formatVideoValidationError(prefix: string, issues: VideoPreflightIssue[]) {
  return `${prefix}: ${issues.map(issue => issue.message).join(' ')}`
}

export async function processPublishRenderJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) throw new Error(`Job ${jobId} not found`)
  await updateJobStatus(jobId, 'running'); await addJobEvent(jobId, 'started')
  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const packResult = await query('SELECT * FROM publish_packs WHERE id=? AND project_id=? AND invalidated_at IS NULL', [payload.packId, String(job.project_id)])
    if (!packResult.rows.length) throw new Error('Publish pack not found')
    const pack: any = packResult.rows[0]; const config = JSON.parse(String(pack.config || '{}')); const existingArtifacts = JSON.parse(String(pack.artifacts || '[]'))
    const sourceResult = await query("SELECT path,metadata FROM assets WHERE id=? AND project_id=? AND type='video'", [pack.video_asset_id, String(job.project_id)])
    if (!sourceResult.rows.length) throw new Error('Approved source video not found')
    const inputPath = getFilePath(String((sourceResult.rows[0] as any).path)); if (!inputPath) throw new Error('Source video file missing')
    let sourceMetadata: any = {}; try { sourceMetadata = JSON.parse(String((sourceResult.rows[0] as any).metadata || '{}')) } catch {}
    const durationResult = await query('SELECT duration FROM projects WHERE id=?', [String(job.project_id)])
    const subtitleDuration = Number(config.duration || sourceMetadata.duration || (durationResult.rows[0] as any)?.duration || 0)
    if (!normalizeSubtitleCues(config.subtitleCues).length && String(config.subtitle || '').trim()) {
      const migrated = prepareEstimatedSubtitleCues(String(config.subtitle), subtitleDuration)
      config.subtitleCues = migrated.cues; config.subtitleTimingSource = migrated.timingSource; config.subtitleMigratedFromLegacyLines = true
    }
    const subtitleIssues = validateSubtitleCues(normalizeSubtitleCues(config.subtitleCues), subtitleDuration, { burnSubtitles: Boolean(config.burnSubtitles), cta: String(config.cta || '') })
    if (subtitleIssues.length) throw new Error(`Subtitle publish tidak valid: ${subtitleIssues.map(issue => issue.message).join(' ')}`)
    if (config.logoAssetId) { const r = await query("SELECT path FROM assets WHERE id=? AND project_id=? AND mime LIKE 'image/%'", [config.logoAssetId, String(job.project_id)]); config.logoPath = r.rows.length ? getFilePath(String((r.rows[0] as any).path)) : null }
    if (config.coverAssetId) { const r = await query("SELECT path FROM assets WHERE id=? AND project_id=? AND mime LIKE 'image/%'", [config.coverAssetId, String(job.project_id)]); config.coverPath = r.rows.length ? getFilePath(String((r.rows[0] as any).path)) : null }
    const assArtifact = existingArtifacts.find((artifact: any) => String(artifact.filename || '').endsWith('.ass'))
    if (assArtifact?.url) config.subtitleAssPath = getFilePath(String(assArtifact.url).replace(/^\/api\/media\//, ''))
    const identity = await query(`SELECT p.name AS project_name, cv.name AS variation_name FROM projects p LEFT JOIN campaign_variations cv ON cv.id=? AND cv.project_id=p.id WHERE p.id=?`, [pack.variation_id || null, String(job.project_id)])
    const filename = `${publishBaseName((identity.rows[0] as any)?.project_name, (identity.rows[0] as any)?.variation_name, pack.preset, pack.id)}.mp4`
    const relativePath = `${String(job.project_id)}/publish/${String(pack.id)}/${filename}`
    const outputPath = join(process.cwd(), 'storage', 'media', relativePath)
    const render = renderPublishVideo(inputPath, outputPath, config)
    const assetId = randomUUID()
    await query("INSERT INTO assets(id,project_id,type,role,path,filename,mime,size,metadata,created_at) VALUES(?,?,'video','publish_render',?,?, 'video/mp4',?,?,datetime('now'))", [assetId, String(job.project_id), relativePath, filename, render.size, JSON.stringify({ publishPackId: pack.id, sourceVideoAssetId: pack.video_asset_id, preset: pack.preset, width: render.width, height: render.height, subtitleCueCount: render.subtitleCueCount, subtitleTimingSource: config.subtitleTimingSource, burnSubtitles: Boolean(config.burnSubtitles) })])
    const coverId = randomUUID(); const coverRelativePath = `${relativePath}.cover.jpg`; const coverFilename = `${filename}.cover.jpg`
    await query("INSERT INTO assets(id,project_id,type,role,path,filename,mime,size,metadata,created_at) VALUES(?,?,'generated','publish_cover',?,?,'image/jpeg',?,?,datetime('now'))", [coverId, String(job.project_id), coverRelativePath, coverFilename, render.coverSize, JSON.stringify({ publishPackId: pack.id, sourceVideoAssetId: pack.video_asset_id, selectedCoverAssetId: config.coverAssetId || null })])
    const artifacts = existingArtifacts; artifacts.push({ filename, mime: 'video/mp4', url: `/api/media/${relativePath}`, assetId }, { filename: coverFilename, mime: 'image/jpeg', url: `/api/media/${coverRelativePath}`, assetId: coverId })
    await query('UPDATE publish_packs SET artifacts=? WHERE id=?', [JSON.stringify(artifacts), pack.id])
    await updateJobStatus(jobId, 'completed', { assetId, coverAssetId: coverId, publishPackId: pack.id }); await addJobEvent(jobId, 'completed', { assetId, coverAssetId: coverId, publishPackId: pack.id })
    await query("UPDATE generation_runs SET status='completed',output_type='asset',output_id=?,updated_at=datetime('now') WHERE job_id=?", [assetId, jobId])
    return { assetId }
  } catch (error: any) {
    await updateJobError(jobId, error.message || 'Publish render failed'); await addJobEvent(jobId, 'failed', { error: error.message }); throw error
  }
}

// Poll for queued jobs and process them
export async function failStalePromptJobs() {
  const staleAfterSeconds = getConfig().promptLlmTimeoutSeconds + 30
  const stale = await query(
    `SELECT id FROM jobs
     WHERE status = 'running' AND kind LIKE 'prompt_%'
       AND updated_at <= datetime('now', ?)`,
    [`-${staleAfterSeconds} seconds`],
  )

  for (const row of stale.rows as any[]) {
    const jobId = String(row.id)
    const error = `Prompt job dihentikan karena tidak selesai dalam ${staleAfterSeconds} detik. Silakan coba lagi.`
    await updateJobError(jobId, error)
    await query("UPDATE generation_runs SET status='failed', updated_at=datetime('now') WHERE job_id=?", [jobId])
    await incrementJobAttempts(jobId)
    await addJobEvent(jobId, 'failed', { error, reason: 'stale_prompt_timeout' })
  }

  return stale.rows.length
}

export async function runJobPoller() {
  try {
    await failStalePromptJobs()

    // Resume interrupted image polling first, then process newly queued work.
    // pollInFlight in the Nitro plugin prevents this query from claiming the
    // image job while its original processImageJob call is still active.
    const result = await query(
      `SELECT id, kind FROM jobs
       WHERE (status = 'running' AND kind = 'image') OR status = 'queued'
       ORDER BY CASE WHEN status = 'running' THEN 0 ELSE 1 END, created_at ASC
       LIMIT 1`
    )

    if (result.rows.length === 0) {
      return // No jobs to process
    }

    const job = result.rows[0] as any
    const jobId = String(job.id || '')
    const kind = String(job.kind || '')

    if (!jobId) return

    // Process based on job kind
    if (kind.startsWith('prompt_')) {
      await processPromptJob(jobId)
    } else if (kind === 'image') {
      await processImageJob(jobId)
    } else if (kind === 'audio') {
      await processAudioJob(jobId)
    } else if (kind === 'audio_fit') {
      await processAudioFitJob(jobId)
    } else if (kind === 'video') {
      await processVideoJob(jobId)
    } else if (kind === 'publish_render') {
      await processPublishRenderJob(jobId)
    }

  } catch (error) {
    console.error('[runner] Job processing error:', error)
  }
}

function parseJobMetadata(value: unknown): Record<string, any> {
  if (!value) return {}
  if (typeof value === 'object') return value as Record<string, any>
  try {
    const parsed = JSON.parse(String(value))
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}
