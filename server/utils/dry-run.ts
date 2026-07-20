import { join } from 'path'
import { existsSync, mkdirSync, writeFileSync } from 'fs'
import { randomUUID } from 'crypto'

// Mock prompt responses for each template type
const MOCK_PROMPTS: Record<string, string> = {
  'character_sheet_prompt_v1': `A young Southeast Asian woman in her mid-20s with a heart-shaped face, warm tan skin, large almond-shaped dark brown eyes, a small straight nose, and full lips with a natural pink hue. Her long straight black hair falls past her shoulders with subtle layers framing her face. She has a slender build with good posture. She is wearing a casual cream-colored oversized t-shirt and light blue jeans. Her default expression is a subtle warm smile with slightly squinted eyes. The lighting is soft natural daylight from the left side. [DRY RUN MOCK]`,

  'product_sheet_prompt_v1': `A sleek matte-black cylindrical bottle approximately 20cm tall with a glossy silver cap. The body has a slight taper toward the top with a smooth rubberized texture. A minimalist white label wraps around the center displaying the brand name 'HYDRA' in clean sans-serif font with a small blue water droplet logo beneath. The cap features a flip-top dispensing mechanism. The base has a subtle concave shape for stability. [DRY RUN MOCK]`,

  'environment_sheet_prompt_v1': `A modern minimalist living room with white walls and light oak hardwood flooring. A large gray L-shaped sectional sofa sits against the left wall with three beige throw pillows. A round glass coffee table with black metal legs is positioned in the center. Behind the sofa, a tall monstera plant in a white ceramic pot adds greenery. Natural daylight streams through a floor-to-ceiling window on the right wall with sheer white curtains. The atmosphere is bright, clean, and contemporary. [DRY RUN MOCK]`,

  'scene_generator_v1': `{
    "concept": "Morning routine reveal where the product is the secret to the actor's glowing skin",
    "hook": {
      "options": [
        "POV: You finally found the skincare that actually works",
        "I've been gatekeeping this for months, sorry",
        "Watch my skin transform in 30 seconds"
      ]
    },
    "timeline": [
      { "beat": 1, "time": "0-3s", "action": "Close-up of actor's face, natural skin, looking at camera with excitement" },
      { "beat": 2, "time": "3-8s", "action": "Actor picks up product from bathroom shelf, shows it to camera" },
      { "beat": 3, "time": "8-15s", "action": "Actor applies product, demonstrates texture and application" },
      { "beat": 4, "time": "15-20s", "action": "Final result shot, actor smiles, product prominent in frame" }
    ],
    "dialogue": "Okay so I need to tell you about this because I literally cannot keep it to myself anymore. [holds up product] This is the only thing that's actually made a difference. Watch — [applies] — see? Instant glow. Link in bio, trust me on this one.",
    "ending": "Actor gives final smile and holds the product at chest height, leaving clean space for ClipCraft's deterministic CTA overlay.",
    "production_notes": "Use natural lighting, handheld feel, slight camera movement for authenticity. Keep transitions snappy. Product should be in focus during application. [DRY RUN MOCK]"
  }`,

  'audio_script_v1': `[excited] Okay so I need to tell you about this because I literally cannot keep it to myself anymore. [normal pace] [breath] This is the only thing that's actually made a difference. [slow emphasis] Watch — [pause 0.5s] — see? [warm] Instant glow. [friendly] Link in bio, [pause 0.3s] trust me on this one. [DRY RUN MOCK]`,

  'storyboard_prompt_v1': `[SCENE]
A young woman discovers her secret skincare product in her modern bathroom, applies it with delight, and reveals glowing skin to the camera.

[CHARACTER]
A young Southeast Asian woman in her mid-20s with a heart-shaped face, warm tan skin, large almond-shaped dark brown eyes. She is wearing a cream-colored oversized t-shirt.

[PRODUCT]
A sleek matte-black cylindrical bottle approximately 20cm tall with a glossy silver cap. A minimalist white label wraps around the center displaying 'HYDRA'.

[ENVIRONMENT]
A modern minimalist bathroom with white subway tiles, a floating vanity with a round mirror, and soft warm lighting from above.

[ACTION]
Shot 1 (0-3s): Close-up of actor's face, natural skin, looking at camera with excitement.
Shot 2 (3-8s): Actor reaches to shelf, picks up product, holds it up to camera.
Shot 3 (8-15s): Actor applies product to cheek, demonstrates texture.
Shot 4 (15-20s): Final reveal, actor smiles at camera, product held at chest height.

[DIALOGUE]
Okay so I need to tell you about this because I literally cannot keep it to myself anymore. This is the only thing that's actually made a difference. Watch — see? Instant glow. Link in bio, trust me on this one.

[STYLE]
UGC style: handheld camera, natural bathroom lighting, authentic and casual. Vertical 9:16 format.

[NEGATIVE]
No text overlays, no watermarks, no unrealistic skin smoothing. [DRY RUN MOCK]`,

  'publish_draft_v1': `{
    "caption": "Saatnya membuat konten promosi terasa lebih ringan dan tetap konsisten dengan identitas brand. Gunakan alur yang sudah disiapkan, tinjau hasilnya, lalu publikasikan ke kanal utama Anda. [DRY RUN MOCK]",
    "hashtags": ["KontenVideo", "IklanDigital", "BisnisIndonesia"],
    "cta": "Coba sekarang",
    "endCardText": "Mulai hari ini",
    "preset": "9:16"
  }`,

  'seedance2_video_prompt_v1': `[BRIEF]
Dry-run campaign for a HYDRA skincare product, 20 seconds, vertical 9:16, provider-aware video model. [DRY RUN MOCK]

[SCENE]
A young woman discovers her approved skincare product in her modern bathroom and reveals the result.

[CHARACTER]
A young Southeast Asian woman in her mid-20s with a heart-shaped face, warm tan skin. She is wearing a cream-colored oversized t-shirt.

[PRODUCT]
A sleek matte-black cylindrical bottle with a glossy silver cap. 'HYDRA' label.

[ENVIRONMENT]
A modern minimalist bathroom with white tiles and soft warm lighting.

[STORYBOARD]
Follow the approved four-shot order: discovery, product reveal, application, final reveal.

[ACTION]
Shot 1 (0-4s): Close-up face. Shot 2 (4-9s): Picks up product. Shot 3 (9-15s): Applies product. Shot 4 (15-20s): Final reveal.

[AUDIO]
Synchronize the approved voice-over to the four visual beats across 20 seconds.

[CTA]
End with the approved HYDRA product held clearly toward camera.

[NEGATIVE]
No identity drift, unsupported claims, text overlays, watermarks, or out-of-order shots. [DRY RUN MOCK]`,
}

