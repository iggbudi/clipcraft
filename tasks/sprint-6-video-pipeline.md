---
type: sprint
sprint: 6
title: "Sprint 6 — Video Pipeline (Seedance 2)"
status: pending
priority: high
created: 2026-07-06
tags:
  - sprint
  - video
  - seedance
  - kie
---

# Sprint 6 — Video Pipeline (Seedance 2)

> Implementasi Seedance 2 video prompt generation, video job submission, dan video tracking.

---

## Tasks

### 6-1: Video Prompt Generation
- [ ] `POST /api/prompts/video` dengan `{ projectId, sceneId }`
- [ ] Ambil: selected scene, character sheet, product sheet, environment sheet, storyboard, fitted audio
- [ ] Kirim ke 9router dengan `seedance2_video_prompt_v1` template
- [ ] Template harus enforce reference priority:
  1. Character sheet (highest)
  2. Product sheet
  3. Environment sheet
  4. Storyboard
  5. Extra references (lowest)
- [ ] Simpan ke `prompt_records`
- [ ] Return: prompt record

### 6-2: Kie Video Adapter
- [ ] Update `server/utils/kie.ts`
- [ ] Fungsi `submitKieVideoJob(params)`:
  - `prompt`: Seedance 2 prompt text
  - `images`: selected reference URLs (ordered by priority)
  - `audio`: fitted audio URL (optional)
  - `duration`: target duration in seconds
  - `aspectRatio`: default "9:16" untuk UGC
  - `model`: dari config `KIE_VIDEO_MODEL`
  - Return: `{ taskId, provider }`
- [ ] Poll via `getKieTask(taskId)`

### 6-3: Video Job Runner
- [ ] Update `server/utils/runner.ts`
- [ ] Process `video` jobs:
  1. Ambil video prompt dari `prompt_records`
  2. Ambil selected reference URLs
  3. Ambil fitted audio URL (jika ada)
  4. Submit ke Kie Seedance 2
  5. Poll sampai selesai (video generation bisa lama)
  6. Download video, simpan ke storage
  7. Insert ke `assets` dengan type `video`
  8. Update job status ke `needs_review`
  9. Log ke `job_events`
- [ ] Polling interval lebih panjang untuk video (10-30 detik)

### 6-4: Video Studio Page
- [ ] Update `app/pages/video.vue`
- [ ] Section 1: Video Prompt
  - Input: pilih scene
  - Show selected references (character, product, environment, storyboard)
  - "Generate Video Prompt" → show/edit prompt
  - Reference priority visualization
- [ ] Section 2: Video Submission
  - Show fitted audio (if available)
  - Duration display
  - Aspect ratio selector (9:16, 16:9, 1:1)
  - "Submit Video" button → queue video job
- [ ] Section 3: Video Output
  - Video player untuk preview
  - Job status indicator (queued → running → needs_review)
  - Review: Approve / Reject / Retry
  - Active-result selection & delete
  - Show lineage: scene → references → prompt → video

### 6-5: Project Workspace — Pipeline Overview
- [ ] Update `app/pages/projects/[id].vue`
- [ ] Pipeline view: semua V5 steps dengan status icon
  - ✅ completed
  - 🔄 in progress
  - ⏳ waiting
  - ❌ failed
- [ ] Show latest output per step
- [ ] "Next action" button per step
- [ ] Lineage: click any output to see inputs used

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

## Quality Gate Sprint 6

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Video Prompt | Generate from scene+refs | Prompt with priority saved |
| Video Submit | Submit video job | Job queued, polling starts |
| Video Output | Wait for completion | Video file in storage |
| Pipeline | Visit project workspace | All steps with status |
| Lineage | Click an output | Inputs displayed |

### Security Checklist Sprint 6
- [ ] Kie video API key tidak di-expose
- [ ] Video file size check (prevent storage abuse)
- [ ] Reference URL validation sebelum kirim ke Kie
- [ ] Job ownership check (hanya job milik project)

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 6 — Video Pipeline (Seedance 2)
**What**: Implemented Sprint 6 (5/5 tasks, all complete)
**Why**: Video adalah output akhir pipeline — Seedance 2 butuh reference priority yang ketat
**Where**: server/utils/kie.ts, server/utils/runner.ts, server/routes/api/prompts/video.ts, server/routes/api/generate.ts, app/pages/video.vue, app/pages/projects/[id].vue
**Learned**: 6-1 reference priority sangat menentukan hasil Seedance 2 (character > product > environment > storyboard > extra); 6-3 video generation paling lama, polling interval 10-30 detik; 6-5 pipeline view harus show next action per step
```

---

## Notes

- Video generation paling lama; pastikan polling interval tidak terlalu agresif
- Reference priority sangat penting untuk Seedance 2; urutan gambar menentukan hasil
- Video output harus di-download dan simpan ke local storage
- Jika video terlalu besar (>100MB), pertimbangkan compress dengan ffmpeg
