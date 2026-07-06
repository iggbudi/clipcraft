---
type: sprint
sprint: 2
title: "Sprint 2 — Asset Upload & Library"
status: completed
priority: highest
created: 2026-07-06
tags:
  - sprint
  - upload
  - asset
  - library
  - r2
---

# Sprint 2 — Asset Upload & Library

> Implementasi unggah file (referensi aktor/produk/tempat), penyimpanan di R2 atau local FS, dan halaman Library.

---

## Tasks

### 2-1: Local File Storage Helper
- [x] Buat `server/utils/media-store.ts`
- [x] Fungsi: `saveFile()`, `deleteFile()`, `getFilePath()`, `validateFile()`, `sanitizeFilename()`
- [x] Struktur penamaan: `storage/media/{projectId}/{assetId}.{ext}`

### 2-2: Asset Upload Endpoint
- [x] `POST /api/assets/upload` — multipart form upload
- [x] Validasi: max 20MB, tipe file yang diizinkan
- [x] Simpan file ke storage, insert metadata ke tabel `assets`
- [x] Return: asset record dengan URL preview

### 2-3: Asset CRUD Endpoints
- [x] `GET /api/assets?projectId=X` — list asset per project
- [x] `GET /api/assets/:id` — detail asset
- [x] `PATCH /api/assets/:id` — update type/assignment (actor/product/place)
- [x] `DELETE /api/assets/:id` — hapus file + metadata

### 2-4: UploadPicker Component
- [x] Buat `app/components/UploadPicker.vue`
- [x] Props: `projectId`, `accept`, `label`, `type`
- [x] Behavior: drag & drop + click to upload
- [x] Emit: `@uploaded(asset)` setelah sukses
- [x] Show progress bar dan error message

### 2-5: MediaCard Component
- [x] Buat `app/components/MediaCard.vue`
- [x] Props: `asset`, `selectable`, `selected`, `showActions`, `showAssign`
- [x] Preview: image thumbnail, audio player, video player
- [x] Actions: select, assign to role, delete

### 2-6: Library Page
- [x] Update `app/pages/library.vue`
- [x] Fetch: `GET /api/assets?projectId=X`
- [x] Filter by: type (actor/product/place/extra/generated)
- [x] Grid layout dengan `MediaCard`
- [x] Actions: preview, assign role, delete
- [x] Empty state: "No assets uploaded yet"

### 2-7: Project Workspace — References Section
- [x] Update `app/pages/projects/[id].vue`
- [x] Tampilkan section "References" dengan grouped assets (actor, product, place, extra)
- [x] Upload action per group menggunakan `UploadPicker`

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

## Quality Gate Sprint 2

| Check | Command | Expected |
|-------|---------|----------|
| Typecheck | `npm run typecheck` | EXIT 0 |
| Build | `npm run build` | EXIT 0 |
| Upload | Upload image via UI | File saved in `storage/media/`, asset in DB |
| Library | Visit `/library` | Uploaded assets visible with preview |
| Delete | Delete an asset | File removed, DB record deleted |
| Project | Visit `/projects/:id` | References section shows grouped assets |

### Security Checklist Sprint 2
- [ ] File type validation (whitelist: jpg, png, gif, webp, mp3, mp4)
- [ ] File size limit (max 20MB)
- [ ] Filename sanitization (prevent path traversal)
- [ ] Upload endpoint tidak menerima executable files
- [ ] CORS configuration untuk upload endpoint

### Progress Log

> Append-only. Setiap update diberi timestamp.

```markdown
### Sprint 2 — Asset Upload & Library
**What**: Implemented Sprint 2 (7/7 tasks, all complete)
**Why**: Upload & library adalah dasar untuk semua referensi — tanpa ini, tidak ada input untuk prompt/image
**Where**: server/utils/media-store.ts, server/routes/api/assets/{upload,index}.ts, server/routes/api/media/[...path].ts, app/components/UploadPicker.vue, app/components/MediaCard.vue, app/pages/library.vue, app/pages/projects/[id].vue
**Learned**: 2-1 local FS storage cukup untuk MVP Termux; 2-2 filename harus di-sanitize untuk prevent path traversal; 2-4 drag & drop UX lebih baik dari click-only; Nuxt auto-imports untuk server/utils
```

---

## Notes

- Di Termux, local FS storage cukup untuk MVP
- R2 integration bisa ditambahkan nanti (ganti `media-store.ts` backend)
- Pastikan upload file tidak menyimpan path absolut di DB (gunakan relative path)
- Ukuran file max 20MB cukup untuk referensi gambar/audio pendek