export function getMockPromptResponse(templateKey: string): string {
  return MOCK_PROMPTS[templateKey] || `[DRY RUN] Mock response for ${templateKey}`
}

export function getMockSceneData(): any {
  return {
    concept: "Morning routine reveal where the product is the secret to the actor's glowing skin",
    hook: {
      options: [
        "POV: You finally found the skincare that actually works",
        "I've been gatekeeping this for months, sorry",
        "Watch my skin transform in 30 seconds"
      ]
    },
    timeline: [
      { beat: 1, time: "0-3s", action: "Close-up of actor's face, natural skin, looking at camera with excitement" },
      { beat: 2, time: "3-8s", action: "Actor picks up product from bathroom shelf, shows it to camera" },
      { beat: 3, time: "8-15s", action: "Actor applies product, demonstrates texture and application" },
      { beat: 4, time: "15-20s", action: "Final result shot, actor smiles, product prominent in frame" }
    ],
    dialogue: "Okay so I need to tell you about this because I literally cannot keep it to myself anymore. [holds up product] This is the only thing that's actually made a difference. Watch — [applies] — see? Instant glow. Link in bio, trust me on this one.",
    ending: "Actor gives final smile and holds the product at chest height, leaving clean space for ClipCraft's deterministic CTA overlay.",
    production_notes: "Use natural lighting, handheld feel, slight camera movement for authenticity. [DRY RUN MOCK]"
  }
}

export function generatePlaceholderImage(projectId: string, type: string): { id: string; path: string; url: string } {
  const id = randomUUID()
  const filename = `dry_run_${type}_${Date.now()}.png`
  const projectDir = join(process.cwd(), 'storage', 'media', projectId)

  if (!existsSync(projectDir)) {
    mkdirSync(projectDir, { recursive: true })
  }

  // Generate a simple 1x1 PNG (minimal valid PNG)
  const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, // 1x1 pixel
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, // 8-bit RGB
    0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, // IDAT chunk
    0x54, 0x08, 0xD7, 0x63, 0xF8, 0xCF, 0xC0, 0x00, // compressed data
    0x00, 0x00, 0x02, 0x00, 0x01, 0xE2, 0x21, 0xBC,
    0x33, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, // IEND chunk
    0x44, 0xAE, 0x42, 0x60, 0x82
  ])

  const filePath = join(projectDir, `${id}.png`)
  writeFileSync(filePath, pngBuffer)

  const relativePath = `${projectId}/${id}.png`
  return {
    id,
    path: relativePath,
    url: `/api/media/${relativePath}`
  }
}

export function generatePlaceholderAudio(projectId: string): { id: string; path: string; url: string; duration: number } {
  const id = randomUUID()
  const filename = `dry_run_audio_${Date.now()}.mp3`
  const projectDir = join(process.cwd(), 'storage', 'media', projectId)

  if (!existsSync(projectDir)) {
    mkdirSync(projectDir, { recursive: true })
  }

  // Generate a minimal MP3-like file (not valid MP3 but sufficient for metadata)
  // In real implementation, use ffmpeg to generate a proper audio file
  const audioBuffer = Buffer.alloc(1024)
  audioBuffer.write('ID3', 0) // ID3 tag header

  const filePath = join(projectDir, `${id}.mp3`)
  writeFileSync(filePath, audioBuffer)

  const relativePath = `${projectId}/${id}.mp3`
  return {
    id,
    path: relativePath,
    url: `/api/media/${relativePath}`,
    duration: 15.5 // Mock duration
  }
}

export function generatePlaceholderVideo(projectId: string): { id: string; path: string; url: string } {
  const id = randomUUID()
  const filename = `dry_run_video_${Date.now()}.mp4`
  const projectDir = join(process.cwd(), 'storage', 'media', projectId)

  if (!existsSync(projectDir)) {
    mkdirSync(projectDir, { recursive: true })
  }

  // Generate a minimal file placeholder
  const videoBuffer = Buffer.alloc(1024)
  videoBuffer.write('ftyp', 4) // MP4 signature

  const filePath = join(projectDir, `${id}.mp4`)
  writeFileSync(filePath, videoBuffer)

  const relativePath = `${projectId}/${id}.mp4`
  return {
    id,
    path: relativePath,
    url: `/api/media/${relativePath}`
  }
}
