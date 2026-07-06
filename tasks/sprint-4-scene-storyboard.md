---
type: sprint
sprint: 4
title: "Sprint 4 — Scene Generator & Storyboard"
status: pending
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
- [ ] `POST /api/scenes/generate` dengan `{ projectId, brief, targetAudience, offer, duration }`
- [ ] Ambil approved character/product/environment sheets dari `prompt_records`
- [ ] Kirim ke 9router dengan `scene_generator_v1` template
- [ ] Parse response ke structured fields:
  - `concept` (string)
  - `timeline` (array of beats)
  - `dialogue` (string)
  - `hooks` (array of hook options)
  - `ending` (string)
  - `production_notes` (string)
- [ ] Simpan ke tabel `scenes`
- [ ] Return: scene record

### 4-2: Scene Selection & Editing
- [ ] `GET /api/scenes?projectId=X` — list scenes
- [ ] `PATCH /api/scenes/:id` — edit scene fields
- [ ] `POST /api/scenes/:id/select` — mark as selected scene
- [ ] Pastikan hanya 1 scene yang `selected=true` per project

### 4-3: Scene Studio Page
- [ ] Update `app/pages/scene.vue`
- [ ] Input: brief, target audience, offer, duration
- [ ] "Generate Scene" button → queue scene job
- [ ] Show generated scene:
  - Concept card
  - Timeline beats
  - Dialogue text
  - Hook variants (selectable)
  - Ending lines
  - Production notes
- [ ] Edit mode: inline edit semua field
- [ ] Select scene: radio button atau "Use this scene"
- [ ] Multiple scene generation (compare & pick best)

### 4-4: Storyboard Prompt Generation
- [ ] `POST /api/prompts/storyboard` dengan `{ projectId, sceneId }`
- [ ] Ambil: selected scene, character sheet, actor image, product image, product sheet, environment sheet
- [ ] Kirim ke 9router dengan storyboard prompt pattern
- [ ] Simpan ke `prompt_records`
- [ ] Return: prompt record

### 4-5: Storyboard Image Generation
- [ ] `POST /api/generate/image` dengan `{ projectId, type: "storyboard", promptRecordId, referenceAssetIds }`
- [ ] Reuse image job runner (sama seperti sheet)
- [ ] Hasil: storyboard image di `assets`

### 4-6: Storyboard Studio Page
- [ ] Update `app/pages/storyboard.vue`
- [ ] Input: pilih scene yang sudah approved
- [ ] "Generate Storyboard Prompt" → show/edit prompt
- [ ] "Generate Storyboard Image" → show result
- [ ] Review: Approve / Reject / Retry
- [ ] Active-result selection & delete
- [ ] Show lineage: scene → references → prompt → image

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
**Where**: server/routes/api/scenes.ts, server/routes/api/prompts/storyboard.ts, app/pages/scene.vue, app/pages/storyboard.vue
**Learned**: 4-1 scene harus return structured JSON (pakai response_format); 4-2 multiple scene generation berguna untuk compare & pick best; 4-4 storyboard harus pakai semua approved sheets + scene
```

---

## Notes

- Scene generator harus return structured JSON (pakai `response_format: { type: "json_object" }` jika didukung)
- Storyboard harus pakai selected character/product/environment sheets + scene
- Multiple scene generation diizinkan (user pilih yang terbaik)
