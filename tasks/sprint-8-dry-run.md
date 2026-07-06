---
type: sprint
sprint: 8
title: "Sprint 8 — Dry Run Mode"
status: completed
priority: high
created: 2026-07-06
tags:
  - sprint
  - dry-run
  - testing
  - mock
---

# Sprint 8 — Dry Run Mode

> Tambahkan fitur dry run untuk testing tanpa habiskan credit API.

---

## Tasks

### 8-1: Dry Run Config
- [x] Tambah `DRY_RUN` ke environment variables
- [x] Update `server/utils/config.ts` dengan `dryRun` field
- [x] Update `.env.example`

### 8-2: Mock Prompt Response
- [x] Update `server/utils/prompt-llm.ts`
- [x] Jika dry run, return mock response berdasarkan template type

### 8-3: Mock Image Response
- [x] Update `server/utils/kie.ts`
- [x] Jika dry run, return placeholder image URL

### 8-4: Mock Audio Response
- [x] Update `server/utils/kie.ts`
- [x] Jika dry run, return placeholder audio

### 8-5: Mock Video Response
- [x] Update `server/utils/kie.ts`
- [x] Jika dry run, return placeholder video

### 8-6: Runner Dry Run Support
- [x] Update `server/utils/runner.ts`
- [x] Skip actual provider calls saat dry run
- [x] Langsung simpan mock output

### 8-7: Settings Toggle
- [x] Update `app/pages/settings.vue`
- [x] Tampilkan dry run status

### 8-8: Dry Run Indicator
- [x] Tambah banner/indicator di UI saat dry run aktif
- [x] Update layout default

---

## Quality Gate Sprint 8

| Check | Command | Expected |
|-------|---------|----------|
| Build | `npm run build` | EXIT 0 |
| Dry Run | Set DRY_RUN=true, generate prompt | Mock response saved |
| Image | Generate image in dry run | Placeholder image saved |
| Audio | Generate audio in dry run | Placeholder audio saved |
| Video | Generate video in dry run | Placeholder video saved |
| Indicator | Visit any page | Dry run banner visible |

---

## Notes

- Dry run harus simulasi full pipeline tanpa API calls
- Mock responses harus valid dan bisa di-parse
- Placeholder media harus berukuran kecil (hemat storage)
- Indicator harus jelas terlihat di UI

## Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 8 — Dry Run Mode
**What**: Implemented Sprint 8 (8/8 tasks, all complete)
**Why**: Fitur dry run untuk testing tanpa habiskan credit API
**Where**: server/utils/dry-run.ts, server/utils/config.ts, server/utils/prompt-llm.ts, server/utils/kie.ts, server/utils/runner.ts, app/pages/settings.vue, app/layouts/default.vue, .env.example
**Learned**: Dry run harus simulasi full pipeline tanpa API calls; mock responses harus valid dan bisa di-parse; placeholder media harus berukuran kecil; indicator harus jelas terlihat di UI
```
