# Sprint 11 — Video Generation Integrity

**Created:** 2026-07-12  
**Status:** Completed  
**Priority:** P0 incident remediation  
**Goal:** Memastikan setiap video hanya dibuat dari context project, aset approved, storyboard, dan audio yang benar-benar dikirim serta dapat dibuktikan pada payload aktual.

## Incident Baseline

Audit runtime menemukan video final bertema `FitPro`/workout dengan talent pria, sedangkan project aktif adalah iklan aplikasi AI Video Maker untuk UMKM dengan talent perempuan Indonesia. Prompt final hanya meminta materi yang belum diberikan, `referenceAssetIds` kosong, dan fitted audio tidak dikirim oleh adapter Grok. Track audio video final memiliki normalized correlation `-0.00346` terhadap fitted audio approved.

## Definition of Done

- Video provider tidak pernah dipanggil ketika context wajib kosong, kontradiktif, atau belum approved.
- Prompt video memuat snapshot brief, scene, storyboard, identity, durasi, dan audio script/timing yang tepat.
- Semua referensi visual yang dinyatakan dipakai benar-benar muncul pada payload provider aktual.
- Audio final identik dengan fitted audio approved atau memiliki transformasi yang tercatat dan terverifikasi.
- Lineage membedakan input yang direncanakan, input yang dikirim, dan output yang diterima.
- Regression test membuktikan kasus incident `FitPro` tidak dapat lolos lagi.

## P0 — Containment dan Fail-Closed

### 11.1 Blokir generation video yang tidak memiliki input lengkap — S

- [x] Tambahkan server-side preflight sebelum membuat job/provider call.
- [x] Wajibkan active scene, storyboard asset, fitted audio, dan identity assets yang dibutuhkan.
- [x] Tolak `referenceAssetIds: []` untuk provider mode yang membutuhkan visual continuity.
- [x] Tolak prompt video yang kosong, terlalu pendek, atau masih meminta pengguna memberikan bahan.
- [x] Kembalikan error terstruktur berisi dependency dan alasan yang gagal.
- [x] Pastikan preflight gagal sebelum task Kie dibuat agar tidak membakar biaya.
- [x] Nonaktifkan tombol `Buat Video` ketika preflight belum lulus.

**Acceptance:** request dengan prompt placeholder atau referensi kosong mendapat 409/422 dan tidak menghasilkan Kie task ID.

### 11.2 Hentikan status sukses palsu pada prompt dan video — S

- [x] Tambahkan status `invalid_output` atau failure reason yang setara untuk prompt semantik gagal.
- [x] Jangan menandai prompt `completed` hanya karena provider mengembalikan teks.
- [x] Jangan menandai video `needs_review` bila contract verification gagal.
- [x] Tampilkan penyebab kegagalan secara eksplisit di `/video` dan `/queue`.
- [x] Simpan event preflight/validation failure pada `job_events`.

**Acceptance:** output “Please provide the approved materials” tercatat gagal dan tidak dapat dipilih sebagai prompt aktif.

## P0 — Context dan Dependency Assembly

### 11.3 Bangun immutable video generation context di server — L

- [x] Buat service `buildVideoGenerationContext(projectId, variationKey)`.
- [x] Ambil campaign brief dan batasan klaim dari project aktif.
- [x] Ambil scene aktif lengkap: concept, timeline, dialogue, ending, dan production notes.
- [x] Ambil character, product, dan environment active versions beserta prompt/deskripsinya.
- [x] Ambil storyboard asset dan storyboard prompt yang menghasilkan asset tersebut.
- [x] Ambil fitted audio, audio script sumber, durasi aktual, dan voice metadata.
- [x] Ambil creative version serta regeneration instruction yang dipilih.
- [x] Validasi seluruh record berasal dari project dan variation yang sama.
- [x] Simpan context sebagai snapshot immutable sebelum prompt job dibuat.
- [x] Hapus ketergantungan generation terhadap state browser atau record “terbaru”.

**Acceptance:** satu snapshot server-side dapat merekonstruksi seluruh input video tanpa membaca state UI saat ini.

### 11.4 Susun prompt video dari context nyata, bukan instruksi generik — L

- [x] Ganti fallback `Generate a Seedance 2 video prompt for the scene.` dengan context terstruktur.
- [x] Pastikan runner menggunakan scene/context ID yang diterima atau hapus field mati tersebut.
- [x] Masukkan brief, scene, timeline, storyboard, identity descriptions, dan audio timing ke LLM.
- [x] Sertakan durasi dan aspect ratio pada prompt sebelum LLM dipanggil.
- [x] Sesuaikan template prompt dengan provider/model video aktif; hapus asumsi Seedance ketika runtime memakai Grok.
- [x] Terapkan batas ukuran dan trust boundary pada seluruh context.
- [x] Simpan daftar input record ID pada `prompt_records.input_refs`.
- [x] Validasi output memiliki section wajib dan menyebut konsep/produk project.

