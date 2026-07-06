---
type: sprint
sprint: 2
title: "Sprint 2 — Asset Upload & Library"
status: pending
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
- [ ] Buat `server/utils/media-store.ts`
- [ ] Fungsi:
  - `saveFile(buffer, filename, mime)` → simpan ke `storage/media/`, return `{ path, url }`
  - `deleteFile(path)` → hapus file dari storage
  - `getPublicUrl(path)` → return URL untuk preview
- [ ] Struktur penamaan: `storage/media/{projectId}/{assetId}.{ext}`
- [ ] Jika `R2_BUCKET` tersedia, gunakan R2; jika tidak, fallback ke local FS

### 2-2: Asset Upload Endpoint
- [ ] `POST /api/assets/upload`
- [ ] Accept: multipart form (image/*, audio/*, video/*)
- [ ] Validasi: max 20MB, tipe file yang diizinkan
- [ ] Simpan file ke storage, insert metadata ke tabel `assets`
- [ ] Field: `id`, `project_id`, `type` (actor/product/place/extra), `path`, `filename`, `mime`, `size`, `created_at`
- [ ] Return: asset record dengan URL preview

### 2-3: Asset CRUD Endpoints
- [ ] `GET /api/assets?projectId=X` — list asset per project
- [ ] `GET /api/assets/:id` — detail asset
- [ ] `PATCH /api/assets/:id` — update type/assignment (actor/product/place)
- [ ] `DELETE /api/assets/:id` — hapus file + metadata

### 2-4: UploadPicker Component
- [ ] Buat `app/components/UploadPicker.vue`
- [ ] Props: `projectId`, `accept` (image/*, audio/*, etc), `label`
- [ ] Behavior: drag & drop + click to upload
- [ ] Emit: `@uploaded(asset)` setelah sukses
- [ ] Show progress bar saat upload
- [ ] Show error message jika gagal

### 2-5: MediaCard Component
- [ ] Buat `app/components/MediaCard.vue`
- [ ] Props: `asset` (object), `selectable`, `selected`, `showActions`
- [ ] Preview: image thumbnail, audio player, video player
- [ ] Actions: select, assign to role (actor/product/place), delete
- [ ] Emit: `@select`, `@assign`, `@delete`

### 2-6: Library Page
- [ ] Update `app/pages/library.vue`
- [ ] Fetch: `GET /api/assets?projectId=X`
- [ ] Filter by: type (actor/product/place/extra/generated)
- [ ] Grid layout dengan `MediaCard`
- [ ] Actions: preview, assign role, delete
- [ ] Empty state: "No assets uploaded yet"

### 2-7: Project Workspace — References Section
- [ ] Update `app/pages/projects/[id].vue`
- [ ] Tampilkan section "References" dengan grouped assets:
  - Actor references
  - Product references
  - Place references
  - Extra references
- [ ] Upload action per group menggunakan `UploadPicker`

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
**Where**: server/utils/media-store.ts, server/routes/api/assets.ts, app/components/UploadPicker.vue, app/components/MediaCard.vue, app/pages/library.vue, app/pages/projects/[id].vue
**Learned**: 2-1 local FS storage cukup untuk MVP Termux; 2-2 filename harus di-sanitize untuk prevent path traversal; 2-4 drag & drop UX lebih baik dari click-only
```

---

## Notes

- Di Termux, local FS storage cukup untuk MVP
- R2 integration bisa ditambahkan nanti (ganti `media-store.ts` backend)
- Pastikan upload file tidak menyimpan path absolut di DB (gunakan relative path)
- Ukuran file max 20MB cukup untuk referensi gambar/audio pendek
