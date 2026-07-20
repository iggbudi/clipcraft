# Sprint 10 — Promotion Workflow Improvements

**Created:** 2026-07-11  
**Status:** Complete  
**Goal:** Mengubah ClipCraft dari kumpulan studio AI menjadi workflow kampanye yang memandu pengguna dari brief promosi sampai video siap tayang.

## Progress Checkpoint — 2026-07-11

- P0 selesai untuk campaign brief, workspace/next-action, approval gate backend, versioning aktif, generation run immutable, ownership validation, dan invalidasi approval downstream.
- P1 selesai untuk creative editor, pemilihan referensi per variasi, review checklist terstruktur, regeneration instruction, serta validasi role referensi.
- P2 selesai untuk Publish Pack, variasi A/B, artefak caption/VTT/manifest, durable FFmpeg render job, subtitle/CTA/logo overlay, cover extraction, lineage, dan download hasil.
- Feedback job selesai untuk toast non-blocking, background job tracker, dan notifikasi proses selesai/gagal.
- Batch UX sudah melokalkan navigasi serta alur Library, Scene, Storyboard, Audio, Video, Queue, Settings, dan Reference Studio; metadata model/provider pada preview dipindahkan ke bagian `Lanjutan`.
- QA final: typecheck, production build, unit test, browser Video approval, browser state alternatif, dan responsive desktop/mobile lulus.
- Seluruh 75 item implementasi, dokumentasi, keamanan, dan QA Sprint 10 selesai.

## Definition of Done

- Pengguna selalu melihat tahap aktif, blocker, dan satu tindakan berikutnya.
- Setiap generation memakai input dan versi yang terlihat serta tersimpan.
- Output downstream tidak dapat dibuat dari dependency wajib yang belum disetujui.
- Brief memuat kebutuhan promosi, platform, brand, dan batasan klaim.
- Video approved dapat dilanjutkan ke paket publikasi.
- Typecheck, build, tests, browser QA, dan security checklist lulus.

## P0 — Workflow dan Integritas Produksi

### 10.1 Campaign brief berorientasi promosi — M

- [x] Tambahkan objective: awareness, engagement, conversion, atau leads.
- [x] Tambahkan platform: TikTok, Reels, Shorts, marketplace, atau lainnya.
- [x] Tambahkan format: UGC, testimonial, demo, problem-solution, atau showcase.
- [x] Tambahkan USP, pain point, mandatory/prohibited claims, CTA, bahasa, dan destination.
- [x] Tambahkan guideline logo, warna, tone, kata wajib, dan kata terlarang.
- [x] Tambahkan validasi client/server dan migration backward-compatible.

**Acceptance:** brief lama tetap dapat dibuka dan scene prompt menerima snapshot brief lengkap.

### 10.2 Campaign workspace dan next-action engine — L

- [x] Ubah `/projects/:id` menjadi pusat workflow, bukan hanya halaman upload.
- [x] Tampilkan Brief → Assets → Identity Sheets → Concept → Storyboard → Voice → Video → Publish.
- [x] Terapkan status `blocked`, `ready`, `generating`, `needs_review`, dan `approved`.
- [x] Hitung status dari data nyata dan tampilkan alasan blocker.
- [x] Tampilkan satu primary CTA untuk tindakan berikutnya.
- [x] Buat link sidebar benar-benar nonaktif ketika prerequisite belum tersedia.
- [x] Pastikan `current_step` tidak stale.

**Acceptance:** pengguna baru dapat menyelesaikan workflow tanpa menebak menu berikutnya.

### 10.3 Approval dependency enforcement — L

- [x] Definisikan dependency wajib setiap tahap dalam satu modul domain.
- [x] Simpan approval aktif untuk sheets, scene, storyboard, audio, dan video.
- [x] Validasi prerequisite di backend sebelum job/provider call.
- [x] Kembalikan error terstruktur berisi dependency yang kurang.
- [x] Samakan disabled state UI dengan aturan backend.
- [x] Cegah output rejected dipilih otomatis oleh downstream step.

**Acceptance:** API tidak dapat melewati gate dan tidak menimbulkan biaya provider saat prerequisite gagal.

### 10.4 Active version dan lineage lengkap — L

- [x] Tambahkan `generation_run`/`variation` sebagai snapshot immutable input.
- [x] Simpan active/approved version per tahap.
- [x] Hubungkan brief, scene, references, sheets, storyboard, audio, prompt, job, dan video.
- [x] Hentikan pemilihan record hanya berdasarkan “terbaru”.
- [x] Tampilkan versi dan input aktif sebelum Generate/Regenerate.
- [x] Tampilkan lineage lengkap pada video dan library.

**Acceptance:** setiap video dapat ditelusuri ke semua input dan versi yang tepat.

## P1 — Kontrol Kreatif dan UX Operator

### 10.5 Structured creative editor — L

