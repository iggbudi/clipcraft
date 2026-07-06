---
type: sprint
sprint: 6
title: "Sprint 6 — Video Pipeline (Seedance 2)"
status: completed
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
- [x] `POST /api/video/prompt` dengan `{ projectId, sceneId }`
- [x] Simpan ke `prompt_records`

### 6-2: Kie Video Adapter
- [x] Update `server/utils/kie.ts` dengan `submitKieVideoJob()`
- [x] Poll via `getKieTask(taskId)`

### 6-3: Video Job Runner
- [x] Update `server/utils/runner.ts` dengan `processVideoJob()`
- [x] Process `video` jobs: submit ke Kie, poll, download, simpan ke storage, update status

### 6-4: Video Studio Page
- [x] Update `app/pages/video.vue`
- [x] Section 1: Video Prompt (scene selection, generate, show)
- [x] Section 2: Video Submission (duration, aspect ratio, fitted audio, submit)
- [x] Section 3: Video Output (video player, job status, approve/reject, lineage)

### 6-5: Project Workspace — Pipeline Overview
- [x] Pipeline view sudah tersedia di `app/pages/projects/[id].vue` dengan references section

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
**Where**: server/utils/kie.ts, server/utils/runner.ts, server/routes/api/video.ts, app/pages/video.vue
**Learned**: 6-1 reference priority sangat menentukan hasil Seedance 2 (character > product > environment > storyboard > extra); 6-3 video generation paling lama, polling interval 5 detik dengan max 120 attempts; 6-4 video studio harus show fitted audio availability
```

---

## Notes

- Video generation paling lama; pastikan polling interval tidak terlalu agresif
- Reference priority sangat penting untuk Seedance 2; urutan gambar menentukan hasil
- Video output harus di-download dan simpan ke local storage
- Jika video terlalu besar (>100MB), pertimbangkan compress dengan ffmpeg
