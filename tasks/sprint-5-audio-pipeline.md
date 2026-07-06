---
type: sprint
sprint: 5
title: "Sprint 5 — Audio Pipeline"
status: completed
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
- [x] `POST /api/audio/script` dengan `{ projectId, sceneId }`
- [x] Simpan ke `prompt_records`

### 5-2: Kie Audio Adapter
- [x] Update `server/utils/kie.ts` dengan `submitKieAudioJob()`
- [x] Poll via `getKieTask(taskId)`

### 5-3: Audio Job Runner
- [x] Update `server/utils/runner.ts` dengan `processAudioJob()` dan `processAudioFitJob()`
- [x] Process `audio` jobs: submit ke Kie, poll, download, simpan, measure duration

### 5-4: Audio Duration Measurement
- [x] Buat `server/utils/audio-processor.ts`
- [x] Fungsi `getAudioDuration(filePath)` dengan ffprobe
- [x] Simpan duration di asset metadata

### 5-5: Audio Speed Fitting
- [x] Fungsi `fitAudioDuration(filePath, targetDuration)` dengan ffmpeg atempo filter
- [x] Chain multiple atempo filters jika factor di luar range 0.5–2.0
- [x] Mark `needs_review` jika factor < 0.8 atau > 1.5
- [x] `POST /api/audio/fit-duration` dengan `{ projectId, rawAudioAssetId, targetDuration }`

### 5-6: Audio Studio Page
- [x] Update `app/pages/audio.vue`
- [x] Section 1: Audio Script (scene selection, generate, show)
- [x] Section 2: Raw Audio (voice selection, generate, preview)
- [x] Section 3: Fitted Audio (target duration, fit, preview, warning, approve/reject)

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
**Where**: server/utils/audio-processor.ts, server/utils/kie.ts, server/utils/runner.ts, server/routes/api/audio.ts, app/pages/audio.vue
**Learned**: 5-4 atempo filter range 0.5–2.0; jika di luar, chain multiple filters; 5-5 speed factor >1.5 atau <0.8 harus mark needs_review; 5-1 ElevenLabs v3 style tags (square brackets) harus dipreservasi
```

---

## Notes

- `atempo` filter hanya mendukung range 0.5–2.0; jika di luar itu, chain multiple atempo filters
- Audio script harus menyertakan ElevenLabs v3 style tags (square brackets)
- Simpan `speedFactor` di asset metadata untuk lineage
- Jika Kie audio belum tersedia, buat mock yang return dummy audio
