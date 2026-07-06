---
type: rules
title: "ClipCraft — AGENTS.md"
created: 2026-07-06
tags:
  - rules
  - agents
  - clipcraft
---

# AGENTS.md — Rules untuk ClipCraft Development

> Rules ini harus diikuti oleh AI agent dan manusia saat mengembangkan ClipCraft.

---

## 📋 Aturan Umum

1. **Ikuti Sprint Execution Protocol** — 10 langkah QA untuk setiap sprint
2. **Append-only docs** — Tidak pernah hapus, hanya tambah
3. **Timestamp wajib** — Setiap update diberi tanggal
4. **Progress log** — Catat What/Why/Where/Learned setelah sprint selesai
5. **Security first** — Checklist security di setiap sprint
6. **Cek error.md** — Sebelum debugging, cek `docs/error.md` untuk solusi yang sudah diketahui

---

## 🏗️ Struktur Proyek

```
clipcraft/
├── docs/               # blueprint.md, prd.md, techstack.md
├── tasks/              # sprint-*.md, index.md, AGENTS.md
├── app/                # Nuxt 4 SPA
│   ├── pages/
│   ├── components/
│   ├── composables/
│   └── layouts/
├── server/             # Nitro API
│   ├── routes/
│   ├── utils/
│   ├── plugins/
│   └── db/migrations/
├── storage/media/      # uploaded & generated files
├── prompts/            # master prompt markdown files
└── .env
```

---

## 🔄 Sprint Workflow

### Sebelum Sprint
- [ ] Gap analysis selesai
- [ ] Prioritas ditentukan
- [ ] Tasks di-breakdown

### Selama Sprint
- [ ] Implementasi bertahap (simple → complex)
- [ ] Typecheck setiap selesai 1 task
- [ ] Unit test ditulis

### Setelah Sprint
- [ ] Typecheck pass (EXIT 0)
- [ ] Semua test pass
- [ ] Playwright QA pass
- [ ] Design compliance check
- [ ] Security check pass
- [ ] Docs updated (append-only)
- [ ] Progress log updated
- [ ] Git commit

---

## 📝 Documentation Format

### Progress Log Per Sprint

```markdown
### Sprint X — [Nama]
**What**: Implemented Sprint X (N/M tasks, detail)
**Why**: [Alasan sprint ini penting]
**Where**: [file1.ts, file2.vue, file3.ts]
**Learned**: [X-1 pembelajaran, X-2 pembelajaran, X-3 pembelajaran]
```

### Session Summary

```markdown
### Session — [Tanggal]
**Duration**: [durasi]
**Sprint**: [nomor sprint]
**Tasks Completed**: [N/M]
**Blockers**: [jika ada]
**Next Steps**: [langkah selanjutnya]
```

---

## 🔒 Security Rules

- [ ] Input validation di semua endpoints
- [ ] XSS prevention di semua user-generated content
- [ ] SQL injection prevention (prepared statements)
- [ ] API keys tidak di-expose ke client
- [ ] Safe logging — redact semua secrets
- [ ] File upload validation (type, size, filename)
- [ ] ffmpeg command injection prevention

---

## 🎯 Naming Conventions

- Folder: `lowercase-kebab-case`
- File: `lowercase-kebab-case`
- Component: `PascalCase` (UploadPicker, MediaCard)
- Composable: `useXxx` (useStudio)
- API route: `/api/resource/action`
- Database table: `snake_case` (prompt_records)

---

## 🚫 Larangan

- Jangan commit `.env` atau secrets
- Jangan hapus dokumen (append-only)
- Jangan skip security check
- Jangan fake data di dashboard
- Jangan simpan provider URL sebagai storage permanen
- Jangan skip progress log setelah sprint

---

## 📚 Dokumentasi Error

**WAJIB**: Sebelum debugging error baru, cek `docs/error.md` terlebih dahulu!

File `docs/error.md` berisi:
- Daftar error yang sudah diketahui dan solusinya
- Error spesifik Termux/Android (native modules, WASM, dll)
- Best practices untuk menghindari error umum
- Cara menambahkan error baru ke dokumentasi

Format dokumentasi error:
```markdown
## Error #N: [Judul Error]

**Tanggal**: YYYY-MM-DD
**Sprint**: Sprint X
**Severity**: Critical/High/Medium/Low
**Environment**: Termux/All

### Error Message
```
Error message lengkap
```

### Penyebab
Penjelasan kenapa error terjadi

### Solusi
Langkah-langkah untuk fix

### Catatan
Pembelajaran atau tips tambahan
```

---

*Last updated: 2026-07-06*
