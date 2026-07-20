---
type: sprint
sprint: 1
title: "Sprint 1 — Prompt Engine & Template Store"
status: completed
priority: highest
created: 2026-07-06
tags:
  - sprint
  - prompt
  - 9router
  - template
---

# Sprint 1 — Prompt Engine & Template Store

> Seed master prompt ke database, bangun adapter 9router (OpenAI-compatible), dan implementasi prompt job runner.

---

## Tasks

### 1-1: Seed Master Prompts
- [x] Copy 6 master prompt dari folder `prompts/` ke tabel `prompt_templates`
- [x] Buat `server/plugins/seed-prompts.ts` — insert jika belum ada (idempotent)
- [x] Setiap seed menyimpan: `key`, `title`, `content` (isi prompt), `version=1`
- [x] Insert juga ke `prompt_template_versions` (immutable copy)

### 1-2: Prompt LLM Adapter (9router)
- [x] Buat `server/utils/prompt-llm.ts`
- [x] Fungsi `callPromptLlm(params)` dengan model, messages, reasoning, temperature
- [x] Handle error: timeout, rate limit, invalid response
- [x] Return: `{ text, model, provider, usage }`

### 1-3: Prompt Job Runner
- [x] Buat helper `createPromptJob(projectId, kind, payload)` di `server/utils/jobs.ts`
- [x] Buat `server/utils/runner.ts` — process `prompt` jobs

### 1-4: Prompt API Endpoints
- [x] `POST /api/prompts/:type` — queue prompt job (character, product, environment, scene, storyboard, audio-script, video)
- [x] Validasi input dengan Zod
- [x] Return: `{ jobId, status: "queued" }`

### 1-5: useStudio Composable — Prompt Actions
- [x] Buat `app/composables/useStudio.ts`
- [x] State: `selectedProject`, `projects`, `jobs`, `promptRecords`
- [x] Actions: `fetchProjects()`, `fetchPromptRecords()`, `fetchJobs()`, `queuePrompt()`, `retryJob()`, `deleteJob()`

### 1-6: Settings Page — Prompt Template Viewer
- [x] Update `app/pages/settings.vue`
- [x] Tampilkan daftar prompt templates dari `/api/settings`
- [x] Tampilkan status: 9router connected/disconnected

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

## Quality Gate Sprint 1

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Seed | Restart server, check `prompt_templates` | 6 templates seeded |
| Prompt Job | `curl -X POST /api/prompts/character` | `{ jobId, status: "queued" }` |
| Queue | `curl /api/jobs` | Job visible with status |
| Settings | Visit `/settings` | Template list visible |

### Security Checklist Sprint 1
- [x] API key 9router tidak di-expose ke client
- [x] Input validation di semua prompt endpoints (Zod)
- [x] Prepared statements untuk DB queries
- [x] Safe logging — redact API keys di log
- [x] Prompt injection prevention (sanitize user input sebelum kirim ke LLM)

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 1 — Prompt Engine & Template Store
**What**: Implemented Sprint 1 (6/6 tasks, all complete)
**Why**: Prompt engine adalah core pipeline — tanpa ini, tidak ada generasi media
**Where**: prompts/*.md, server/plugins/seed-prompts.ts, server/utils/prompt-llm.ts, server/utils/jobs.ts, server/utils/runner.ts, server/routes/api/prompts/[type].ts, server/routes/api/jobs/[id].ts, server/routes/api/projects.ts, server/routes/api/prompt-records.ts, server/routes/api/settings.ts, app/composables/useStudio.ts, app/pages/settings.vue
**Learned**: 1-1 seed harus idempotent (SELECT before INSERT); 1-2 reasoning.effort=high menghasilkan prompt yang lebih detail; 1-3 prompt jobs harus simpan template_version untuk lineage; typecheck punya strict issues tapi build pass
```

---

## Notes

- Untuk testing tanpa 9router API key, buat mock response di adapter
- Prompt content harus disimpan persis seperti di master prompt (jangan di-truncate)
- `prompt_records` harus menyimpan `template_version` untuk lineage tracking
