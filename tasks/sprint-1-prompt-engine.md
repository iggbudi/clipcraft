---
type: sprint
sprint: 1
title: "Sprint 1 — Prompt Engine & Template Store"
status: pending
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
- [ ] Copy 6 master prompt dari folder `prompts/` ke tabel `prompt_templates`:
  - `character_sheet_prompt_v1`
  - `environment_sheet_prompt_v1`
  - `product_sheet_prompt_v1`
  - `scene_generator_v1`
  - `audio_script_v1`
  - `seedance2_video_prompt_v1`
- [ ] Buat `server/plugins/seed-prompts.ts` — insert jika belum ada (idempotent)
- [ ] Setiap seed menyimpan: `key`, `title`, `content` (isi prompt), `version=1`
- [ ] Insert juga ke `prompt_template_versions` (immutable copy)

### 1-2: Prompt LLM Adapter (9router)
- [ ] Buat `server/utils/prompt-llm.ts`
- [ ] Fungsi `callPromptLlm(params)`:
  - `model` dari config (default `PROMPT_LLM_MODEL`)
  - `messages`: system = master prompt, user = input user + reference metadata
  - `reasoning.effort = "high"` jika `PROMPT_LLM_REASONING_EFFORT=high`
  - `temperature`: 0.3–0.5
  - Response: text atau JSON (tergantung prompt)
- [ ] Handle error: timeout, rate limit, invalid response
- [ ] Return: `{ text, model, provider, usage }`

### 1-3: Prompt Job Runner
- [ ] Buat helper `createPromptJob(projectId, kind, payload)` di `server/utils/jobs.ts`
  - Insert ke tabel `jobs` dengan status `queued`
  - Kind: `prompt_character`, `prompt_product`, `prompt_environment`, `prompt_scene`, `prompt_storyboard`, `prompt_audio_script`, `prompt_video`
- [ ] Buat `server/utils/runner.ts` — process `prompt` jobs:
  - Ambil template dari `prompt_template_versions`
  - Call `prompt-llm.ts`
  - Simpan hasil ke `prompt_records`
  - Update job status ke `completed`
  - Jika gagal: status `failed`, simpan error di `job_events`

### 1-4: Prompt API Endpoints
- [ ] `POST /api/prompts/character` — queue character sheet prompt job
- [ ] `POST /api/prompts/product` — queue product sheet prompt job
- [ ] `POST /api/prompts/environment` — queue environment sheet prompt job
- [ ] `POST /api/prompts/scene` — queue scene generator prompt job
- [ ] `POST /api/prompts/storyboard` — queue storyboard prompt job
- [ ] `POST /api/prompts/audio-script` — queue audio script prompt job
- [ ] `POST /api/prompts/video` — queue Seedance 2 video prompt job
- [ ] Validasi input dengan Zod
- [ ] Return: `{ jobId, status: "queued" }`

### 1-5: useStudio Composable — Prompt Actions
- [ ] Buat `app/composables/useStudio.ts`
- [ ] State: `selectedProject`, `projects`, `jobs`, `promptRecords`
- [ ] Actions:
  - `fetchProjects()`
  - `fetchPromptRecords(projectId)`
  - `queuePrompt(type, projectId, payload)`
- [ ] Semua fetch via `useFetch` dengan error handling

### 1-6: Settings Page — Prompt Template Viewer
- [ ] Update `app/pages/settings.vue`
- [ ] Tampilkan daftar prompt templates dari `/api/settings`
- [ ] Tampilkan status: 9router connected/disconnected
- [ ] Editable: belum (read-only di V1)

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
- [ ] API key 9router tidak di-expose ke client
- [ ] Input validation di semua prompt endpoints (Zod)
- [ ] Prepared statements untuk DB queries
- [ ] Safe logging — redact API keys di log
- [ ] Prompt injection prevention (sanitize user input sebelum kirim ke LLM)

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 1 — Prompt Engine & Template Store
**What**: Implemented Sprint 1 (6/6 tasks, all complete)
**Why**: Prompt engine adalah core pipeline — tanpa ini, tidak ada generasi media
**Where**: server/plugins/seed-prompts.ts, server/utils/prompt-llm.ts, server/utils/jobs.ts, server/utils/runner.ts, server/routes/api/prompts/*.ts, app/composables/useStudio.ts, app/pages/settings.vue
**Learned**: 1-1 seed harus idempotent (INSERT OR IGNORE); 1-2 reasoning.effort=high menghasilkan prompt yang lebih detail; 1-3 prompt jobs harus simpan template_version untuk lineage
```

---

## Notes

- Untuk testing tanpa 9router API key, buat mock response di adapter
- Prompt content harus disimpan persis seperti di master prompt (jangan di-truncate)
- `prompt_records` harus menyimpan `template_version` untuk lineage tracking
