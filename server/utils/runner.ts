import { query } from './db'
import { getJob, updateJobStatus, updateJobError, addJobEvent, incrementJobAttempts } from './jobs'
import { callPromptLlm, buildPromptMessages } from './prompt-llm'
import { submitKieImageJob, getKieTask } from './kie'
import { saveFile } from './media-store'
import { randomUUID } from 'crypto'
import { join } from 'path'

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

    // Call LLM
    const result = await callPromptLlm({
      messages,
      responseFormat: payload.responseFormat,
    })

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
        JSON.stringify(payload.referenceIds || []),
        result.text,
        result.model,
        result.provider,
      ]
    )

    // If this is a scene job, parse and save to scenes table
    if (jobKind === 'prompt_scene') {
      try {
        const sceneData = JSON.parse(result.text)
        const sceneId = randomUUID()
        await query(
          `INSERT INTO scenes (id, project_id, concept, timeline, dialogue, hooks, ending, production_notes, selected, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))`,
          [
            sceneId,
            String(job.project_id || ''),
            sceneData.concept || '',
            JSON.stringify(sceneData.timeline || []),
            sceneData.dialogue || '',
            JSON.stringify(sceneData.hook?.options || sceneData.hooks || []),
            sceneData.ending || '',
            sceneData.production_notes || '',
          ]
        )
        await addJobEvent(jobId, 'scene_created', { sceneId })
      } catch (parseError) {
        console.error('[runner] Failed to parse scene JSON:', parseError)
        // Still complete the job, just log the error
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

    return { recordId, text: result.text }

  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error'

    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)

    throw error
  }
}

export async function processImageJob(jobId: string) {
  const job = await getJob(jobId)
  if (!job) {
    throw new Error(`Job ${jobId} not found`)
  }

  await updateJobStatus(jobId, 'running')
  await addJobEvent(jobId, 'started')

  try {
    const payload = JSON.parse(String(job.payload || '{}'))
    const { promptRecordId, referenceAssetIds, imageType } = payload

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
        `SELECT path FROM assets WHERE id IN (${placeholders})`,
        referenceAssetIds
      )
      for (const row of refsResult.rows) {
        const path = String((row as any).path || '')
        if (path) {
          // Convert relative path to full URL for Kie
          refUrls.push(`${process.env.APP_BASE_URL || 'http://localhost:3000'}/api/media/${path}`)
        }
      }
    }

    // Submit to Kie
    const kieResult = await submitKieImageJob({
      prompt: promptText,
      images: refUrls.length > 0 ? refUrls : undefined,
    })

    // Update job with Kie task ID
    await updateJobStatus(jobId, 'running', { kieTaskId: kieResult.taskId })
    await addJobEvent(jobId, 'submitted', { kieTaskId: kieResult.taskId })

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

    return { assetId, ...result }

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
    const { promptRecordId, referenceAssetIds, fittedAudioAssetId, duration, aspectRatio } = payload

    // Get video prompt
    const promptResult = await query(
      'SELECT output_text FROM prompt_records WHERE id = ?',
      [promptRecordId]
    )

    if (promptResult.rows.length === 0) {
      throw new Error(`Prompt record ${promptRecordId} not found`)
    }

    const promptText = String(promptResult.rows[0].output_text || '')

    // Get reference image URLs (ordered by priority)
    const refUrls: string[] = []
    if (referenceAssetIds && referenceAssetIds.length > 0) {
      const placeholders = referenceAssetIds.map(() => '?').join(',')
      const refsResult = await query(
        `SELECT path FROM assets WHERE id IN (${placeholders})`,
        referenceAssetIds
      )
      for (const row of refsResult.rows) {
        const path = String((row as any).path || '')
        if (path) {
          refUrls.push(`${process.env.APP_BASE_URL || 'http://localhost:3000'}/api/media/${path}`)
        }
      }
    }

    // Get fitted audio URL if provided
    let audioUrl: string | undefined
    if (fittedAudioAssetId) {
      const audioResult = await query('SELECT path FROM assets WHERE id = ?', [fittedAudioAssetId])
      if (audioResult.rows.length > 0) {
        const audioPath = String((audioResult.rows[0] as any).path || '')
        if (audioPath) {
          audioUrl = `${process.env.APP_BASE_URL || 'http://localhost:3000'}/api/media/${audioPath}`
        }
      }
    }

    // Submit to Kie video
    const kieResult = await submitKieVideoJob({
      prompt: promptText,
      images: refUrls.length > 0 ? refUrls : undefined,
      audio: audioUrl,
      duration: duration || 20,
      aspectRatio: aspectRatio || '9:16',
    })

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
        let saveResult: any
        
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
        } else {
          // Download and save the video
          const videoResponse = await fetch(taskStatus.outputUrl)
          if (!videoResponse.ok) {
            throw new Error(`Failed to download video: ${videoResponse.status}`)
          }

          const videoBuffer = Buffer.from(await videoResponse.arrayBuffer())
          const filename = `video_${Date.now()}.mp4`

          saveResult = await saveFile(
            videoBuffer,
            filename,
            'video/mp4',
            String(job.project_id || '')
          )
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
              kieTaskId: kieResult.taskId,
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

        return { assetId, url: saveResult.url }
      } else if (taskStatus.status === 'failed') {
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
    await updateJobError(jobId, errorMessage)
    await addJobEvent(jobId, 'failed', { error: errorMessage })
    await incrementJobAttempts(jobId)
    throw error
  }
}

// Poll for queued jobs and process them
export async function runJobPoller() {
  try {
    // Get queued jobs
    const result = await query(
      `SELECT id, kind FROM jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1`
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
    }

  } catch (error) {
    console.error('[runner] Job processing error:', error)
  }
}