**Acceptance:** prompt final menyebut AI Video Maker/UMKM, talent approved, urutan shot, CTA, dan timing audio; tidak meminta input tambahan.

### 11.5 Terapkan reference resolution yang deterministik — L

- [x] Turunkan default video references dari active character, product, environment, dan storyboard.
- [x] Persist selection video per project dan variation sebelum submit.
- [x] Jadikan storyboard referensi wajib untuk continuity shot.
- [x] Validasi role/type setiap asset di backend, bukan hanya kepemilikan project.
- [x] Pertahankan urutan prioritas referensi saat query database dan menyusun payload.
- [x] Batasi jumlah/jenis referensi berdasarkan kemampuan provider aktif.
- [x] Jika provider hanya menerima satu image, buat strategy eksplisit: storyboard sheet atau composite reference.
- [x] Tampilkan reference yang benar-benar akan dikirim sebelum generation.
- [x] Invalidasi video approval ketika selection atau active dependency berubah.

**Acceptance:** generation satu klik selalu menghasilkan reference set non-kosong yang deterministik dan identik dengan preview UI.

## P0 — Audio dan Provider Contract

### 11.6 Pastikan fitted audio benar-benar menjadi audio final — L

- [x] Dokumentasikan capability matrix setiap video model: image reference, native audio, duration, ratio, dan limits.
- [x] Jangan mengirim field audio ke model yang tidak mendukungnya.
- [x] Untuk Grok, matikan/buang native generated audio lalu mux fitted audio menggunakan FFmpeg.
- [x] Pertahankan durasi video dan fitted audio tanpa silent truncation.
- [x] Terapkan loudness normalization yang aman dan simpan parameter transformasi.
- [x] Verifikasi output final memiliki audio stream dengan durasi sesuai target.
- [x] Tambahkan fingerprint/correlation verification terhadap fitted audio setelah mux.
- [x] Gagalkan job bila audio final tidak berasal dari fitted audio approved.
- [x] Simpan ID source audio dan checksum audio final pada lineage.

**Acceptance:** audio final terbukti berasal dari fitted audio approved; correlation/fingerprint melewati threshold yang ditetapkan.

### 11.7 Selaraskan provider mode dan payload aktual — M

- [x] Pilih text-to-video atau image-to-video dari capability dan reference set, bukan fallback diam-diam.
- [x] Tolak mode text-to-video untuk workflow yang menjanjikan identity continuity.
- [x] Upload/resolve media ke URL yang dapat diakses provider dan validasi sebelum submit.
- [x] Catat model normalized, mode, dan payload sanitized yang benar-benar dikirim.
- [x] Validasi response provider dan output URL sebelum download.
- [x] Tambahkan contract test untuk setiap model alias yang didukung.
- [x] Hapus klaim UI tentang fitur yang tidak didukung provider aktif.

**Acceptance:** mode provider eksplisit, sesuai capability, dan dapat diaudit dari generation run.

## P1 — Consistency, Lineage, dan UX Truthfulness

### 11.8 Tambahkan consistency validator lintas tahap — L

- [x] Validasi seluruh timeline selesai pada project duration.
- [x] Tolak storyboard 20 detik untuk project/audio 15 detik tanpa keputusan trim yang eksplisit.
- [x] Bandingkan environment description dengan scene/storyboard environment.
- [x] Deteksi konflik wardrobe/identity antara character sheet dan storyboard.
- [x] Deteksi konflik product/interface antara product sheet dan storyboard.
- [x] Tampilkan warning terstruktur sebelum approval, bukan setelah video dibuat.
- [x] Invalidasi downstream approval ketika konflik dependency diperbaiki.

**Acceptance:** incident 15 detik versus shot `15–20s` dan bedroom versus home-office terdeteksi sebelum video generation.

### 11.9 Pisahkan planned lineage dari actual provider lineage — M

- [x] Simpan `planned_input_snapshot` saat preflight.
- [x] Simpan `provider_request_snapshot` setelah adapter normalization dan redaction.
- [x] Simpan `provider_response_snapshot` yang aman dan task metadata penting.
- [x] Tampilkan perbedaan planned versus sent pada detail proses.
- [x] Jangan menampilkan audio/reference sebagai “digunakan” bila field tidak dikirim.
- [x] Tambahkan checksum untuk prompt, reference files, audio source, dan output.
- [x] Pastikan lineage immutable setelah provider submission.

