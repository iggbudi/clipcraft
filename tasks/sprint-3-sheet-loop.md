---
type: sprint
sprint: 3
title: "Sprint 3 — Character, Product & Environment Sheet Loop"
status: completed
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
- [x] Buat `server/utils/kie.ts`
- [x] Fungsi `submitKieImageJob()`, `getKieTask()`, `extractKieMediaUrls()`
- [x] Handle error: timeout, rate limit, invalid response

### 3-2: Image Job Runner
- [x] Update `server/utils/runner.ts` dengan `processImageJob()`
- [x] Process `image` jobs: submit ke Kie, poll, download, simpan ke storage, update status

### 3-3: Character Sheet Flow
- [x] `POST /api/generate/image` dengan `{ projectId, imageType: "character", promptRecordId, referenceAssetIds }`
- [x] `app/pages/character.vue` menggunakan `ReferenceStudio` component

### 3-4: Product Sheet Flow
- [x] `POST /api/generate/image` dengan `{ projectId, imageType: "product", promptRecordId, referenceAssetIds }`
- [x] `app/pages/product.vue` menggunakan `ReferenceStudio` component

### 3-5: Environment Sheet Flow
- [x] `POST /api/generate/image` dengan `{ projectId, imageType: "environment", promptRecordId, referenceAssetIds }`
- [x] `app/pages/environment.vue` menggunakan `ReferenceStudio` component

### 3-6: ReferenceStudio Component (Shared)
- [x] Buat `app/components/ReferenceStudio.vue`
- [x] Props: `type` (character/product/environment), `projectId`
- [x] Behavior: selectable refs, generate prompt, generate image, approve/reject

### 3-7: Review Table & Actions
- [x] `POST /api/reviews/:jobId/approve`
- [x] `POST /api/reviews/:jobId/reject`
- [x] Insert ke tabel `reviews`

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
**Where**: server/utils/kie.ts, server/utils/runner.ts, server/routes/api/generate/image.ts, server/routes/api/reviews/[jobId]/[action].ts, app/components/ReferenceStudio.vue, app/pages/character.vue, app/pages/product.vue, app/pages/environment.vue
**Learned**: 3-1 Kie adapter harus handle multiple response formats; 3-2 image job runner harus poll dengan interval yang wajar; 3-6 ReferenceStudio bisa di-reuse untuk 3 sheet (beda type saja); Nuxt auto-imports untuk server/utils
```

---

## Notes

- Kie GPT Image 2 menerima multiple image references; kirim semua selected refs
- Generated image harus di-download dan simpan ke local storage (jangan simpan provider URL)
- Setiap sheet output harus punya lineage: `promptRecordId`, `referenceAssetIds`, `kieTaskId`
- ReferenceStudio bisa di-reuse untuk semua 3 sheet (hanya beda type)
