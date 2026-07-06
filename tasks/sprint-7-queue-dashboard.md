---
type: sprint
sprint: 7
title: "Sprint 7 — Queue, Dashboard & Polish"
status: pending
priority: medium
created: 2026-07-06
tags:
  - sprint
  - queue
  - dashboard
  - polish
  - review
---

# Sprint 7 — Queue, Dashboard & Polish

> Finalisasi queue management, dashboard real-data, review flow, dan lineage views.

---

## Tasks

### 7-1: Queue Page — Full Job Management
- [ ] Update `app/pages/queue.vue`
- [ ] Fetch: `GET /api/jobs?projectId=X`
- [ ] Filter by: status (queued/running/completed/failed/needs_review)
- [ ] Filter by: kind (prompt/image/audio/audio_fit/video)
- [ ] Table columns: kind, status, created, provider, output preview
- [ ] Actions per job:
  - Retry failed job: `POST /api/jobs/:id/retry`
  - Delete job: `DELETE /api/jobs/:id`
  - Approve output: `POST /api/reviews/:id/approve`
  - Reject output: `POST /api/reviews/:id/reject`
  - View context (inputs used)
  - Preview output
- [ ] Bulk actions: retry all failed, delete all completed
- [ ] Auto-refresh: poll setiap 5 detik

### 7-2: Dashboard — Real Data
- [ ] Update `app/pages/index.vue`
- [ ] Sections:
  - **Continue Work**: active projects dengan next action
  - **Provider Health**: status dari `/api/health`
  - **Queue Summary**: count per status (queued/running/failed/needs_review)
  - **Recent Outputs**: latest generated assets (5 terakhir)
  - **Quick Start**: button "New Project"
- [ ] Fetch dari `/api/projects`, `/api/jobs`, `/api/health`
- [ ] No fake data; jika kosong, show empty state

### 7-3: Review Flow Enhancement
- [ ] `GET /api/reviews?projectId=X` — list reviews
- [ ] Review record: `jobId`, `assetId`, `decision`, `notes`, `createdAt`
- [ ] UI: review modal dengan:
  - Preview output
  - Input references yang digunakan
  - Notes field
  - Approve / Reject buttons
- [ ] Setelah reject: opsi retry atau edit prompt

### 7-4: Lineage View
- [ ] Component `app/components/LineageView.vue`
- [ ] Props: `assetId` atau `jobId`
- [ ] Tampilkan chain:
  - Project → References → Prompt → Generated Output
  - Atau: Scene → Storyboard Prompt → Storyboard Image → Video Prompt → Video
- [ ] Clickable: navigate ke setiap node
- [ ] Visual: tree atau flow diagram sederhana

### 7-5: Settings Page — Full
- [ ] Update `app/pages/settings.vue`
- [ ] Sections:
  - **Provider Status**: 9router, Kie, R2/local storage, ffmpeg
  - **Prompt Templates**: list with key, version, last updated
  - **Operator Settings**: poll interval, concurrency, retry count
  - **Environment Info**: read-only display of env vars (secrets masked)
- [ ] Editable settings: poll interval, concurrency, retry count
- [ ] Save: `PATCH /api/settings`

### 7-6: Error Handling & UX Polish
- [ ] Toast notifications untuk: upload success, job queued, job completed, job failed
- [ ] Loading skeleton untuk semua halaman
- [ ] Empty state illustrations untuk: no projects, no assets, no jobs
- [ ] Error boundary: catch dan display error, bukan blank page
- [ ] Responsive layout: tablet & mobile friendly

### 7-7: Final Verification
- [ ] `npm run typecheck` — EXIT 0
- [ ] `npm run build` — EXIT 0
- [ ] Full smoke test:
  1. Create project
  2. Upload actor/product/place images
  3. Generate all 3 sheet prompts
  4. Generate all 3 sheet images
  5. Generate scene, select scene
  6. Generate storyboard prompt + image
  7. Generate audio script, raw audio, fitted audio
  8. Generate video prompt, submit video
  9. Track all jobs in Queue
  10. View all outputs in Library
  11. Review all outputs
  12. Check lineage for video output
- [ ] Git commit: "feat: ClipCraft v1.0.0 — full pipeline"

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

## Quality Gate Sprint 7

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Dashboard | Visit `/` | Real data, no fake state |
| Queue | Visit `/queue` | All jobs with actions |
| Settings | Visit `/settings` | Provider status, templates |
| Smoke | Full pipeline | Complete end-to-end |
| Lineage | Click output lineage | Full chain visible |

### Security Checklist Sprint 7 (Full Security Pass)
- [ ] Input validation di semua endpoints
- [ ] XSS prevention di semua user-generated content
- [ ] SQL injection prevention (prepared statements everywhere)
- [ ] CSRF protection
- [ ] Whitelist dynamic fields
- [ ] HTML escaping (`e()`) di semua output
- [ ] JSON escaping (`jsonSafe()`) di semua API response
- [ ] CSV formula injection protection (jika ada export)
- [ ] Safe logging — redact semua secrets di log
- [ ] Rate limiting di public endpoints
- [ ] CORS configuration yang benar
- [ ] Content Security Policy header

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 7 — Queue, Dashboard & Polish
**What**: Implemented Sprint 7 (7/7 tasks, all complete)
**Why**: Polish pass — queue management, dashboard real-data, lineage view, full security hardening
**Where**: app/pages/queue.vue, app/pages/index.vue, app/pages/settings.vue, app/components/LineageView.vue, server/routes/api/reviews.ts, server/routes/api/jobs.ts
**Learned**: 7-1 queue harus auto-refresh setiap 5 detik; 7-2 dashboard harus 100% real data (no fake state); 7-4 lineage view sangat penting untuk debugging & audit; 7-6 error handling harus spesifik, bukan generic toast
```

---

## Notes

- Sprint ini adalah "polish pass"; jangan tambah fitur baru, fokus pada UX dan reliability
- Pastikan semua error ditampilkan dengan jelas (bukan generic toast)
- Dashboard harus 100% real data
- Lineage view sangat penting untuk debugging dan audit
- Setelah sprint ini, ClipCraft v1 siap digunakan
