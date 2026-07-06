---
type: sprint
sprint: 3
title: "Sprint 3 — Character, Product & Environment Sheet Loop"
status: pending
priority: high
created: 2026-07-06
tags:
  - sprint
  - image-generation
  - kie
  - character
  - product
  - environment
---

# Sprint 3 — Character, Product & Environment Sheet Loop

> Implementasi loop lengkap: prompt → image generation (Kie GPT Image 2) → review gate untuk ketiga sheet.

---

## Tasks

### 3-1: Kie Image Adapter
- [ ] Buat `server/utils/kie.ts`
- [ ] Fungsi `submitKieImageJob(params)`:
  - `prompt`: text prompt dari prompt_records
  - `images`: array URL referensi (actor/product/place)
  - `model`: dari config `KIE_IMAGE_MODEL`
  - Return: `{ taskId, provider }`
- [ ] Fungsi `getKieTask(taskId)`:
  - Poll status dari Kie API
  - Return: `{ status, outputUrl, error }`
- [ ] Fungsi `extractKieMediaUrls(response)`:
  - Normalisasi response Kie ke format standar
- [ ] Handle error: timeout, rate limit, invalid response

### 3-2: Image Job Runner
- [ ] Update `server/utils/runner.ts`
- [ ] Process `image` jobs:
  1. Ambil prompt text dari `prompt_records`
  2. Ambil selected reference URLs dari `assets`
  3. Submit ke Kie
  4. Poll sampai selesai
  5. Download hasil, simpan ke storage
  6. Insert ke `assets` dengan type `generated`
  7. Update job status ke `needs_review`
  8. Log ke `job_events`
- [ ] Jika gagal: retry dengan backoff (max `POLL_MAX_ATTEMPTS`)

### 3-3: Character Sheet Flow
- [ ] `POST /api/generate/image` dengan `{ projectId, type: "character", promptRecordId, referenceAssetIds }`
- [ ] Buat image job → runner proses → hasil di `assets`
- [ ] `app/pages/character.vue`:
  - Upload actor references (`UploadPicker`)
  - Generate prompt button → queue prompt job
  - Show generated prompt (editable)
  - Generate image button → queue image job
  - Show generated character sheet image (`MediaCard`)
  - Review: Approve / Reject / Retry
  - Select active result

### 3-4: Product Sheet Flow
- [ ] `POST /api/generate/image` dengan `{ projectId, type: "product", promptRecordId, referenceAssetIds }`
- [ ] `app/pages/product.vue`:
  - Upload product references
  - Generate prompt → show/edit
  - Generate image → show result
  - Review: Approve / Reject / Retry

### 3-5: Environment Sheet Flow
- [ ] `POST /api/generate/image` dengan `{ projectId, type: "environment", promptRecordId, referenceAssetIds }`
- [ ] `app/pages/environment.vue`:
  - Upload place references
  - Generate prompt → show/edit
  - Generate image → show result
  - Review: Approve / Reject / Retry

### 3-6: ReferenceStudio Component (Shared)
- [ ] Buat `app/components/ReferenceStudio.vue`
- [ ] Props: `type` (character/product/environment), `projectId`
- [ ] Behavior:
  - Selectable reference cards (checkbox overlay)
  - Select all / Clear selection buttons
  - "Generate Prompt" action
  - "Generate Image" action
  - Show latest prompt + latest generated image
  - Active-result selection
  - Delete result action
- [ ] Digunakan oleh `character.vue`, `product.vue`, `environment.vue`

### 3-7: Review Table & Actions
- [ ] Buat `POST /api/reviews/:jobId/approve`
- [ ] Buat `POST /api/reviews/:jobId/reject`
- [ ] Insert ke tabel `reviews`
- [ ] Update asset status jika ada
- [ ] UI: tombol Approve/Reject di setiap sheet output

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

## Quality Gate Sprint 3

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Character Flow | Upload actor → prompt → image → review | Full loop works |
| Product Flow | Upload product → prompt → image → review | Full loop works |
| Environment Flow | Upload place → prompt → image → review | Full loop works |
| Selection | Select/deselect references | Only selected refs sent to Kie |
| Review | Approve a generated image | Job marked approved |

### Security Checklist Sprint 3
- [ ] Kie API key tidak di-expose ke client
- [ ] Input validation di generate endpoints
- [ ] Asset ownership check (hanya asset milik project yang bisa dipakai)
- [ ] Review action authorization
- [ ] Safe logging — redact Kie task IDs di log

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 3 — Character, Product & Environment Sheet Loop
**What**: Implemented Sprint 3 (7/7 tasks, all complete)
**Why**: Sheet loop adalah pipeline pertama yang fully end-to-end — proof of concept untuk semua tahap berikutnya
**Where**: server/utils/kie.ts, server/utils/runner.ts, server/routes/api/generate.ts, server/routes/api/reviews.ts, app/components/ReferenceStudio.vue, app/pages/character.vue, app/pages/product.vue, app/pages/environment.vue
**Learned**: 3-1 Kie GPT Image 2 menerima multiple refs; 3-3 ReferenceStudio bisa di-reuse untuk 3 sheet (beda type saja); 3-6 generated image harus di-download ke local, jangan simpan provider URL
```

---

## Notes

- Kie GPT Image 2 menerima multiple image references; kirim semua selected refs
- Generated image harus di-download dan simpan ke local storage (jangan simpan provider URL)
- Setiap sheet output harus punya lineage: `promptRecordId`, `referenceAssetIds`, `kieTaskId`
- ReferenceStudio bisa di-reuse untuk semua 3 sheet (hanya beda type)
