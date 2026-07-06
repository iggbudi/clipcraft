---
type: sprint
sprint: 5
title: "Sprint 5 — Audio Pipeline"
status: pending
priority: high
created: 2026-07-06
tags:
  - sprint
  - audio
  - elevenlabs
  - ffmpeg
---

# Sprint 5 — Audio Pipeline

> Implementasi audio script generation, Kie audio job, ffprobe duration measurement, dan ffmpeg speed fitting.

---

## Tasks

### 5-1: Audio Script Generation
- [ ] `POST /api/prompts/audio-script` dengan `{ projectId, sceneId }`
- [ ] Ambil selected scene dialogue
- [ ] Kirim ke 9router dengan `audio_script_v1` template (ElevenLabs v3 style tags)
- [ ] Simpan ke `prompt_records`
- [ ] Return: prompt record dengan audio script text

### 5-2: Kie Audio Adapter
- [ ] Update `server/utils/kie.ts`
- [ ] Fungsi `submitKieAudioJob(params)`:
  - `script`: audio script text
  - `voice`: voice settings (configurable)
  - `model`: dari config `KIE_AUDIO_MODEL`
  - Return: `{ taskId, provider }`
- [ ] Poll via `getKieTask(taskId)`

### 5-3: Audio Job Runner
- [ ] Update `server/utils/runner.ts`
- [ ] Process `audio` jobs:
  1. Ambil audio script dari `prompt_records`
  2. Submit ke Kie audio
  3. Poll sampai selesai
  4. Download raw audio, simpan ke storage
  5. Insert ke `assets` dengan type `audio_raw`
  6. Update job status ke `completed`
- [ ] Trigger auto-fit setelah raw audio selesai

### 5-4: Audio Duration Measurement
- [ ] Buat `server/utils/audio-processor.ts`
- [ ] Fungsi `getAudioDuration(filePath)`:
  - Jalankan `ffprobe -v quiet -print_format json -show_format filePath`
  - Parse JSON, return duration in seconds
- [ ] Simpan duration di asset metadata

### 5-5: Audio Speed Fitting
- [ ] Fungsi `fitAudioDuration(filePath, targetDuration)`:
  - Hitung speed factor: `currentDuration / targetDuration`
  - Jika factor < 0.8 atau > 1.5: mark `needs_review` (terlalu cepat/lambat)
  - Jalankan ffmpeg: `ffmpeg -i input.mp4 -filter:a "atempo={factor}" output.mp4`
  - Simpan hasil ke storage
  - Insert ke `assets` dengan type `audio_fitted`
  - Return: `{ assetId, speedFactor, needsReview }`
- [ ] `POST /api/audio/fit-duration` dengan `{ projectId, rawAudioAssetId, targetDuration }`
- [ ] Buat `audio_fit` job

### 5-6: Audio Studio Page
- [ ] Update `app/pages/audio.vue`
- [ ] Section 1: Audio Script
  - Input: pilih scene
  - "Generate Audio Script" → show/edit script
  - Show inline performance tags `[whisper]`, `[excited]`, dll.
- [ ] Section 2: Raw Audio
  - "Generate Audio" button → queue audio job
  - Audio player untuk preview
  - Show duration
- [ ] Section 3: Fitted Audio
  - Target duration (auto-filled from video duration atau manual input)
  - "Fit Duration" button → queue fit job
  - Show: original duration, fitted duration, speed factor
  - Warning jika `needsReview`
  - Audio player untuk preview fitted audio
- [ ] Active-result selection & delete

---

## Sprint Execution Protocol

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Implement tasks (urut dari paling simpel)                │
│ 2. npm run typecheck — harus EXIT 0                         │
│ 3. npm test — semua test harus pass                         │
│ 4. Install Playwright untuk QA                              │
│ 5. Playwright QA test — visual + functional                 │
│ 6. Design compliance — cek konsistensi design system        │
│ 7. Security check — input validation, XSS, injection        │
│ 8. Update docs (wiki.md append-only)                        │
│ 9. Bump sw.js cache version                                 │
│ 10. Final verification: typecheck + test + playwright       │
└─────────────────────────────────────────────────────────────┘
```

## Quality Gate Sprint 5

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Audio Script | Generate from scene | Script with tags saved |
| Raw Audio | Generate audio | Audio file in storage |
| Duration | Get duration | Correct seconds returned |
| Fit Audio | Fit to target | Fitted file, correct speed factor |
| Review | Speed too extreme | Job marked `needs_review` |

### Security Checklist Sprint 5
- [ ] ffmpeg command injection prevention (sanitize path & params)
- [ ] Audio file type validation sebelum process
- [ ] Kie audio API key tidak di-expose
- [ ] Temporary files cleanup setelah processing

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 5 — Audio Pipeline
**What**: Implemented Sprint 5 (6/6 tasks, all complete)
**Why**: Audio pipeline mencakup script, raw audio, dan speed fitting — kritis untuk video sync
**Where**: server/utils/audio-processor.ts, server/utils/kie.ts, server/routes/api/audio.ts, app/pages/audio.vue
**Learned**: 5-4 atempo filter range 0.5–2.0; jika di luar, chain multiple filters; 5-5 speed factor >1.5 atau <0.8 harus mark needs_review; 5-1 ElevenLabs v3 style tags (square brackets) harus dipreservasi
```

---

## Notes

- `atempo` filter hanya mendukung range 0.5–2.0; jika di luar itu, chain multiple atempo filters
- Audio script harus menyertakan ElevenLabs v3 style tags (square brackets)
- Simpan `speedFactor` di asset metadata untuk lineage
- Jika Kie audio belum tersedia, buat mock yang return dummy audio
