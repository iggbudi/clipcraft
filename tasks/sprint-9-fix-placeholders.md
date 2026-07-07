---
type: sprint
title: "Sprint 9 — Fix Placeholder Pages"
created: 2026-07-07
tags:
  - sprint
  - clipcraft
  - fix
---

# Sprint 9 — Fix Placeholder Pages

## Overview

Fix semua halaman yang masih berupa placeholder agar fungsional dan bisa digunakan oleh user.

---

## Tasks

| # | Task | Status | Notes |
|---|------|--------|-------|
| 9.1 | Fix `projects/index.vue` — buat halaman daftar project | ✅ | List, select, delete project sudah fungsional |
| 9.2 | Verify `projects/new.vue` — form sudah fungsional | ✅ | Sudah di-fix sebelumnya |
| 9.3 | Verify `projects/[id].vue` — workspace bisa upload ref | ✅ | Sudah ada MediaCard + UploadPicker |
| 9.4 | Verify `character.vue` — ReferenceStudio terhubung | ✅ | Menggunakan ReferenceStudio component |
| 9.5 | Verify `product.vue` — ReferenceStudio terhubung | ✅ | Menggunakan ReferenceStudio component |
| 9.6 | Verify `environment.vue` — ReferenceStudio terhubung | ✅ | Menggunakan ReferenceStudio component |
| 9.7 | Verify `scene.vue` — form dan generate fungsional | ✅ | Sudah ada form dan API call |
| 9.8 | Verify `storyboard.vue` — scene select dan generate | ✅ | Sudah ada scene selection |
| 9.9 | Verify `audio.vue` — script, raw, fitted workflow | ✅ | Sudah ada 3 section workflow |
| 9.10 | Verify `video.vue` — prompt dan video submission | ✅ | Sudah ada form dan submit |
| 9.11 | Verify `library.vue` — filter dan asset list | ✅ | Sudah ada filter dan grid |
| 9.12 | Verify `queue.vue` — job list dan actions | ✅ | Sudah ada filter dan actions |
| 9.13 | Verify `settings.vue` — provider status dan dry run | ✅ | Sudah ada status cards dan toggle |
| 9.14 | Add Tutorial section di Dashboard | ✅ | Sudah ditambahkan sebelumnya |
| 9.15 | Fix project selector di sidebar | ✅ | Dropdown untuk pilih active project |
| 9.16 | Fix semua halaman workflow gunakan selected project | ✅ | character, product, environment, scene, storyboard, audio, video |

---

## Implementation Plan

### Task 9.1: Fix projects/index.vue

**What**: Buat halaman daftar project yang fungsional
**Why**: User perlu melihat, memilih, dan mengelola project yang sudah dibuat
**Where**: `app/pages/projects/index.vue`
**Features**:
- List semua project dari API
- Tampilkan nama, brief, status, step, tanggal
- Link ke project workspace
- Tombol buat project baru
- Tombol delete project

---

## Dependencies

Sprint 0-8 (semua sudah complete)