**Acceptance:** operator dapat membuktikan field dan aset mana yang benar-benar diterima provider.

### 11.10 Perbaiki UX `/video` agar jujur dan dapat diverifikasi — M

- [x] Kembalikan panel `Input Aktif` pada alur utama, bukan hanya detail tersembunyi.
- [x] Tampilkan ringkasan scene, storyboard thumbnail, talent, product, environment, dan audio.
- [x] Tampilkan badge `akan dikirim`, `hanya untuk prompt`, atau `akan di-mux setelah generation`.
- [x] Tampilkan warning keras jika provider aktif tidak mendukung kebutuhan workflow.
- [x] Jangan menyatakan “audio digunakan otomatis” sebelum strategy mux/provider terverifikasi.
- [x] Minta konfirmasi hanya untuk override berisiko, bukan untuk jalur default yang valid.
- [x] Tampilkan preflight result dan alasan blocker dalam Bahasa Indonesia.

**Acceptance:** pengguna dapat melihat dan memahami input aktual tanpa membuka payload teknis.

## P1 — Regression, QA, dan Operasional

### 11.11 Tambahkan regression suite end-to-end untuk integritas video — XL

- [x] Unit test video context builder dengan seluruh active dependency.
- [x] Unit test prompt semantic validator terhadap placeholder/request-for-input output.
- [x] Unit test deterministic reference ordering dan role validation.
- [x] Unit test provider capability matrix dan normalized payload.
- [x] Unit test audio mux, duration, stream presence, dan fingerprint verification.
- [x] API test membuktikan invalid preflight tidak memanggil provider.
- [x] API test membuktikan prompt job memakai context snapshot, bukan latest browser state.
- [x] Integration test menyimpan planned dan actual lineage secara benar.
- [x] Browser test `/video` dengan default references dan fitted audio aktif.
- [x] Browser test empty, stale, rejected, provider mismatch, dan retry states.
- [x] Fixture incident: project AI Video Maker tidak boleh menghasilkan prompt bertema fitness.
- [x] Jalankan typecheck, unit test, production build, dan responsive browser QA.
- [x] Tambahkan security review untuk URL provider, media ownership, log redaction, dan prompt injection.
- [x] Catat hasil implementasi dan QA di `docs.md` sebelum task ditandai selesai.

**Acceptance:** test gagal bila scene/context diabaikan, references kosong, audio dibuang, atau lineage mengklaim input yang tidak dikirim.

## Dependency Order

```text
11.1 Containment ──→ 11.2 Honest Status
       │
       └──→ 11.3 Context Builder ──→ 11.4 Prompt Assembly ──→ 11.5 References
                                                        │
                                                        ├──→ 11.6 Audio
                                                        └──→ 11.7 Provider Contract

11.3 ──→ 11.8 Consistency Validator
11.6 + 11.7 ──→ 11.9 Actual Lineage ──→ 11.10 UX Truthfulness
Semua task ──→ 11.11 Regression & QA
```

## Release Gate

- [x] Tidak ada video provider call dengan prompt placeholder atau reference set kosong.
- [x] Tidak ada status `completed`/`needs_review` untuk output yang gagal contract validation.
- [x] Prompt dan actual payload memuat topik project yang benar.
- [x] Final video menggunakan fitted audio approved yang terverifikasi.
- [x] Planned input, provider request, dan output lineage dapat dibandingkan.
- [x] Duration dan cross-stage consistency checks lulus.
- [x] Typecheck, test, build, browser QA, dan security checklist lulus.

## Security Checklist

- [x] Semua ID dependency divalidasi terhadap project dan variation yang sama.
- [x] Media URL yang dikirim provider berasal dari path project-owned.
- [x] Prompt/context memiliki size limit dan trust-boundary escaping.
- [x] Provider request/response snapshot meredaksi API key, token, dan signed URL sensitif.
- [x] Dynamic SQL tetap memakai parameterized query dan allowlist role/stage.
- [x] Error provider tidak membocorkan secret atau raw user data berlebihan.
- [x] File mux/output menggunakan path yang sudah divalidasi.

## Out of Scope

- Mengembangkan model video sendiri.
- Full nonlinear video editor atau multitrack audio editor.
- Menjamin pixel-perfect identity bila provider aktif tidak mendukung reference conditioning yang memadai.
- Mengubah aset approved secara otomatis tanpa review pengguna.