- [x] Buat editor hook, spoken copy, on-screen copy, CTA, shot list, dan notes.
- [x] Sediakan Save Draft, Save Version, dan Generate from This Version.
- [x] Izinkan edit prompt storyboard, audio, dan video.
- [x] Tampilkan perbandingan minimal antara dua versi.
- [x] Tandai versi sebagai output AI atau edit operator.

**Acceptance:** perubahan tidak menghapus versi sebelumnya dan generation menunjuk versi terpilih.

### 10.6 Reference selection per generation — M

- [x] Tampilkan thumbnail semua input tepat sebelum generate.
- [x] Beri rekomendasi tanpa memilih asset secara tersembunyi.
- [x] Validasi reference role sesuai tahap.
- [x] Persist selection per project dan variation.
- [x] Konfirmasi perubahan dependency bila output downstream sudah ada.

**Acceptance:** pengguna mengetahui persis asset yang dikirim ke provider.

### 10.7 Review UX dan regeneration notes — M

- [x] Ganti native `alert()` dengan toast dan inline errors.
- [x] Tambahkan rejection reason dan regeneration instruction.
- [x] Tambahkan checklist identitas, logo, label, lokasi, pacing, pronunciation, dan claims.
- [x] Jangan gunakan polling panjang yang mengunci halaman.
- [x] Tambahkan notifikasi job selesai.

**Acceptance:** alasan reject tersimpan dan bisa dipakai pada regenerasi berikutnya.

### 10.8 Konsistensi bahasa dan progressive disclosure — S

- [x] Gunakan Bahasa Indonesia konsisten pada workflow utama.
- [x] Pindahkan provider, model, task ID, dan raw payload ke Advanced.
- [x] Ubah tutorial panjang menjadi help drawer dan contextual empty states.
- [x] Standarkan istilah produk.
- [x] Lakukan responsive QA pada workspace dan editor.

## P2 — Output Siap Tayang

### 10.9 Publish Pack — XL

- [x] Tambahkan subtitle track dan opsi burned-in subtitle.
- [x] Tambahkan on-screen CTA, logo, end card, dan safe-area preview.
- [x] Tambahkan cover/thumbnail selection.
- [x] Buat preset 9:16, 1:1, dan 16:9.
- [x] Generate caption posting dan metadata kampanye.
- [x] Sediakan penamaan file konsisten dan download paket.
- [x] Pertahankan lineage semua hasil turunan.

**Acceptance:** video approved menghasilkan paket dasar siap unggah tanpa aplikasi lain.

### 10.10 Variasi hook dan A/B testing — M

- [x] Duplikasi variation tanpa mengulang identity sheets.
- [x] Buat beberapa hook/CTA dari brief yang sama.
- [x] Tampilkan perbedaan dan aset yang dipakai bersama.
- [x] Labeli hipotesis hook, audience angle, offer, atau visual opening.

**Acceptance:** minimal tiga variasi dapat dibuat tanpa kehilangan lineage.

### 10.11 Dokumentasi implementasi aktual — S

- [x] Ganti README starter dengan setup dan workflow ClipCraft.
- [x] Pisahkan arsitektur target dari implementasi lokal saat ini.
- [x] Dokumentasikan SQLite/local media versus Postgres/R2 target.
- [x] Dokumentasikan state machine, approval rules, dan variation model.
- [x] Perbarui PRD setelah keputusan final.

## Dependency Order

```text
10.1 Brief → 10.2 Workspace → 10.3 Approval → 10.4 Version/Lineage
                                              ├→ 10.5 Creative Editor
                                              ├→ 10.6 References
                                              └→ 10.7 Review UX
                                                   ├→ 10.9 Publish Pack
                                                   └→ 10.10 A/B Variations
```

10.8 dan 10.11 dikerjakan bertahap; dokumentasi final setelah model domain stabil.

## QA Checklist

- [x] Migration lulus pada database baru dan existing.
- [x] Typecheck dan production build lulus.
- [x] Unit test status pipeline dan dependency matrix lulus.
- [x] API test membuktikan approval gate tidak dapat dilewati.
- [x] Browser QA project baru sampai video approval lulus.
- [x] Browser QA empty, failed, retry, rejected, dan stale-version states lulus.
- [x] Responsive QA desktop dan mobile lulus.

## Security Checklist

- [x] Validasi tipe dan panjang semua brief/review fields di server.
- [x] Render user-generated content aman dari XSS.
- [x] Gunakan parameterized queries.
- [x] Jangan ekspos secret melalui browser, payload, atau log.
- [x] Validasi project ownership dan reference role di server.
- [x] Validasi path pada file export.
- [x] Sertakan mandatory/prohibited claims dalam generation snapshot.

## Out of Scope

- Public SaaS, billing, teams, dan organization management.
- Full nonlinear video editor atau multitrack DAW.
- Analytics iklan langsung dari platform distribusi.
- Provider/model marketplace.
