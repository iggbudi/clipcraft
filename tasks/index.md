---
type: moc
title: "ClipCraft — Sprint Index"
created: 2026-07-06
tags:
  - moc
  - sprint
  - clipcraft
---

# ClipCraft — Sprint Index

> Master index untuk semua sprint task ClipCraft.

---

## Pipeline Overview

```
Reference Upload → Prompt Generation → Media Generation → Review → Next Step
       ↓                ↓                    ↓              ↓
   [assets]      [prompt_records]      [assets/generated]  [reviews]
                                              ↓
                                        [jobs + job_events]
```

---

## Sprint List

| Sprint | Focus | Tasks | Checklist terbuka | Status |
|--------|-------|-------|-------------------|--------|
| [Sprint 0](sprint-0-setup.md) | Project setup & foundation | 7 | 0 | ✅ Selesai |
| [Sprint 1](sprint-1-prompt-engine.md) | Prompt engine & template store | 6 | 0 | ✅ Selesai |
| [Sprint 2](sprint-2-asset-upload.md) | Asset upload & library | 7 | 0 | ✅ Selesai |
| [Sprint 3](sprint-3-sheet-loop.md) | Character/Product/Environment sheet loop | 7 | 0 | ✅ Selesai |
| [Sprint 4](sprint-4-scene-storyboard.md) | Scene generator & storyboard | 6 | 0 | ✅ Selesai |
| [Sprint 5](sprint-5-audio-pipeline.md) | Audio pipeline | 6 | 4 | ⚠️ Belum selesai |
| [Sprint 6](sprint-6-video-pipeline.md) | Video pipeline (Seedance 2) | 5 | 4 | ⚠️ Belum selesai |
| [Sprint 7](sprint-7-queue-dashboard.md) | Queue, dashboard & polish | 7 | 12 | ⚠️ Belum selesai |
| [Sprint 8](sprint-8-dry-run.md) | Dry run mode | 8 | 0 | ✅ Selesai |
| [Sprint 9](sprint-9-fix-placeholders.md) | Fix placeholder pages | 16 | 0 | ✅ Selesai |
| [Sprint 10](sprint-10-promotion-workflow-improvements.md) | Promotion workflow, integrity, creative control, publish pack | 11 | 0 | ✅ Selesai |
| [Sprint 11](sprint-11-video-generation-integrity.md) | Video generation integrity, context, references, audio, lineage | 11 | 0 | ✅ Selesai |

**Total: 12 sprint, 97 tasks. Status aktual: 9 sprint selesai, 3 sprint belum selesai, 20 checklist terbuka.**

---

## Dependencies

```
Sprint 0 (Setup)
    └─→ Sprint 1 (Prompt Engine)
         └─→ Sprint 2 (Assets) — bisa paralel dengan Sprint 1
              └─→ Sprint 3 (Sheet Loop) — butuh Sprint 1 + 2
                   └─→ Sprint 4 (Scene & Storyboard)
                        └─→ Sprint 5 (Audio)
                             └─→ Sprint 6 (Video)
                                  └─→ Sprint 7 (Queue & Polish)
```

---

## Sprint Execution Protocol (10 Langkah QA Loop)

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

### Documentation Format Per Sprint

```markdown
### Sprint X — [Nama]
**What**: Implemented Sprint X (N/M tasks)
**Why**: [Alasan]
**Where**: [File yang diubah]
**Learned**: [Pembelajaran]
```

### Security Checklist (Per Sprint)

- [ ] Input validation
- [ ] XSS prevention
- [ ] SQL injection prevention
- [ ] CSRF protection
- [ ] Prepared statements
- [ ] Whitelist dynamic fields
- [ ] HTML escaping
- [ ] JSON escaping
- [ ] Safe logging (redact secrets)

### Refactor Bertahap

```
Sprint 0-2:  Page-local logic → helper functions
Sprint 3-4:  Helper → service layer
Sprint 5-6:  Service → repository pattern
Sprint 7:    QA regression + security hardening
```

**Pendekatan “Strangler Fig”** — refactor tanpa menghancurkan sistem lama.

---

## Referensi Terkait

- [[BLUEPRINT]] — Arsitektur lengkap ClipCraft
- [[PRD]] — Product requirements
- [[TECHSTACK]] — Stack teknologi
- [[referensicoding]] — Gaya sprint & best practices

---

## Planned Improvements — 2026-07-11

Sprint 10 sudah selesai dan dipindahkan ke daftar sprint utama di atas.

Sprint 11 dibuat dari audit incident `/video` pada 2026-07-12. Prioritas pertama adalah fail-closed containment, server-side generation context, reference enforcement, dan audio mux/verification sebelum pekerjaan UX lanjutan.
