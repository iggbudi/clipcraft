---
type: sprint
sprint: 0
title: "Sprint 0 — Project Setup & Foundation"
status: in-progress
priority: highest
created: 2026-07-06
tags:
  - sprint
  - setup
  - foundation
---

# Sprint 0 — Project Setup & Foundation

> Scaffold ClipCraft dari nol: Nuxt 4 SPA, Turso (SQLite), folder structure, environment config, dan health check.

---

## Tasks

### 0-1: Init Nuxt 4 Project
- [x] `npx nuxi init clipcraft` di dalam folder kerja
- [x] Konfigurasi `nuxt.config.ts` dengan `ssr: false` (SPA mode)
- [x] Set `typescript` strict mode di `tsconfig.json`
- [x] Install dependencies: `@lucide/vue`, `zod`, `@libsql/client`
- [x] Pastikan `npm run typecheck` pass (EXIT 0)
- [x] Pastikan `npm run build` pass

### 0-2: Folder Structure
- [x] Buat struktur folder sesuai blueprint:
  ```
  app/pages/
  app/components/
  app/composables/
  app/layouts/
  server/routes/api/
  server/utils/
  server/plugins/
  server/db/migrations/
  storage/media/
  prompts/
  ```
- [x] Buat placeholder file agar Nuxt tidak error routing

### 0-3: Turso (SQLite) Setup
- [x] Install `@libsql/client`
- [x] Buat `server/utils/db.ts` — Turso client (mode embedded/file untuk local dev)
- [x] Buat `server/db/migrations/001_initial.sql` dengan tabel:
  - `projects`
  - `assets`
  - `prompt_templates`
  - `prompt_template_versions`
  - `prompt_records`
  - `scenes`
  - `jobs`
  - `job_events`
  - `reviews`
  - `operator_settings`
- [x] Buat `server/plugins/migrate.ts` — auto-run migrasi saat startup
- [ ] Verifikasi tabel terbuat dengan query manual

### 0-4: Environment Variables
- [x] Buat `.env.example` dengan semua variabel dari TECHSTACK
- [x] Buat `server/utils/config.ts` untuk baca env dengan validasi Zod
- [x] Pastikan secrets tidak echo ke response API

### 0-5: Health Check Endpoint
- [x] Buat `GET /api/health`
- [x] Cek: Turso connection, folder `storage/media/`, ffmpeg path, Kie key exists, 9router key exists
- [x] Return JSON status per komponen:
  ```json
  {
    "database": { "ok": true },
    "storage": { "ok": true, "path": "./storage/media" },
    "ffmpeg": { "ok": true, "path": "ffmpeg" },
    "promptLlm": { "ok": false, "reason": "API key missing" },
    "kie": { "ok": false, "reason": "API key missing" }
  }
  ```

### 0-6: Default Layout Shell
- [x] Buat `app/layouts/default.vue` dengan sidebar navigasi dan topbar
- [x] Buat `app/pages/index.vue` — Dashboard placeholder
- [x] Buat halaman placeholder untuk semua route

### 0-7: Git Init
- [ ] `git init`
- [x] Buat `.gitignore` (node_modules, .env, .nuxt, dist, data/*.db, storage/media/*)
- [ ] Commit awal: "feat: scaffold ClipCraft with Nuxt 4, Turso, and folder structure"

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

## Quality Gate Sprint 0

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Health | `curl localhost:3000/api/health` | JSON with all components |
| Routes | Visit all routes in browser | No 404, layout renders |
| DB | Query `SELECT name FROM sqlite_master WHERE type='table'` | All 10 tables exist |

### Security Checklist Sprint 0
- [x] `.env` tidak di-commit (masuk `.gitignore`)
- [x] Secrets tidak echo ke API response
- [x] Input validation di health endpoint
- [x] Prepared statements untuk DB queries

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 0 — Project Setup & Foundation
**What**: Implemented Sprint 0 (6/7 tasks, git init pending)
**Why**: Foundation untuk semua sprint berikutnya — Nuxt, Turso, folder structure, health check
**Where**: nuxt.config.ts, server/utils/db.ts, server/utils/config.ts, server/plugins/migrate.ts, server/routes/api/health.ts, server/db/migrations/001_initial.sql, app/layouts/default.vue, app/pages/*.vue, .env.example, .gitignore
**Learned**: 0-1 @libsql/client butuh --force di Android (Termux) karena platform check; 0-3 auto-migrate via plugin lebih simpel dari manual migration runner; 0-5 health check harus cek semua provider sekaligus agar UX jelas; typecheck & build pass
```

---

## Notes

- Gunakan Turso embedded mode (`file:./data/clipcraft.db`) untuk development lokal di Termux
- Tidak perlu Turso cloud account untuk Sprint 0
- ffmpeg sudah tersedia di Termux via `pkg install ffmpeg`
- Fokus pada foundation yang solid; jangan skip health check
