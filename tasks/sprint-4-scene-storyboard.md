---
type: sprint
sprint: 4
title: "Sprint 4 — Scene Generator & Storyboard"
status: completed
priority: high
created: 2026-07-06
tags:
  - sprint
  - scene
  - storyboard
  - creative
---

# Sprint 4 — Scene Generator & Storyboard

> Implementasi brainstorming scene dari approved sheets, lalu storyboard prompt dan image.

---

## Tasks

### 4-1: Scene Generator Flow
- [x] `POST /api/scenes/generate` dengan `{ projectId, brief, targetAudience, offer, duration }`
- [x] Parse response ke structured fields (concept, timeline, dialogue, hooks, ending, production_notes)
- [x] Simpan ke tabel `scenes`

### 4-2: Scene Selection & Editing
- [x] `GET /api/scenes?projectId=X` — list scenes
- [x] `PATCH /api/scenes/:id` — edit scene fields
- [x] `POST /api/scenes/:id/select` — mark as selected scene

### 4-3: Scene Studio Page
- [x] Update `app/pages/scene.vue`
- [x] Input: brief, target audience, offer, duration
- [x] "Generate Scene" button → queue scene job
- [x] Show generated scene dengan semua field
- [x] Edit mode: modal edit
- [x] Select scene: radio button

### 4-4: Storyboard Prompt Generation
- [x] `POST /api/prompts/storyboard` dengan `{ projectId, userInput }`
- [x] Simpan ke `prompt_records`

### 4-5: Storyboard Image Generation
- [x] `POST /api/generate/image` dengan `{ projectId, imageType: "storyboard", promptRecordId }`
- [x] Reuse image job runner

### 4-6: Storyboard Studio Page
- [x] Update `app/pages/storyboard.vue`
- [x] Input: pilih scene yang sudah approved
- [x] "Generate Storyboard Prompt" → show/edit prompt
- [x] "Generate Storyboard Image" → show result
- [x] Review: Approve / Reject / Retry
- [x] Show lineage: scene → references → prompt → image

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

## Quality Gate Sprint 4

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Scene | Generate scene from sheets | Structured scene saved |
| Scene Edit | Edit scene fields | Changes persisted |
| Scene Select | Select a scene | Only one selected |
| Storyboard Prompt | Generate from selected scene | Prompt saved |
| Storyboard Image | Generate storyboard | Image in assets |

### Security Checklist Sprint 4
- [ ] Scene input sanitization (prevent XSS di dialogue/hook text)
- [ ] JSON parsing safety untuk structured scene response
- [ ] Scene ownership check (hanya scene milik project)
- [ ] Prepared statements untuk scene CRUD

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 4 — Scene Generator & Storyboard
**What**: Implemented Sprint 4 (6/6 tasks, all complete)
**Why**: Scene adalah jantung kreatif — storyboard mengubah scene menjadi visual plan
**Where**: server/routes/api/scenes.ts, server/utils/runner.ts, app/pages/scene.vue, app/pages/storyboard.vue
**Learned**: 4-1 scene harus return structured JSON (pakai response_format); 4-2 multiple scene generation berguna untuk compare & pick best; 4-4 storyboard harus pakai semua approved sheets + scene; runner perlu handle scene parsing khusus
```

---

## Notes

- Scene generator harus return structured JSON (pakai `response_format: { type: "json_object" }` jika didukung)
- Storyboard harus pakai selected character/product/environment sheets + scene
- Multiple scene generation diizinkan (user pilih yang terbaik)
