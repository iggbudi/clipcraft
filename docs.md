# ClipCraft Engineering Notes

## 2026-07-14 — Nuxt DevTools dinonaktifkan

- Nuxt DevTools dinonaktifkan pada konfigurasi development untuk mengurangi waktu startup dan menghilangkan peringatan modul DevTools yang lambat.
- DevTools dapat diaktifkan kembali dengan mengubah `devtools.enabled` menjadi `true` di `nuxt.config.ts`.

## 2026-07-12 — Sprint 11.11 Video Integrity Regression & QA

- Ringkasan: menutup Sprint 11 dengan regression suite terpadu untuk immutable context, semantic prompt, deterministic references, provider contract, fitted-audio verification, actual lineage, browser states, dan fixture insiden FitPro.
- Temuan dan perbaikan: semantic validator sebelumnya dapat menganggap istilah project di section `[NEGATIVE]` sebagai kecocokan positif; pencocokan project/product kini hanya memakai bagian prompt sebelum `[NEGATIVE]`. Poller juga diberi in-flight guard agar job queued tidak diproses bersamaan pada interval pendek.
- Security review: file reference dan fitted audio kini wajib berada di subdirektori project pemilik melalui `getProjectFilePath`; test mencakup URL provider/SSRF boundary, ownership media, redaksi secret/signed URL/raw prompt, bounded parameterized IDs, dan prompt-injection trust boundary.
- E2E/API QA: invalid preflight dan prompt FitPro terbukti menghasilkan nol video provider call; perubahan scene live setelah snapshot tidak mengubah context yang dikirim ke LLM; planned/request/response lineage, checksum, reference aktual, dan klaim audio aktual diverifikasi.
- Browser QA: `/video` memuat empat default reference, satu storyboard yang benar-benar dikirim, fitted audio dengan strategi mux, preflight siap, blocker provider mismatch, serta layout 375x812 tanpa overflow. Empty/filter, failed/retry, rejected, stale invalidation, dan approval flow juga lulus.
- Verifikasi: 85 unit/regression test lulus; `npm run typecheck`, production `npm run build`, `qa:video-preflight`, `qa:browser-states`, dan `qa:browser-video` lulus. Browser in-app tidak tersedia pada sesi ini, sehingga browser QA dijalankan dengan Playwright headless terisolasi.

## 2026-07-12 - Contextual Creative Editor Autofill

- Editor Kreatif pada tahap karakter, produk, dan lingkungan kini otomatis diisi dari prompt AI terbaru.
- Field storyboard yang membingungkan (pembuka, naskah, teks layar, CTA, dan shot) disembunyikan pada tahap identitas.
- Tombol **Isi dari hasil AI** tersedia untuk mengembalikan editor ke keluaran AI terbaru tanpa menimpa record sumber.

## 2026-07-12 - Character Image Generation Feedback

- Ringkasan: tombol **Buat Gambar** kini tetap loading sampai job Kie selesai atau gagal.
- Akar masalah: state loading sebelumnya dimatikan segera setelah job dibuat, sehingga UI tampak tidak merespons dan memungkinkan klik berulang.
- Perbaikan: tombol dikunci selama job aktif, menampilkan spinner, durasi tunggu, dan pesan proses; tombol **Buat Ulang** ikut dikunci.
- QA: regression test dan typecheck dijalankan.

## 2026-07-11 - Character Prompt Auto Refresh

- Ringkasan: membuat konten `/character` otomatis menampilkan prompt terbaru segera setelah job **Buat Prompt** selesai.
- Akar masalah: UI memakai jeda tetap dua detik lalu hanya mengambil prompt satu kali, sehingga job yang memerlukan waktu lebih lama selesai tanpa memicu pembaruan halaman.
- Perbaikan: mengganti jeda tetap dengan pemantauan `jobId`; prompt terbaru diambil saat job berstatus selesai atau siap direview, dan status loading dihentikan saat job gagal.
- QA: typecheck, production build, test suite, dan diff check dijalankan.
- Keamanan: perubahan hanya mengatur sinkronisasi status UI; validasi input, penyimpanan secret, query SQL, dan data browser tidak berubah.

## 2026-07-11 - Character Prompt LLM 404

- Ringkasan: memperbaiki kegagalan LLM 404 saat tombol **Buat Prompt** pada menu `/character` dijalankan.
- Akar masalah: konfigurasi OpenAI memakai model provider lain `gpt-5.6-terra`; adapter juga selalu menambahkan `/v1`, sehingga base URL kompatibel yang sudah mengandung `/v1` dapat menghasilkan path ganda `/v1/v1/chat/completions`.
- Perbaikan: konfigurasi runtime OpenAI memakai `gpt-5.5`; builder endpoint kini menormalkan trailing slash dan satu suffix `/v1`; `.env.example` tidak lagi memuat kredensial nyata.
- QA: unit test URL mencakup base URL dengan dan tanpa `/v1`; typecheck, test suite, production build, dan diff check dijalankan.
- Keamanan: API key tetap server-side; secret contoh dihapus; request body dan SQL tidak berubah; error provider tetap melalui redaksi credential.

## 2026-07-11 - Sprint 4 Scene Security Hardening

- Ringkasan: menyelesaikan empat checklist keamanan Sprint 4 untuk sanitasi Scene, validasi JSON terstruktur, ownership project, dan prepared statements CRUD.
- Akar masalah: handler monolitik Scene menduplikasi route khusus dan menyediakan operasi tanpa project scope; output LLM hanya di-`JSON.parse` lalu kegagalannya diabaikan; field Scene tidak berbatas atau disanitasi.
- Perbaikan: mengganti route monolitik dengan list route khusus; mewajibkan project scope pada detail/edit/select; menambahkan schema output Scene, batas struktur/depth, sanitasi markup/control character, fallback JSON array aman, serta menjadikan output provider invalid sebagai job failure.
- QA: 13 unit test lulus termasuk XSS/structured JSON; typecheck, production build, Scene list HTTP, negative ownership HTTP, dan `git diff --check` lulus.
- Keamanan: seluruh Scene CRUD menggunakan SQL statis atau kolom update dari whitelist dengan value parameter binding; output LLM dan edit pengguna disanitasi sebelum persist; scene project lain tidak dapat dibaca, diubah, atau dipilih tanpa project ID yang cocok.

## 2026-07-11 - Sprint 3 Sheet Loop Security Hardening

- Ringkasan: menyelesaikan lima checklist keamanan Sprint 3 untuk kerahasiaan Kie key, validasi generate, ownership aset, authorization review, dan redaksi Kie task ID.
- Akar masalah: generate image belum membatasi ID/jumlah referensi secara ketat; runner mengambil reference path hanya berdasarkan ID; review dapat dimutasi hanya dengan job ID melalui dua handler duplikat; serta task ID/provider error dapat masuk ke error/log/UI.
- Perbaikan: memperketat Zod generate image; menambahkan project scope pada lookup runner; mewajibkan `projectId` pada review dan mencocokkannya dengan job; menghapus route review legacy; memperbarui seluruh caller; serta meredaksi credential/task ID dari diagnostic Kie sambil mempertahankan task ID pada metadata lineage internal.
- QA: sepuluh unit test, typecheck, production build, browser QA video approval, negative authorization HTTP test, client-bundle secret scan, dan `git diff --check` lulus.
- Keamanan: foreign-project review ditolak 404; reference lintas project ditolak pada route dan runner; API key hanya berada di server; error provider dibatasi/redaksi dan tidak memaparkan task ID ke client/log.

## 2026-07-11 - Sprint 2 Upload Security Hardening

- Ringkasan: menyelesaikan lima checklist keamanan upload Sprint 2 untuk whitelist format, batas 20 MB, sanitasi path/filename, penolakan executable, dan CORS.
- Akar masalah: validator lama masih mengizinkan SVG serta format tambahan, mempercayai MIME dan ekstensi tanpa memeriksa signature, memakai `projectId` langsung sebagai direktori, dan belum memiliki kebijakan CORS eksplisit.
- Perbaikan: membatasi upload ke JPG/JPEG, PNG, GIF, WebP, MP3, dan MP4; memverifikasi pasangan ekstensi–MIME dan magic bytes; mengunci ID/path media; memastikan project ada sebelum write; serta menerapkan same-origin upload dengan preflight terbatas.
- QA: sepuluh unit test lulus termasuk MIME spoofing, executable/SVG rejection, batas 20 MB, path traversal, dan CORS; typecheck, production build, dan `git diff --check` lulus.
- Keamanan: file tidak ditulis sebelum ownership/project, path, ukuran, ekstensi, MIME, dan signature valid; operasi read/delete/stats juga menolak path di luar media root; origin asing mendapat HTTP 403.

## 2026-07-11 - Sprint 1 Prompt Security Hardening

- Ringkasan: menyelesaikan lima checklist keamanan Sprint 1 untuk kerahasiaan API key, validasi input, query parameterized, redaksi error, dan mitigasi prompt injection.
- Akar masalah: public config dan query database sudah aman, tetapi schema prompt belum membatasi ukuran/jumlah input, data pengguna belum dipisahkan sebagai konten tak tepercaya, dan body error provider dapat diteruskan mentah ke job event/error.
- Perbaikan: menambahkan batas/strict Zod pada prompt, audio-script, video-prompt, dan scene generation; membungkus input/referensi dalam trust boundary dengan instruksi sistem; menghapus control character/closing tag; serta meredaksi credential dan membatasi panjang error provider.
- QA: enam unit test lulus termasuk tiga test keamanan prompt; `npm run typecheck`, production build, dan `git diff --check` lulus.
- Keamanan: API key tetap hanya digunakan server-side dan public config hanya mengirim status konfigurasi/model; seluruh nilai query prompt tetap memakai binding parameter; input dibatasi sebelum persist/provider call; error provider tidak dapat memantulkan key ke database/log/client.

## 2026-07-11 - Sprint 0 Manual Schema Verification

- Ringkasan: menyelesaikan TODO terakhir Sprint 0 dengan query langsung ke `sqlite_master` setelah menjalankan migration awal pada database in-memory.
- Akar masalah: schema sudah diuji oleh migration QA umum, tetapi daftar 10 tabel awal belum pernah dibandingkan secara eksplisit dan repeatable dengan kontrak Sprint 0.
- Perbaikan: `scripts/migration-qa.mjs` kini menjalankan `001_initial.sql` secara terisolasi dan memastikan tepat 10 tabel wajib tersedia; Sprint 0 ditandai selesai.
- QA: `npm run qa:migrations` lulus untuk query schema awal, fresh database, existing-data upgrade, dan rerun idempotent; `git diff --check` juga dijalankan.
- Keamanan: pemeriksaan memakai database in-memory, tidak membaca atau mengubah database/data pengguna, tidak mengakses provider/network/secret, dan seluruh nama tabel berasal dari migration statis.

## 2026-07-11 - Sinkronisasi Status Seluruh Sprint

- Ringkasan: indeks sprint kini menandai status berdasarkan checklist aktual, menampilkan jumlah checklist terbuka, serta memasukkan Sprint 8 dan Sprint 10 ke daftar utama.
- Akar masalah: indeks menyatakan Sprint 0–7 selesai walaupun masih ada 40 checklist verifikasi/keamanan yang belum dicentang; Sprint 8 hilang dari indeks dan jumlah task Sprint 9 masih 14 walaupun tabelnya memiliki 16 task.
- Perbaikan: menandai Sprint 0–7 sebagai belum selesai, Sprint 8–10 sebagai selesai, mengoreksi total menjadi 11 sprint/86 task, dan mencatat 40 checklist terbuka.
- QA: jumlah checklist dihitung langsung dari seluruh `tasks/sprint-*.md`; struktur Markdown dan `git diff --check` diverifikasi.
- Keamanan: perubahan hanya dokumentasi status; tidak mengubah runtime, input, query, rahasia, atau data browser.

## 2026-07-11 - Sprint 10 Responsive QA Completion

- Ringkasan: memvalidasi ulang workspace dan Creative Editor pada viewport desktop 1440x900 dan mobile 375x812, lalu menutup checklist Sprint 10.
- Akar masalah: perbaikan responsive dan harness Playwright sudah tersedia, tetapi status TODO masih terbuka karena hasil QA belum diselaraskan ke checklist.
- Perbaikan: menjalankan `npm run qa:responsive` terhadap build produksi, menandai seluruh 75 item Sprint 10 selesai, dan memperbarui status Sprint menjadi `Complete`.
- QA: tidak ditemukan horizontal overflow; brief workspace memakai dua kolom di desktop dan satu kolom di mobile; editor berukuran 1070px di desktop dan 293px di mobile dalam viewport masing-masing.
- Keamanan: perubahan hanya pada dokumentasi/checklist; tidak ada input, endpoint, query, rahasia, atau data browser yang berubah.

## 2026-07-07 - Kie Audio Voice Needs Fallback Normalization

### Problem

Kie still returned:

```text
Kie audio API error (500): This voice is not within the range of allowed options
```

even after selecting Rachel/Alloy or Nova.

### Cause

The active Kie model/account may accept a different voice format than the static docs examples. Some responses reject voice IDs, while older examples show names such as `Rachel`. The app also needed to normalize direct user-facing values such as `rachel` in addition to internal UI aliases such as `alloy`.

### Fix

- Rewrote `server/utils/kie.ts` cleanly to remove stale voice-normalization references.
- Added model-aware voice candidate generation for aliases, names, and voice IDs.
- Audio submit now retries the next voice candidate when Kie returns the provider voice-range error.
- Final failure includes the tried voice candidates so the next allowed voice can be diagnosed without exposing credentials.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Ran fake Kie audio server that rejects the first voice candidate and accepts fallback `Rachel`.
- Verified `submitKieAudioJob({ voice: "rachel" })` tried `21m00Tcm4TlvDq8ikWAM` then `Rachel`, and returned task id on fallback.

### Security Check

- Voice candidates are static public voice identifiers/names, not secrets.
- Retry uses the same configured Kie base URL and server-side API key.
- No Authorization header, provider key, or full script body is logged.

## 2026-07-07 - Kie Audio Rejected Premade Voice Names

### Problem

Audio generation still failed after choosing Alloy and Nova:

```text
Kie audio API error (500): This voice is not within the range of allowed options
```

### Cause

The app mapped UI voice choices to ElevenLabs premade voice names (`Rachel`, `Bella`, etc.). Kie rejected those names for the active audio model/account and accepted voice values need to be ElevenLabs voice IDs. This differs from the visible TTS docs example that shows `Rachel`, while Kie dialogue examples already use voice IDs.

### Fix

- Updated `server/utils/kie.ts` so TTS voice aliases map to ElevenLabs premade voice IDs.
- Kept existing UI values (`alloy`, `nova`, etc.) for compatibility with queued job payloads.
- Updated `app/pages/audio.vue` dropdown labels to show the actual premade voice names.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Ran fake Kie audio submit test and verified:
  - Alloy sends `21m00Tcm4TlvDq8ikWAM`.
  - Nova sends `EXAVITQu4vr4xnSDxMaL`.
  - Indonesian scripts still send `language_code: "id"`.

### Security Check

- Voice ID mappings are static public provider IDs, not credentials.
- No API keys, Authorization headers, or provider secrets were added or logged.
- UI label change does not affect authorization, SQL, or filesystem access.

## 2026-07-07 - Kie Audio Voice Rejection Was Reported As Missing Task ID

### Problem

Audio generation failed with:

```text
Kie audio API response did not include a taskId: {"code":500,"msg":"This voice is not within the range of allowed options","data":null}
```

### Cause

Kie returned HTTP 200 with an application-level error body (`code: 500`) when the submitted voice was outside the model's allowed values. The adapter only checked HTTP status and then tried to extract `taskId`, so provider validation errors were misreported as missing task ids. Kie documentation shows `elevenlabs/text-to-speech-multilingual-v2` accepts voice names such as `Rachel`, while `elevenlabs/text-to-dialogue-v3` uses voice IDs.

### Fix

- Added Kie create-task response validation in `server/utils/kie.ts`; non-200 Kie body codes now throw provider errors before task id extraction.
- Kept OpenAI-style UI voice aliases mapped to Kie-compatible voice names for multilingual TTS.
- Added model-aware voice normalization for `elevenlabs/text-to-dialogue-v3` so dialogue mode uses Kie voice IDs.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Ran fake Kie audio server returning `{ code: 500, msg: "This voice is not within the range of allowed options" }`.
- Verified adapter reports `Kie audio API error (500): This voice is not within the range of allowed options`.
- Verified UI voice `alloy` maps to `Rachel` for multilingual TTS and Indonesian script still sends `language_code: "id"`.

### Security Check

- No provider credentials or Authorization headers are logged.
- Error handling only surfaces provider message/code, not request secrets.
- Voice normalization is static mapping; no new user-controlled SQL, filesystem path, or network target was introduced.

## 2026-07-07 - Audio Script Was Biased Toward English

### Problem

Audio output pronounced or spelled dialogue like English even when the user wrote the project/scene in Indonesian.

### Cause

`prompts/audio-script.md` used English-only instructions and English examples for ElevenLabs. The prompt only said to preserve meaning, not to preserve the source language, so the prompt LLM could rewrite Indonesian dialogue into English-style wording. The Kie audio payload also left `language_code` empty, so Indonesian pronunciation was left entirely to provider auto-detection.

### Fix

- Rewrote `prompts/audio-script.md` with explicit language preservation rules.
- Added Indonesian examples and removed English spoken-output examples from the audio script prompt.
- Updated `server/plugins/seed-prompts.ts` so existing database prompt templates are updated when prompt files change.
- Added Indonesian language detection in `server/utils/kie.ts`; Indonesian scripts now send `language_code: "id"` to Kie/ElevenLabs.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Scanned the audio prompt to confirm the old English spoken examples were removed.
- Ran a fake Kie audio server and verified Indonesian script payload includes `language_code: "id"`.

### Security Check

- Prompt and seeder changes do not expose provider credentials.
- Seeder updates only static local prompt templates from repository files.
- Language detection reads the generated script text only and does not add new network, SQL, or filesystem inputs.

## 2026-07-07 - Scene Generate Returned HTML Instead of Job JSON

### Problem
Clicking **Generate Scene** with dry run disabled showed:

```text
Failed to generate scene: [GET] "/api/jobs/undefined": 404 Server Error
```

### Cause
The frontend posts to `/api/scenes/generate` and expects `{ jobId, status }`.
Nuxt/Nitro did not have a file-based route for that path, so the request fell
through to the SPA HTML response. The HTML response had no `jobId`, which made
the frontend poll `/api/jobs/undefined`.

The same routing pattern also affected scene detail/update and scene select
endpoints because those subpaths were implemented inside `server/routes/api/scenes.ts`
instead of dedicated file-based routes.

### Fix
- Added `server/routes/api/scenes/generate.post.ts` for `POST /api/scenes/generate`.
- Added `server/routes/api/scenes/[id].ts` for scene `GET` and `PATCH`.
- Added `server/routes/api/scenes/[id]/select.post.ts` for scene selection.
- Added a frontend guard in `app/pages/scene.vue` so a malformed generate
  response fails with a clear message instead of polling an undefined job id.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Smoke test `POST /api/scenes/generate` and verify it returns JSON with `jobId`.
- Smoke test `GET /api/jobs/:jobId` and verify the queued job is reachable.

### Security Check
- Request body is validated with Zod.
- SQL uses parameterized queries.
- Dynamic `PATCH` fields are whitelisted before building the update statement.
- No provider credentials are returned to the browser.

## 2026-07-07 - Prompt LLM Returned SSE Instead of JSON

### Problem
Generating a scene with dry run disabled failed in the runner with:

```text
Unexpected token 'd', "data: {"id"... is not valid JSON
```

### Cause
`server/utils/prompt-llm.ts` called `response.json()` unconditionally. The
configured OpenAI-compatible provider returned a Server-Sent Events stream whose
body started with `data: {...}`. That format is valid for streaming chat
responses, but it is not valid JSON as a whole response body.

### Fix
- Set `stream: false` explicitly in the prompt LLM request body because the job
  runner expects a complete response.
- Replaced direct `response.json()` usage with response text parsing.
- Added support for both normal JSON responses and SSE `data:` chunks.
- SSE chunks are parsed line-by-line, `[DONE]` is ignored, and
  `choices[].delta.content` is accumulated into the same shape used by the
  existing non-streaming extraction code.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Started a fake OpenAI-compatible local provider that returns `text/event-stream`.
- Started the built ClipCraft server against that fake provider.
- Posted to `/api/scenes/generate`, polled `/api/jobs/:id`, and verified the job
  completed with model `fake-sse`.
- Removed the QA job, prompt record, and generated QA scene from the local DB.

### Security Check
- No API keys or provider payloads are logged.
- The parser only handles the provider response body server-side.
- Existing provider credentials remain server-side in runtime config.
- The fix does not add new browser-exposed data or dynamic SQL.

## 2026-07-07 - Storyboard Prompt Template Missing

### Problem
Generating a storyboard prompt failed in the runner with:

```text
Template "storyboard_prompt_v1" not found
```

### Cause
The job runner maps `prompt_storyboard` to `storyboard_prompt_v1`, and the
Storyboard page filters prompt history by the same key. However, the seed prompt
catalog did not include a storyboard template, and the `prompts/` folder did not
have a storyboard master prompt file.

### Fix
- Added `prompts/storyboard-prompt.md` as the storyboard master prompt.
- Added `storyboard_prompt_v1` to `server/plugins/seed-prompts.ts`.
- Seeded the local runtime database with `storyboard_prompt_v1` so the running
  app can retry without waiting for a fresh database.
- Added `server/routes/api/jobs/[id]/retry.post.ts` because retry requests to
  `/api/jobs/:id/retry` also need an explicit Nitro file-based route.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Verified `/api/settings` returns `storyboard_prompt_v1`.
- Smoke tested `POST /api/prompts/storyboard`; it returned a queued job, then
  the QA job was deleted before provider processing.
- Retried the failed storyboard job; it moved from `failed` to `completed` and
  saved prompt record `b24c2b5b-0a9f-4f91-929a-19053106f445`.

### Security Check
- The new prompt file is static application content.
- No secrets or provider credentials were added.
- The smoke test used existing API validation and deleted its temporary job.
- Retry route validates the path parameter and only calls the existing server-side
  job retry helper.

## 2026-07-07 - Kie Image Endpoint Returned 404

### Problem
Image generation failed in the runner with:

```text
Kie API error (404): {"timestamp":...,"status":404,"error":"Not Found","path":"/v1/images/generations"}
```

### Cause
The Kie image adapter was using an old OpenAI-style endpoint:

```text
/v1/images/generations
```

Current Kie Market image APIs create async jobs through:

```text
POST /api/v1/jobs/createTask
GET /api/v1/jobs/recordInfo?taskId=...
```

GPT Image 2 requests also expect the prompt and reference image URLs under an
`input` object.

### Fix
- Updated `submitKieImageJob` to post to `/api/v1/jobs/createTask`.
- Changed image request payload to `{ model, input: { prompt, aspect_ratio, input_urls } }`.
- Fixed `/character` image generation with local reference assets: the runner now uploads each reference through Kie's File Upload API and passes its public download URL in `input_urls`, instead of sending an unreachable `localhost` media URL.
- Updated `getKieTask` polling to use `/api/v1/jobs/recordInfo`.
- Added response normalization for Kie task states: `waiting`, `queuing`,
  `generating`, `success`, and `fail`.
- Added result URL extraction from Kie's `resultJson.resultUrls`.
- Updated `updateJobStatus` so metadata with `assetId` also writes
  `jobs.result_asset_id`; this lets workflow pages load the generated output.
- Added model normalization so jobs with reference images use `image-to-image`,
  while jobs without references use `text-to-image`.
- Improved task failure errors to include Kie `taskId` and `failCode`.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Started a fake Kie server that implements `createTask`, `recordInfo`, and a
  PNG result URL.
- Started built ClipCraft against the fake Kie server.
- Submitted a storyboard image job and verified it reached `needs_review` with a
  non-null `result_asset_id`.
- Removed temporary QA jobs, assets, media files, fake server, and logs.
- Retried the original failed Kie job. The old 404 is fixed: Kie accepted the
  request and returned task ids. The real provider then failed upstream with
  `failCode=500` / `Internal Error` and `creditsConsumed=0`, so remaining failure
  is provider-side or account/model availability rather than the old endpoint bug.

### Security Check
- Kie credentials remain server-side only.
- No API key or Authorization header is logged.
- Result parsing only accepts provider response data server-side.
- Temporary QA data was removed from the local database and media storage.

## 2026-07-07 - Storyboard Generated But Preview Missing

### Problem
The storyboard image was generated successfully, but the Storyboard page did not
show a preview.

### Cause
The generated job and asset were valid:

- Job `59c21158-dbc2-4ab3-b822-85445cdca97c` reached `needs_review`.
- `result_asset_id` was `61d4c03d-69d6-4b84-99ac-8e62449f0c8c`.
- The media file existed and `/api/media/...png` returned `image/png`.

Two UI/API contract gaps prevented preview:

- `app/pages/storyboard.vue` only populated `latestImage` immediately after a
  generation attempt. It did not load the latest storyboard image when the page
  was opened or reloaded.
- `/api/assets/:id` did not have an explicit Nitro file-based route, so fetching
  one asset by id returned the SPA HTML fallback instead of asset JSON.

### Fix
- Added `fetchLatestImage()` to `app/pages/storyboard.vue`.
- Storyboard now loads the latest generated asset whose metadata has
  `imageType: "storyboard"` on mount.
- `pollJob()` now returns the completed job, allowing the image generation flow
  to fetch the asset immediately from `job.result_asset_id`.
- Added fallback to `fetchLatestImage()` if a completed job does not include
  `result_asset_id`.
- Added `server/routes/api/assets/[id].ts` for explicit asset `GET`, `PATCH`,
  and `DELETE` routes.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Verified `/api/assets/61d4c03d-69d6-4b84-99ac-8e62449f0c8c` returns JSON with
  a media `url`.
- Verified `/api/media/0e0208c9-fc32-415b-8ce0-e68744d27fea/61d4c03d-69d6-4b84-99ac-8e62449f0c8c.png`
  returns `image/png`.

### Security Check
- Asset id route uses parameterized SQL.
- PATCH only accepts whitelisted asset types.
- DELETE removes the matching DB row and local file for the requested asset id.
- No provider credentials or secrets are exposed.

## 2026-07-07 - Storyboard Approve Returned 400

### Problem
Approving the generated storyboard showed:

```text
Failed to approve: [POST] "/api/reviews/59c21158-dbc2-4ab3-b822-85445cdca97c/approve": 400 Server Error
```

### Cause
The review action was implemented in a catch-all style file that parsed the
pathname manually. That pattern is brittle in Nuxt/Nitro file-based routing,
especially for nested API paths. A direct API retry succeeded after hot reload,
but the stable fix is to add an explicit route for the nested action path.

### Fix
- Added `server/routes/api/reviews/[jobId]/[action].post.ts`.
- The route accepts only `approve` and `reject`.
- The route validates optional `notes`, verifies the job exists, creates a
  review row, and updates job status.
- Removed the duplicate review row created during manual reproduction and kept
  one approve review for the real storyboard job.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Verified invalid review action returns `400`.
- Verified job `59c21158-dbc2-4ab3-b822-85445cdca97c` is now `completed` with
  `result_asset_id=61d4c03d-69d6-4b84-99ac-8e62449f0c8c`.

### Security Check
- Review action is whitelisted to `approve` and `reject`.
- Job lookup and review insert use parameterized SQL.
- No secrets or provider data are exposed.

## 2026-07-07 - Audio Script Returned Undefined Job

### Problem
Generating an audio script failed with:

```text
Failed to generate audio script: [GET] "/api/jobs/undefined": 404 Server Error
```

### Cause
`app/pages/audio.vue` posts to `/api/audio/script` and expects `{ jobId, status }`.
That subpath did not have an explicit Nitro file-based route, so the request
fell through to the SPA HTML response. The frontend then tried to poll
`/api/jobs/undefined`.

### Fix
- Added `server/routes/api/audio/script.post.ts`.
- Added `server/routes/api/audio/generate.post.ts`.
- Added `server/routes/api/audio/fit-duration.post.ts`.
- Rewrote `app/pages/audio.vue` into a clean workflow component with explicit
  `jobId` guards, completed-job return from `pollJob()`, latest audio asset
  loading on mount, and consistent metadata parsing.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Smoke tested `POST /api/audio/script`; it returned `{ jobId, status }`.
- Deleted the smoke-test job before provider processing.

### Security Check
- Audio route inputs are validated with Zod.
- Scene dialogue lookup uses parameterized SQL.
- No provider credentials or secrets are exposed.

## 2026-07-07 - Sidebar Menu Clicks Did Not Navigate

### Problem
Clicking sidebar menu items appeared to do nothing.

### Cause
The shared layout had accumulated malformed template/script structure during
previous edits, and workflow links were visually disabled with a class that also
blocked pointer events when no active project was loaded yet. That made menu
clicks look dead instead of navigating to the selected page.

### Fix
- Rewrote `app/layouts/default.vue` with a valid template, script, and scoped CSS.
- Kept the project selector and dry-run indicator.
- Kept disabled styling for project-scoped workflow links, but removed click
  blocking so navigation still works and each page can show its own project
  validation state.

### QA Check
- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Verified the layout source contains a valid `<div class="layout">` root and no
  `pointer-events: none` rule for sidebar links.

### Security Check
- Layout change is client UI only.
- No secrets, provider data, or server-side permissions were changed.

## 2026-07-07 - Kie Audio Endpoint Returned 404

### Problem

Generating audio with dry run disabled failed in the runner with:

```text
Kie audio API error (404): {"timestamp":...,"status":404,"error":"Not Found","path":"/v1/audio/speech"}
```

### Cause

The Kie audio adapter still used the old OpenAI-style endpoint `/v1/audio/speech`. Current Kie Market jobs use the async task API:

```text
POST /api/v1/jobs/createTask
GET /api/v1/jobs/recordInfo?taskId=...
```

During QA, `DRY_RUN=false` also exposed a config parsing bug: `z.coerce.boolean()` treats any non-empty string, including `"false"`, as `true`.

### Fix

- Updated `submitKieAudioJob` in `server/utils/kie.ts` to post audio jobs to `/api/v1/jobs/createTask`.
- Added Kie audio model normalization so env alias `elevenlabs-v3` maps to `elevenlabs/text-to-speech-multilingual-v2`.
- Added voice normalization from UI voice names such as `alloy` to Kie/ElevenLabs voice names such as `Rachel`.
- Reused `getKieTask` polling through `/api/v1/jobs/recordInfo` and `resultJson.resultUrls` extraction for audio output.
- Added explicit `isDryRun` import in `server/utils/kie.ts` so the module can be tested outside Nuxt auto-import transforms.
- Replaced `z.coerce.boolean()` for `DRY_RUN` with explicit env boolean parsing in `server/utils/config.ts`.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Verified source and build output no longer contain `/v1/audio/speech`.
- Ran a local fake Kie server and called `submitKieAudioJob()` plus `getKieTask()` through `jiti`.
- Verified submit request was `POST /api/v1/jobs/createTask`.
- Verified poll request was `GET /api/v1/jobs/recordInfo?taskId=qa-audio-task`.
- Verified `elevenlabs-v3` normalized to `elevenlabs/text-to-speech-multilingual-v2`.
- Verified `DRY_RUN=false` is parsed as false and does not short-circuit to dry-run mode.

### Security Check

- Kie API key remains server-side and is only sent in the Authorization header to configured Kie base URL.
- QA fake server used a dummy key and did not print real credentials.
- No provider secrets or generated payloads are exposed to browser routes.
- Env boolean parsing only affects local runtime configuration and does not add new user-controlled SQL or filesystem paths.

## 2026-07-07 - Audio Job Failed With Missing join Import

### Problem

After Kie audio generation completed, the runner failed while saving/inspecting the audio file:

```text
Job processing error: join is not defined
```

### Cause

`server/utils/runner.ts` uses `join()` when building local media paths for audio duration checks, but the file did not import `join` from Node's `path` module. The bug only surfaced after audio reached the completed-output branch.

### Fix

- Added `import { join } from 'path'` to `server/utils/runner.ts`.
- This covers raw audio duration inspection and audio fit duration path construction in the same runner module.

### QA Check

- Run `npx vue-tsc --noEmit`.
- Run `npm run build`.
- Scanned `server/utils/runner.ts` to confirm every `join()` use now has the module import available.

### Security Check

- Import-only runtime fix; no new input, SQL, network, or filesystem write behavior was introduced.
- No secrets or provider credentials changed.
## 2026-07-11 — Sprint 10 P0 Promotion Workflow

### Summary

**What:** Implemented the P0 campaign brief, campaign workspace/next-action engine, backend approval dependencies, active stage versions, immutable generation snapshots, and pipeline lineage API.

**Why:** The previous route-based studios allowed downstream jobs to be created without approved prerequisites, selected latest records implicitly, and left `current_step` as a mostly static value. Promotion operators could not reliably tell which inputs produced a video or what to do next.

**Where:**

- `server/db/migrations/002_promotion_workflow.sql` — campaign fields, generation runs, and active stage versions.
- `server/plugins/migrate.ts` — ordered, idempotent execution of all migrations.
- `server/utils/workflow.ts` — pipeline state, dependency enforcement, snapshots, and active versions.
- `server/utils/jobs.ts`, `server/utils/runner.ts` — create and update immutable generation runs.
- Project, prompt, image, scene, audio, video, and review routes — validation, ownership checks, gates, and approvals.
- `app/pages/projects/new.vue` — promotion-oriented campaign brief.
- `app/pages/projects/[id].vue` — editable campaign brief, pipeline status, blockers, and next action.

### Root Cause

Pipeline state was represented by a project string rather than derived from real assets, jobs, reviews, and selected versions. Reviews were append-only decisions without an active-version pointer, and generation endpoints trusted caller-supplied IDs without consistently checking project ownership or approved prerequisites.

### Fix

- Derive pipeline state from persisted project assets, jobs, selected scene, and active approvals.
- Create a `generation_runs` input snapshot before every job and attach its output after processing.
- Upsert the approved output into `active_stage_versions` during review; selecting a scene activates that scene version.
- Enforce stage dependencies before job creation so invalid requests never reach a provider.
- Validate prompt, scene, audio, and reference IDs against the selected project.
- Include the complete campaign snapshot, including mandatory and prohibited claims, in scene generation.

### QA

- `npm.cmd run build`: PASS.
- `nuxt typecheck`: repository baseline remains failing because Node/sql.js type declarations and pre-existing component errors are missing. The new Zod signature error found during this run was fixed.
- Runtime HTTP smoke could not establish a connection to the detached preview process in this environment; production compilation and Nitro route generation completed successfully.

### Security

- Campaign and review text use server-side type and length limits.
- Dynamic reference lists use bound SQL placeholders.
- Prompt, scene, reference, raw audio, fitted audio, and video prompt ownership is checked before job creation.
- Approval gates execute before provider submission, preventing unauthorized/stale dependency calls and avoidable provider cost.
- No secrets or provider credentials were added to client payloads or logs.
## 2026-07-11 — Sprint 10 P1 Creative Control and Review UX

### Summary

**What:** Added structured creative versions, persistent per-stage reference selections, explicit generation reference previews, review checklists, and stored regeneration instructions across identity, storyboard, audio, and video workflows.

**Why:** Prompt output was read-only, selected references disappeared on navigation, and rejection had no structured feedback that could guide the next generation.

**Where:** `003_creative_control.sql`, creative-version and variation-selection APIs, `CreativeEditor.vue`, `GenerationReferences.vue`, `ReviewPanel.vue`, `ReferenceStudio.vue`, and storyboard/audio/video pages.

### Implementation

- Operator edits create new immutable `creative_versions`; original AI prompt records remain unchanged.
- Editors expose hook, spoken copy, on-screen copy, CTA, shot list, production notes, and raw generation prompt.
- Previous versions can be inspected and loaded back as a draft.
- Reference choices persist by project, variation key, and stage and are validated against project ownership.
- Storyboard and video show thumbnails of all explicit inputs before generation.
- Approval requires a stage-specific checklist; rejection requires actionable regeneration instructions.
- Review details are stored separately from the existing immutable review decision.

### QA

- `npm.cmd run build`: PASS; client components and new Nitro API routes were generated successfully.
- `git diff --check`: executed during final verification.

### Security

- Creative text fields and review notes have server-side length limits.
- Creative source prompts and selected asset IDs are checked against the selected project.
- Asset queries use bound placeholders; no arbitrary SQL identifiers or paths are accepted.
- Vue interpolation and textarea binding preserve escaping of operator content.
## 2026-07-11 — Sprint 10 P2 Publish Packs and Campaign Variations

### Summary

**What:** Added campaign A/B variations, persisted Publish Packs, downloadable WebVTT/caption/manifest artifacts, platform preset and safe-area UI, a Publish route, hardened media path containment, and replaced the generic Nuxt README with actual runtime documentation.

**Why:** Approved videos previously had no delivery workflow, reusable campaign variations, publishing metadata, or accurate developer onboarding.

**Where:** `004_publish_variations.sql`, variations and publish-pack APIs, `app/pages/publish.vue`, navigation, media-store/media route hardening, and `README.md`.

### Implementation Notes

- Variations record hook/offer/audience/visual-opening hypotheses while explicitly sharing brief, references, and identity stages.
- Publish Packs require the currently approved active video and validate optional brand assets against the project.
- Packs generate persistent VTT subtitles, posting caption text, and a JSON manifest containing source-video lineage, preset, CTA, cover/logo IDs, end-card request, and variation ID.
- 9:16, 1:1, and 16:9 safe-area previews are available in the Publish workspace.
- Burned-in subtitle, logo, cover, and end-card values are captured as render configuration. Actual FFmpeg video compositing is not implemented yet; the manifest reports `metadata_ready` rather than claiming a rendered derivative.

### QA

- `npm.cmd run build`: PASS, including Publish page and all new Nitro routes.
- Final diff whitespace validation executed after documentation update.

### Security

- Publish text and enums have Zod type/length validation.
- Only the active approved video can create a pack.
- Optional logo/cover assets must belong to the same project.
- Media paths are resolved and rejected when they escape the storage root.
- Downloaded text/JSON artifacts use attachment headers and server-selected filenames.
## 2026-07-11 — Durable Publish Render Jobs

### Summary

**What:** Added asynchronous `publish_render` jobs that turn an approved source video and Publish Pack configuration into a persisted MP4 derivative with preset sizing, optional burned subtitles, CTA, and end-card text.

**Why:** Publish Packs previously stopped at `metadata_ready` and did not produce a rendered video file.

**Where:** `server/utils/publish-renderer.ts`, `server/utils/jobs.ts`, `server/utils/runner.ts`, `server/utils/workflow.ts`, and the Publish Pack API.

### Implementation

- Publish Pack creation now queues a durable render job and returns `renderJobId`.
- FFmpeg receives an argument array through `execFileSync`; no shell command is constructed.
- User text is escaped for FFmpeg filter syntax and bounded by Zod before entering the job payload.
- The renderer scales/pads to 1080x1920, 1080x1080, or 1920x1080, optionally burns generated SRT subtitles, and draws CTA/end-card text.
- Completed MP4 derivatives are saved as `publish_render` assets, appended to pack artifacts, and linked to the source video and pack in metadata/generation lineage.
- Failures remain durable jobs with an actionable `last_error` and support the existing retry workflow.

### QA

- `npm.cmd run build`: PASS.
- Local FFmpeg runtime smoke: BLOCKED by environment (`ffmpeg.exe: Access is denied`). Configure an executable `FFMPEG_PATH` before end-to-end rendering; compile-time and job wiring verification passed.

### Security

- `execFileSync` avoids shell parsing and command injection.
- Source video and pack are loaded from server-owned database IDs and storage paths.
- Output paths are generated from UUIDs and fixed preset labels.
- Media serving continues to enforce storage-root containment.

### Remaining Limitation

Logo/cover IDs remain in the manifest and are project-validated, but bitmap logo compositing and generated cover-frame rendering are not yet applied by the FFmpeg renderer.
## 2026-07-11 — Publish Logo Overlay and Cover Rendering

### Summary

**What:** Extended durable Publish rendering with optional project-owned logo compositing and persisted JPEG cover artifacts.

**Why:** The previous renderer stored logo/cover IDs only in the manifest and did not apply or render them.

**Where:** `server/utils/publish-renderer.ts`, `server/utils/runner.ts`, and `server/routes/api/publish-packs.ts`.

### Implementation

- Logo and cover IDs must reference image MIME types inside the same project.
- Selected logos are passed to FFmpeg as a separate input, scaled to 16% of output width, and overlaid inside the upper-right safe area.
- A selected cover image is normalized to the output preset; without one, FFmpeg extracts a frame at 0.5 seconds.
- The cover is persisted as a `publish_cover` asset and appended to Publish Pack artifacts beside the rendered MP4.
- Video and cover metadata preserve pack, source-video, preset, and selected-cover lineage.

### QA and Security

- `npm.cmd run build`: PASS.
- FFmpeg continues to use argument arrays rather than a shell command.
- Image MIME and project ownership are checked in both the API and runner.
- Runtime render smoke remains dependent on fixing the local `FFMPEG_PATH` permission issue documented above.

### Remaining UI Work

The Publish Pack API and persisted configuration support `logoAssetId` and `coverAssetId`; dedicated image pickers still need to be exposed on the Publish page.
## 2026-07-11 — Publish Asset Pickers and Render Status

**What:** Added project-scoped logo and cover selectors, visual previews, safe-area logo preview, render-job status, manual status refresh, and downloadable artifact links to the Publish workspace.

**Why:** The renderer already accepted validated logo/cover IDs, but operators could not select them from the UI or see whether asynchronous rendering had completed.

**Where:** `app/pages/publish.vue` and `tasks/sprint-10-promotion-workflow-improvements.md`.

**QA:** `npm.cmd run build` and `git diff --check` passed. Sprint 10 checkboxes were reconciled; only implemented and verified items were marked complete.

**Security:** The UI only offers image assets returned for the active project; the API and runner independently revalidate project ownership and image MIME.
## 2026-07-11 — Variation Reference Integrity and Stale Invalidation

**What:** Added stage-specific reference-role validation, per-variation selection keys, confirmation before destructive reference changes, and backend invalidation of stale downstream approvals.

**Why:** Reference selections previously used the global `default` key and could change after approval without invalidating scene, storyboard, audio, video, or publish state.

**Where:** `variation-selections.ts`, `generate/image.ts`, `GenerationReferences.vue`, `ReferenceStudio.vue`, and Publish variation selection.

**Behavior:** Character accepts actor assets, Product accepts product assets, Environment accepts place assets, and Storyboard/Video accept project-owned image references. Changed selections remove affected active-stage pointers and return the invalidated stage list to the UI.

**QA/Security:** Production build passed. Ownership and role validation execute server-side with bound query parameters; confirmation in the client is supplementary and cannot bypass backend invalidation.
## 2026-07-11 — Non-blocking Job Feedback

**What:** Added shared toast notifications, shell-level job status notifications, and non-blocking per-job trackers for identity image, storyboard, audio, and video generation.

**Why:** Studio actions previously awaited polling loops for up to several minutes and used blocking native alerts for feedback.

**Where:** `useNotifications.ts`, `ToastHost.vue`, `useJobTracker.ts`, default layout, ReferenceStudio, Storyboard, Audio, and Video pages.

**Behavior:** Generation actions return control immediately after queueing. Background trackers update the active page when results arrive, while the layout reports completed, review-needed, and failed jobs even after navigation. Existing legacy alert calls are intercepted by the app notification layer and rendered as non-blocking toasts.

**QA:** Production build passed. Timers are cleared on terminal job states; the layout monitor pauses while the document is hidden and is disposed with the layout.
## 2026-07-11 — UX Language and Responsive Foundation

**What:** Localized the main navigation plus Audio/Video/Storyboard workflow headings, added a responsive mobile navigation/layout breakpoint, improved responsive editor/studio layouts, and moved identity-sheet provider metadata into an Advanced disclosure.

**Why:** The operator path mixed Indonesian and English, technical provider data competed with primary actions, and the fixed sidebar was unsuitable for narrow screens.

**Where:** Default layout, Audio, Video, Storyboard, ReferenceStudio, and CreativeEditor.

**QA:** Production build passed after correcting an invalid `<details>` closing tag discovered by the first build attempt. The full “consistent Indonesian” and browser-level responsive QA checklist items remain open because Queue, Library, Settings, Scene, and some action labels still require localization and visual browser verification.
## Sprint 10 UX Localization and Technical Disclosure

- Summary: Localized the primary Library, Scene, Queue, Settings, and identity-sheet workflows for Indonesian promotion-video users, added clearer contextual empty states, and kept provider/model metadata outside the primary task flow.
- Root cause: User-facing labels had accumulated mixed Indonesian and English terminology, while Queue exposed provider metadata as a primary table column.
- Fix: Standardized core labels around `Project`, `Aset`, `Karakter`, `Produk`, `Lingkungan`, `Konsep Scene`, `Antrean`, and `Pustaka`; localized progress/action/error copy; removed provider from the main Queue table; and placed model metadata under a collapsed `Lanjutan` disclosure.
- QA: `npm.cmd run build` passes on 2026-07-11. A focused visible-copy scan was run after the edits; remaining English is primarily technical metadata or older tutorial copy and therefore the full localization todo remains open.
- Security: This batch changes presentation only. It adds no new input surface, secrets, SQL, provider payload, or browser-exposed data; provider/model detail is less prominent than before.
## Sprint 10 Main Workflow Copy Cleanup

- Summary: Continued the Indonesian UX pass across Dashboard, Storyboard, Audio, and Video, with promotion-oriented empty states and consistent progress/action language.
- Root cause: The primary creation path still mixed English actions and status names after the first localization batch, and model/provider metadata remained visually equal to user actions.
- Fix: Localized dashboard navigation and workflow summaries; localized Storyboard, Audio, and Video actions/statuses; added actionable empty states; and moved model/provider metadata in those generation previews under collapsed `Lanjutan` disclosures.
- QA: `npm.cmd run build` passes on 2026-07-11. A focused visible-copy scan still detects legacy English inside long tutorial text, so the broad localization and terminology checklist items remain open.
- Security: Presentation-only changes. No input validation, secret handling, SQL/query behavior, provider payload, or browser data exposure changed; technical provider/model information is now less prominent.

## Sprint 10 Complete Workspace Stage Flow

- Summary: Extended the project workspace pipeline through the final Publish stage, so the visible flow now covers Brief, Assets, Identity Sheets, Concept, Storyboard, Voice, Video, and Publish.
- Root cause: `getPipeline()` stopped its stage array at Video even though Publish Packs and durable `publish_render` jobs already existed.
- Fix: Query the latest project-owned Publish Pack and derive Publish as blocked until an approved video exists, generating/reviewing while its render job is active, and complete once a persisted pack exists.
- QA: Production build and focused diff validation were run after the change.
- Security: The new query is parameterized by the server-resolved project ID and returns only the pack ID/timestamp. No config, artifact payload, filesystem path, provider metadata, or secret is exposed.

## Sprint 10 Sidebar Prerequisite Gates

- Summary: Sidebar workflow entries now follow the same data-derived prerequisite statuses as the project workspace.
- Root cause: The sidebar only applied a visual `disabled` class when no project was selected; every entry remained a clickable `NuxtLink`, and project-specific prerequisite state was never loaded.
- Fix: Load the selected project's pipeline, render blocked workflow entries as non-link text with `aria-disabled`, expose the backend blocker as a tooltip, and refresh gate state after project changes and job polling.
- QA: Production build, Nuxt typecheck baseline check, and `git diff --check` were run after the change.
- Security: Navigation state comes from the existing project pipeline endpoint. Backend generation gates remain authoritative, no provider data or secrets are added, and the UI cannot grant access by mutating local storage alone.

## Sprint 10 Derived Current Step

- Summary: Project API responses now expose `current_step` derived from the first incomplete pipeline stage instead of the legacy stored value.
- Root cause: Projects were created with a fixed `current_step`, and every brief update forced it to `assets`; later approvals, invalidations, and Publish Pack creation never updated that column.
- Fix: `getPipeline()` overlays its computed next-stage key onto the returned project. Project list, create, and detail responses use that derived project, and brief updates no longer write a guessed step.
- QA: Production build, Nuxt typecheck baseline check, focused source inspection, and `git diff --check` were run.
- Security: Derivation uses existing parameterized project-scoped queries and does not accept a client-provided step. No secrets, provider payloads, SQL fragments, or browser-only authority were introduced.

## Sprint 10 UI and Backend Gate Alignment

- Summary: Generation and regeneration buttons now follow the same project pipeline prerequisites enforced by backend routes.
- Root cause: Downstream endpoints enforced active approvals, while page buttons generally checked only local selections or loading state and allowed requests that were guaranteed to fail.
- Fix: Added a shared `usePipelineGate` composable and applied it to Identity, Scene, Storyboard, Audio, Video, and Publish actions. A button is enabled only after its pipeline stage is loaded and is not blocked.
- QA: Production build, Nuxt typecheck baseline check, focused disabled-state inspection, and `git diff --check` were run.
- Security: UI gating is supplementary; server-side ownership and approval checks remain authoritative. Pipeline requests use the selected project ID only and expose no secrets, raw provider payloads, or SQL input.

## Sprint 10 Active Record Selection

- Summary: Workflow pages now prefer persisted active/approved prompt and asset versions instead of blindly selecting the newest record.
- Root cause: Prompt and asset APIs returned newest-first history without active-version metadata, and studio pages selected array index zero after reload.
- Fix: Added an optional `activeStage` lookup to project-scoped prompt and asset APIs. Prompt activity is resolved through the active stage's generation-run snapshot; asset activity uses its persisted version ID. Identity, Storyboard, Audio, Video, and Publish select `is_active` first and use newest only as an unapproved-draft fallback.
- QA: Production build, Nuxt typecheck baseline check, focused latest-selection scan, and `git diff --check` were run.
- Security: Active lookups use fixed parameterized SQL and project/stage values as bound parameters. Client-supplied activity cannot bypass existing ownership or approval validation.

### Sprint 10.4 — Ringkasan versi dan input aktif (2026-07-11)
**What**: Menambahkan panel `Input Aktif` sebelum generation Storyboard dan Video untuk menampilkan versi aktif/prompt, scene, sumber prompt, referensi terpilih, audio, durasi, dan rasio yang benar-benar akan dipakai.
**Why**: Snapshot generation sudah immutable di backend, tetapi operator belum dapat memverifikasi versi dan dependency aktif tepat sebelum memicu biaya generation.
**Where**: `app/components/ActiveGenerationSummary.vue`, `app/pages/storyboard.vue`, `app/pages/video.vue`, `tasks/sprint-10-promotion-workflow-improvements.md`.
**Root cause**: UI membaca prompt dan pilihan referensi secara terpisah tanpa satu ringkasan dari `active_stage_versions`, sehingga input aktual tidak terlihat sebagai satu kesatuan sebelum Generate/Regenerate.
**Fix**: Panel reusable membaca versi tahap aktif dari endpoint pipeline dan menggabungkannya dengan state input yang terlihat pada halaman; bila versi aktif belum ada, panel memakai ID prompt sebagai fallback yang transparan.
**QA**: Production build lulus. Nuxt typecheck masih gagal pada baseline lama (`@types/node` tidak tersedia dan strict errors pada file lain); tidak ada error yang menunjuk komponen atau binding baru.
**Security**: Parameter URL memakai `encodeURIComponent`; panel hanya menampilkan identifier versi yang dipendekkan dan metadata input operasional, tanpa secret, raw payload, provider credential, HTML mentah, query dinamis, atau perubahan endpoint/database.
**Learned**: `active_stage_versions` cukup sebagai penanda versi UI, sementara pilihan yang belum disubmit harus tetap diringkas dari state lokal agar panel selalu mencerminkan aksi berikutnya.

### Sprint 10.4 — Lineage video dan pustaka (2026-07-11)
**What**: Menambahkan lineage berbasis generation snapshot untuk output Video serta setiap aset di Pustaka. Operator dapat melihat generation run, scene, prompt, audio, referensi, parameter output, status, dan file hasil; aset manual diberi label eksplisit tanpa generation run.
**Why**: Lineage lama pada Video dirakit dari state halaman terbaru dan Pustaka tidak menampilkan lineage, sehingga riwayat dapat berbeda dari input yang benar-benar dipakai saat output dibuat.
**Where**: `server/routes/api/assets/[id]/lineage.get.ts`, `app/components/AssetLineage.vue`, `app/pages/video.vue`, `app/pages/library.vue`, `tasks/sprint-10-promotion-workflow-improvements.md`.
**Root cause**: `generation_runs.input_snapshot` sudah menyimpan dependency immutable, tetapi belum ada projection API/UI yang menghubungkan `output_id` kembali ke snapshot tersebut.
**Fix**: Endpoint read-only mencari generation run berdasarkan project/output, memproyeksikan hanya field lineage yang diizinkan, dan menyelesaikan ID input menjadi label record dari project yang sama. Komponen reusable menampilkan hasilnya secara lazy di Pustaka dan langsung pada output Video.
**QA**: Production build lulus dan route Nitro `assets/:id/lineage` berhasil dibundel. `git diff --check` lulus. Typecheck penuh tetap memiliki baseline error lama yang sudah terdokumentasi dan tidak dijalankan ulang karena touched surface telah tervalidasi oleh build.
**Security**: Asset ID dibatasi panjangnya; reference list dibatasi 20; semua lookup record menggunakan parameterized query dan `project_id`; nama tabel/kolom hanya berasal dari union internal; raw snapshot, prompt body, secret, provider credential, dan filesystem path tidak dikirim ke browser.
**Learned**: Lineage harus berpatokan pada `output_id` dan immutable snapshot, bukan pilihan aktif UI, karena pilihan aktif dapat berubah setelah output selesai.

### Sprint 10.5 — Draft, versi immutable, dan generate terpilih (2026-07-11)
**What**: Memisahkan aksi Editor Kreatif menjadi `Simpan Draft`, `Simpan Versi`, dan `Generate dari Versi Ini` untuk Identity Sheet, Storyboard, Audio, dan Video. Checkpoint Sprint 10 diperbarui dari angka lama menjadi 20 item tersisa.
**Why**: Tombol lama selalu membuat versi baru dan event hasil simpan hanya mengubah state lokal; operator tidak dapat menyimpan pekerjaan sementara atau menjamin generation menunjuk versi yang dipilih.
**Where**: `app/components/CreativeEditor.vue`, `app/components/ReferenceStudio.vue`, `app/pages/storyboard.vue`, `app/pages/audio.vue`, `app/pages/video.vue`, `server/utils/workflow.ts`, `server/routes/api/prompts/[type].ts`, `server/routes/api/audio/script.post.ts`, `server/routes/api/video.ts`, `tasks/sprint-10-promotion-workflow-improvements.md`.
**Root cause**: Editor tidak membedakan mutable draft dengan immutable version dan payload prompt job tidak memiliki `creativeVersionId`.
**Fix**: Draft disimpan per project/stage di localStorage dan tidak eligible untuk generation; Save Version membuat record immutable; versi tersimpan/riwayat dapat dipilih lalu memicu generation; server memvalidasi kepemilikan project+stage dan menyimpan `creativeVersionId` dalam generation snapshot.
**QA**: Production build lulus setelah memperbaiki satu kesalahan penempatan handler yang terdeteksi build. Route prompt, audio script, dan video berhasil dibundel. `git diff --check` dijalankan pada touched surface.
**Security**: Panjang `creativeVersionId` dibatasi; server menolak versi dari project/stage lain memakai parameterized query; draft hanya memuat field kreatif non-secret; generation tidak menerima ID versi tanpa validasi ownership.
**Learned**: Pemilihan versi harus menghasilkan ID versi server yang eksplisit di snapshot; isi prompt saja tidak cukup untuk audit lineage.

### Sprint 10.5 — Perbandingan dua versi kreatif (2026-07-11)
**What**: Mengganti preview JSON satu versi dengan perbandingan Versi A dan Versi B berdampingan untuk hook, spoken copy, on-screen copy, CTA, shot list, catatan produksi, dan prompt generation. Field berbeda diberi penanda `Berubah`, dan kedua versi dapat dimuat kembali ke editor.
**Why**: UI sebelumnya berlabel “Bandingkan versi” tetapi hanya menampilkan satu versi, sehingga operator tidak dapat menilai perubahan antarversi.
**Where**: `app/components/CreativeEditor.vue`, `tasks/sprint-10-promotion-workflow-improvements.md`.
**Root cause**: State editor hanya memiliki satu `compareId` dan hasilnya merupakan serialisasi JSON record tersebut, bukan pasangan baseline.
**Fix**: Menambahkan selector A/B, computed comparison per field, highlight perubahan, label sumber Indonesia, dan aksi muat untuk masing-masing versi.
**QA**: Production build lulus; `git diff --check` lulus. Checklist menjadi 56 selesai dan 19 tersisa.
**Security**: Perubahan hanya merender data versi yang sudah diperoleh dari API tervalidasi menggunakan interpolasi Vue; tidak ada `v-html`, input endpoint baru, query, raw payload, atau secret.
**Learned**: Perbandingan terstruktur per field lebih berguna dan lebih aman daripada dump JSON karena memperlihatkan perbedaan tanpa mengekspos metadata record yang tidak diperlukan.

### Sprint 10.6 — Rekomendasi referensi eksplisit (2026-07-11)
**What**: Menampilkan rekomendasi aset terbaru yang sesuai role pada Identity Sheet, Storyboard, dan Video, dengan tombol eksplisit `Gunakan rekomendasi` dan status yang membedakan rekomendasi dari pilihan aktif.
**Why**: Operator membutuhkan bantuan memilih input, tetapi acceptance melarang aset dimasukkan ke payload secara tersembunyi.
**Where**: `app/components/GenerationReferences.vue`, `app/components/ReferenceStudio.vue`, `tasks/sprint-10-promotion-workflow-improvements.md`.
**Root cause**: UI hanya menyediakan grid manual tanpa rekomendasi; menambahkan auto-select akan merusak transparansi input generation.
**Fix**: Identity merekomendasikan maksimal tiga aset terbaru pada role stage; Storyboard/Video merekomendasikan satu aset terbaru per role karakter, produk, dan lingkungan. State/payload tetap tidak berubah sampai operator menekan tombol dan menyetujui invalidasi downstream bila relevan.
**QA**: Production build lulus; `git diff --check` lulus. Checklist menjadi 57 selesai dan 18 tersisa.
**Security**: Rekomendasi dihitung dari aset project yang sudah difilter API dan selection tetap dipersist melalui endpoint tervalidasi yang memeriksa ownership serta role; tidak ada provider call, query baru, HTML mentah, atau secret.
**Learned**: Rekomendasi dan selection harus menjadi dua state visual yang jelas; rekomendasi tidak boleh memengaruhi generation snapshot sebelum konfirmasi operator.

### Sprint 10.8 — Bahasa Indonesia pada workflow utama (2026-07-11)
**What**: Melokalkan teks pengguna pada Dashboard, Project Workspace, pembuatan project, Scene, Identity Sheet, Storyboard, Audio, Video, Publish, Queue, Library, Editor Kreatif, dan kartu media. Label aksi, tutorial, konfirmasi, error, status, serta format output kini memakai Bahasa Indonesia.
**Why**: Teks warisan mencampur istilah Inggris dan Indonesia pada alur yang sama, meningkatkan beban kognitif operator.
**Where**: `app/pages/index.vue`, `app/pages/projects/[id].vue`, `app/pages/projects/new.vue`, `app/pages/scene.vue`, `app/pages/storyboard.vue`, `app/pages/audio.vue`, `app/pages/video.vue`, `app/pages/publish.vue`, `app/pages/queue.vue`, `app/pages/library.vue`, `app/pages/product.vue`, `app/components/CreativeEditor.vue`, `app/components/MediaCard.vue`, `app/components/ReferenceStudio.vue`.
**Root cause**: Halaman sprint awal mempertahankan copy starter/tutorial Inggris sementara batch workflow baru menggunakan Bahasa Indonesia.
**Fix**: Menerjemahkan hanya teks yang terlihat pengguna dan mempertahankan enum, status internal, identifier, nama model, serta instruksi provider agar kontrak API dan perilaku generation tidak berubah.
**QA**: Production build lulus; pemindaian akhir hanya menemukan istilah Inggris pada komentar, log developer, identifier internal, dan prompt provider yang bukan UI. `git diff --check` lulus. Checklist menjadi 58 selesai dan 17 tersisa.
**Security**: Perubahan hanya pada string presentasi; tidak mengubah validasi input, query, payload, secret, rendering HTML, atau data browser-exposed.
**Learned**: Lokalisasi UI harus dibedakan dari nilai enum dan prompt provider; menerjemahkan nilai internal dapat merusak routing, filter, atau kualitas keluaran.
## 2026-07-11 — Metadata teknis dipindahkan ke Lanjutan

- Ringkasan: model, provider, task ID, dan raw payload kini tampil konsisten di panel `Lanjutan`; konten utama hanya menampilkan informasi operasional.
- Akar masalah: metadata teknis memakai markup berbeda-beda, sedangkan task ID dan payload antrean tidak memiliki area advanced yang terstruktur.
- Perbaikan: menambahkan `AdvancedDetails.vue`, memakainya pada Reference Studio, Storyboard, Audio, Video, dan Antrean, lalu menandai TODO Sprint 10 selesai.
- QA: Nuxt typecheck dan production build dijalankan; keduanya masih terhambat error baseline lama (terutama type Node yang tidak tersedia dan strict errors pada file lain). Tidak ada error yang menunjuk `AdvancedDetails.vue` atau binding baru.
- Keamanan: panel hanya merender data yang sudah dikirim API ke browser, tidak memakai HTML mentah, dan tidak menambah secret, input, query, atau endpoint baru.
## 2026-07-11 — Tutorial dipindahkan ke help drawer

- Ringkasan: tutorial panjang Dashboard, Project, pembuatan Project, dan Scene kini dibuka melalui drawer; kondisi kosong Dashboard dan Scene memberi arahan serta aksi berikutnya yang relevan.
- Akar masalah: tutorial panjang tetap mengambil ruang dan mendorong pekerjaan utama ke bawah meskipun dapat dilipat; empty state hanya menyatakan ketiadaan data tanpa jalur lanjut yang jelas.
- Perbaikan: menambahkan komponen reusable `HelpDrawer.vue` dan `ContextualEmptyState.vue`, lalu menerapkannya pada workspace utama.
- QA: production build lulus dan membundel kedua komponen baru. Nuxt typecheck tetap gagal pada baseline lama (type Node tidak tersedia dan strict errors di file lain); tidak ada error yang menunjuk komponen baru. `git diff --check` lulus.
- Keamanan: drawer dan empty state hanya merender slot/string Vue, tanpa `v-html`, input baru, endpoint, query, secret, atau data browser tambahan.
### Sprint 10 — Standardisasi Istilah Produk (2026-07-11)
**What**: Menyeragamkan istilah antarmuka utama menjadi Proyek, Ruang Kerja Proyek, Ringkasan Kampanye, Referensi, Draf, Bidang, dan riwayat asal.
**Why**: Workflow masih mencampur istilah Indonesia dan Inggris untuk konsep produk yang sama sehingga label navigasi dan tindakan tidak konsisten.
**Where**: `app/layouts/default.vue`, `app/components/CreativeEditor.vue`, `app/pages/projects/index.vue`, `app/pages/projects/new.vue`, `app/pages/projects/[id].vue`, `app/pages/library.vue`, dan checklist Sprint 10.
**QA**: Production build lulus dan `git diff --check` lulus.
**Security**: Perubahan hanya presentation strings; tidak mengubah input, query, secret, payload, atau data yang diekspos ke browser.

### Sprint 10.8 — Perbaikan Responsif Workspace dan Editor (2026-07-11)
**What**: Menambahkan breakpoint mobile untuk ruang kerja proyek dan mengubah perbandingan versi Editor Kreatif dari tabel lebar menjadi kartu vertikal pada layar sempit.
**Why**: Workspace tidak memiliki breakpoint khusus, sedangkan tabel editor memaksa lebar minimum 620px dan menyebabkan scroll horizontal pada mobile.
**Where**: `app/pages/projects/[id].vue` dan `app/components/CreativeEditor.vue`.
**QA**: Production build dan `git diff --check` lulus. Audit browser desktop/mobile belum dapat diselesaikan karena browser pengujian tidak tersedia pada sesi ini; checklist responsive QA tetap terbuka.
**Security**: Perubahan hanya CSS responsif; tidak mengubah input, query, endpoint, payload, secret, atau data yang tersedia di browser.

### Sprint 10.8 — Otomasi QA Responsif dengan Playwright (2026-07-11)
**What**: Menambahkan Playwright/Chromium dan perintah `npm run qa:responsive` untuk memeriksa workspace dan Editor Kreatif pada viewport desktop 1440×900 serta mobile 375×812.
**Why**: Verifikasi visual sebelumnya tertunda karena browser bawaan tidak tersedia; QA perlu dapat diulang tanpa bergantung pada browser sesi.
**Where**: `package.json`, `package-lock.json`, `scripts/responsive-qa.mjs`, dan checklist Sprint 10.
**QA**: Keempat kombinasi halaman/viewport lulus tanpa overflow; workspace mobile memakai satu kolom, workspace desktop dua kolom, dan editor tetap berada di dalam viewport. Production build serta `git diff --check` dijalankan setelah instalasi.
**Security**: Playwright hanya dev dependency; skrip mengakses server lokal, tidak mengirim data ke pihak ketiga, tidak membaca secret, dan hanya mengukur properti layout.

### Sprint 10.9 — Caption Posting dan Metadata Kampanye (2026-07-11)
**What**: Menambahkan aksi `Buat Caption & Metadata` pada Publish Pack yang menyusun caption, CTA, hashtag, dan metadata kampanye dari brief serta variasi terpilih; metadata diekspor sebagai JSON dan dimasukkan ke manifest paket.
**Why**: Publish Pack sebelumnya hanya menerima caption manual dan tidak menghasilkan metadata kampanye terstruktur.
**Where**: `server/routes/api/publish-copy.post.ts`, `server/routes/api/publish-packs.ts`, `app/pages/publish.vue`, dan checklist Sprint 10.
**Root cause**: Alur publish langsung menyimpan input form tanpa projection dari project/variation ke copy dan metadata siap posting.
**Fix**: Endpoint lokal tervalidasi membaca project dan variasi dengan parameterized query, menyusun hasil deterministik yang dapat diedit operator, dan Publish Pack menyimpan snapshot metadata serta artefak `_campaign.json`.
**QA**: Production build dan `git diff --check` lulus; smoke test endpoint menghasilkan caption, CTA, tiga hashtag, serta metadata project yang benar tanpa membuat render job.
**Security**: ID dibatasi panjangnya; variasi wajib milik project; query menggunakan parameter; hashtag disanitasi Unicode; panjang caption/metadata dibatasi oleh schema Publish Pack; tidak ada secret, provider call, atau HTML mentah.

### Sprint 10.9 — Penamaan Konsisten dan Download ZIP (2026-07-11)
**What**: Menyeragamkan nama artefak menjadi `{kampanye}_{variasi}_{preset}_{pack}` dan menambahkan tombol `Unduh Paket ZIP` yang mengarsipkan seluruh artefak Publish Pack secara on-demand.
**Why**: Artefak sebelumnya memakai prefix generik `clipcraft` dan hanya dapat diunduh satu per satu.
**Where**: `server/utils/publish-naming.ts`, `server/routes/api/publish-packs.ts`, `server/routes/api/publish-packs/[id]/download.get.ts`, `server/utils/runner.ts`, `app/pages/publish.vue`, `package.json`, `package-lock.json`.
**Root cause**: Route pembuat metadata dan worker render masing-masing membentuk nama sendiri, sedangkan tidak ada projection pack-ke-archive.
**Fix**: Helper naming bersama digunakan oleh metadata dan renderer; endpoint ZIP memuat pack dari database dan hanya memasukkan basename artefak terdaftar dari direktori pack server.
**QA**: Production build dan `git diff --check` lulus; dev runtime route pulih setelah CommonJS `archiver` diload melalui `createRequire`. Database aktif belum memiliki Publish Pack sehingga isi ZIP belum diuji terhadap pack nyata.
**Security**: ID dibatasi; query parameterized; nama arsip disanitasi; path tidak diterima dari browser; `basename` menghapus traversal; file dibatasi 30 dan hanya dibaca dari direktori project/pack; respons memakai `private, no-store`.

### Sprint 10 — Duplikasi Variasi dengan Identity Sheets Bersama

- Ringkasan: menambahkan aksi duplikasi pada daftar variasi Publish Pack. Salinan membawa hipotesis, hook, CTA, dan daftar tahap bersama dari variasi sumber.
- Root cause: endpoint variasi hanya mendukung pembuatan record kosong, sehingga operator tidak dapat membuat turunan kreatif tanpa mengisi ulang data; relasi identity sheets yang sudah direpresentasikan oleh `shared_stages` belum dimanfaatkan untuk duplikasi.
- Perbaikan: `POST /api/variations` kini menerima `sourceVariationId`, memvalidasi bahwa sumber milik proyek yang sama, lalu membuat record baru dengan konten kreatif dan `shared_stages` yang sama tanpa menduplikasi asset identity sheet.
- QA: production build dan pemeriksaan diff dijalankan setelah perubahan.
- Security: source variation dibatasi dengan pasangan `id` dan `project_id`, input tetap divalidasi Zod, dan query tetap parameterized; tidak ada secret atau data provider yang ditambahkan ke browser.

### Sprint 10 — Tiga Hook dan CTA dari Brief

- Ringkasan: Publish Pack kini dapat membuat tiga kandidat variasi sekaligus dari brief yang sama: sudut masalah, manfaat/penawaran, dan audiens.
- Root cause: endpoint variasi hanya menerima satu hook dan CTA manual, sedangkan generator copy hanya memproyeksikan satu variasi menjadi satu caption.
- Perbaikan: menambahkan mode `generateFromBrief` yang membaca pain points, USP/offer, objective, audience, dan destination untuk membuat tiga record `campaign_variations` dengan identity stages bersama; UI menyediakan satu aksi batch yang eksplisit.
- QA: production build dan `git diff --check` dijalankan setelah perubahan.
- Security: project ID divalidasi melalui `ensureProject`, teks berasal dari brief project yang sudah dibatasi pada input, query insert tetap parameterized, dan tidak ada provider call, secret, HTML mentah, atau biaya eksternal.

### Sprint 10 — Perbandingan Variasi dan Aset Bersama

- Ringkasan: bagian Variasi A/B kini menampilkan matriks hipotesis, hook, dan CTA per variasi serta thumbnail aset identitas actor/product/place yang dipakai bersama.
- Root cause: kartu variasi sebelumnya hanya menampilkan nama, jenis hipotesis, dan nama tahap bersama; operator tidak dapat melihat perbedaan kreatif atau mengenali aset identitas yang tetap sama.
- Perbaikan: menambahkan comparison grid responsif dari record variasi aktual dan asset strip dari aset proyek yang sesuai identity roles, disertai daftar `shared_stages`.
- QA: production build dan `git diff --check` dijalankan setelah perubahan.
- Security: seluruh konten dirender melalui interpolasi dan atribut Vue tanpa `v-html`; aset berasal dari endpoint project-scoped yang sudah digunakan halaman, tanpa query, input, secret, atau payload provider baru.

### Sprint 10 — PRD Keputusan Final

- Ringkasan: PRD kini mencakup workflow hingga Publish, Publish Pack, variasi A/B, approval/dependency gates, active versions, immutable lineage, creative editor, explicit references, serta perbedaan runtime lokal dan target deployment.
- Root cause: PRD masih berhenti pada video, menganggap Postgres/R2 sebagai runtime saat ini, dan menyebut lineage/editor/reference selection sebagai pekerjaan berikutnya meskipun telah diimplementasikan.
- Perbaikan: memperbarui product goal, scope, route, review gates, implementation snapshot, next work, dan menambahkan sepuluh keputusan final Sprint 10; checkpoint menjadi 68/75 dengan tujuh QA tersisa.
- QA: link/path dokumentasi, heading, checklist count, dan `git diff --check` diverifikasi; production build dijalankan untuk memastikan perubahan dokumentasi/checklist tidak mengganggu repo.
- Security: perubahan hanya dokumentasi dan tidak menyentuh runtime, input, query, secret, browser data, atau provider integration.

### Sprint 10 QA — Migration Fresh dan Existing

- Ringkasan: menambahkan `npm run qa:migrations` untuk menguji seluruh migration pada database baru, upgrade database schema 001 yang sudah memiliki data proyek, dan rerun idempotent.
- Root cause: belum ada pengujian migration yang dapat diulang; runner juga hanya mencatat unexpected statement error dan tetap melaporkan sukses, sehingga schema parsial dapat lolos tanpa terdeteksi.
- Perbaikan: runner kini fail-fast untuk error selain duplicate table/column yang memang diharapkan saat rerun; smoke test memverifikasi tabel, kolom campaign brief, preservasi data legacy, dan idempotensi.
- QA: `npm.cmd run qa:migrations` lulus untuk fresh database, existing-data upgrade, dan rerun; production build serta `git diff --check` dijalankan setelahnya.
- Security: semua database QA bersifat in-memory, tidak membaca atau mengubah `data/clipcraft.db`; query test memakai nilai statis, tidak mengakses secret/provider/network, dan perubahan fail-fast mencegah aplikasi berjalan dengan schema keamanan/ownership yang tidak lengkap.

### Sprint 10 QA — Typecheck dan Production Build

- Ringkasan: strict Nuxt typecheck kini lulus dan tersedia sebagai `npm run typecheck`; production build tetap lulus.
- Root cause: strict-null guards belum lengkap, Settings memiliki response union, `sql.js` tidak memiliki type package, WASM Buffer tidak cocok dengan kontrak ArrayBuffer, CommonJS Archiver tidak memiliki callable type yang tepat, dan audio-fit mengembalikan object spread yang dapat menimpa `assetId` hasil persistensi.
- Perbaikan: menambahkan narrow/assertion pada boundary yang telah divalidasi, tipe response/runtime yang tepat, `@types/sql.js`, konversi WASM ke ArrayBuffer, signature callable Archiver, dan mengubah return audio-fit menjadi `{ ...result, assetId }`.
- QA: `npx.cmd nuxi typecheck` lulus tanpa error; `npm.cmd run build`, `npm.cmd run qa:migrations`, dan `git diff --check` dijalankan sebagai regresi.
- Security: tidak ada validasi server yang dilonggarkan; path/ownership checks tetap berlaku, query tetap parameterized, dependency type tidak menambah runtime browser, dan perbaikan `assetId` menjaga job/lineage menunjuk asset persisten yang benar.

### Sprint 10 QA — Unit Test Pipeline dan Dependency Matrix

- Ringkasan: menambahkan test Node bawaan untuk lima status pipeline dan seluruh matriks dependency Sprint 10; `npm test` menjalankan tiga test tanpa dependency test framework tambahan.
- Root cause: resolver status tertanam dalam closure `getPipeline` dan missing-dependency logic terpisah di fungsi database, sehingga aturan domain tidak dapat diuji secara terisolasi.
- Perbaikan: mengekstrak `resolvePipelineStatus`, `missingDependencies`, dan `STAGE_DEPENDENCIES` ke modul domain murni yang digunakan langsung oleh runtime dan unit test.
- QA: `npm.cmd test` lulus 3/3; typecheck, production build, migration QA, dan `git diff --check` dijalankan sebagai regresi.
- Security: test tidak memakai database pengguna, provider, network, filesystem media, atau secret; urutan missing dependency tetap deterministik sehingga API tidak kehilangan blocker wajib.

### Sprint 10 QA — Approval Gate API

- Ringkasan: menambahkan `npm run qa:approval-gates` yang menjalankan build server dengan database sementara, membuat proyek, lalu membuktikan Scene dan Video mengembalikan `409 MISSING_DEPENDENCIES` tanpa membuat job.
- Root cause: belum ada bukti HTTP end-to-end bahwa gate berjalan sebelum job/provider call. Test pertama juga menemukan `/api/video/prompt` dan `/submit` tidak terdaftar sebagai subroute Nitro karena keduanya berada dalam `api/video.ts`, sehingga request mendapat SPA HTML 200.
- Perbaikan: memisahkan Video menjadi `video/prompt.post.ts` dan `video/submit.post.ts`; menambahkan override `CLIPCRAFT_DB_PATH` untuk runtime QA terisolasi; test memastikan missing dependency tepat dan daftar job tetap kosong.
- QA: production build membundel kedua route Video; `npm.cmd run qa:approval-gates` lulus untuk Scene dan Video; unit test, typecheck, migration QA, dan `git diff --check` dijalankan sebagai regresi.
- Security: database QA dibuat di direktori temp dan dihapus setelah test; API key dikosongkan, dry-run aktif, tidak ada network provider, job/provider call tidak tercapai, serta default database produksi tetap `data/clipcraft.db` bila override tidak diberikan.

### Sprint 10 QA — Browser hingga Video Approval

- Ringkasan: menambahkan `npm run qa:browser-video` untuk memverifikasi workspace proyek fresh, halaman Video, approval review, dan perubahan pipeline menjadi `video: approved` melalui Chromium headless.
- Root cause: build dan API tests belum membuktikan response approval dirender kembali sebagai state pipeline yang benar di browser tanpa console/page error.
- Perbaikan: fixture database sementara membentuk proyek baru dengan approval upstream valid dan video `needs_review`; Playwright membuka UI, menjalankan approval dari origin browser, membaca pipeline setelah navigasi ulang, dan menangkap console/page errors.
- QA: browser QA lulus tanpa error; Video berubah menjadi approved. Regression typecheck, unit test, approval-gate API, migration QA, production build, dan `git diff --check` dijalankan.
- Security: test memakai temp DB dan dry-run, tidak membaca data pengguna atau secret, tidak memanggil provider/network eksternal, dan menghapus fixture setelah browser/server ditutup.
### Sprint 10 — Browser QA state alternatif (2026-07-11)

- Ringkasan: menambahkan QA browser terisolasi untuk empty, failed, retry, rejected, dan stale-version state, lalu menandai checklist terkait selesai.
- Akar masalah: QA browser sebelumnya hanya mencakup jalur sukses project baru sampai approval video sehingga state alternatif belum memiliki bukti regresi otomatis.
- Perbaikan: menambahkan `scripts/browser-state-qa.mjs` dengan database temporer dan fixture deterministik, serta perintah `npm run qa:browser-states`.
- QA: `npm run qa:browser-states`, typecheck/build, test, dan pemeriksaan diff dijalankan untuk permukaan yang disentuh.
- Keamanan: fixture memakai database temporer; request mutasi tetap melewati API tervalidasi, tidak menambah endpoint, rahasia, SQL dinamis, HTML mentah, atau data browser baru.
## 2026-07-11 - OpenAI Reasoning Parameter Compatibility

- **Bug**: Prompt jobs failed with HTTP 400 `Unknown parameter: 'reasoning'` when the configured provider was OpenAI.
- **Root cause**: The adapter always sent 9router's nested `reasoning: { effort: 'high' }` payload, even though OpenAI expects the flat `reasoning_effort: 'high'` parameter on Chat Completions.
- **Fix**: Select the reasoning parameter shape by provider: flat `reasoning_effort` for OpenAI and nested `reasoning` for 9router-compatible calls.
- **Follow-up**: OpenAI then rejected the adapter's default `temperature: 0.4` because the active reasoning model only supports its default temperature. The adapter now omits `temperature` for OpenAI with high reasoning while retaining explicit temperature for other provider/mode combinations.
- **QA**: Added regression coverage for both provider payload shapes; typecheck, tests, and production build were run.
- **Security**: No user-controlled URL, query, secret, or browser-exposed data was added, and the built client contains no matching API key. A pre-existing untracked file, `api openai 9router.txt`, contains an OpenAI-style key and must remain uncommitted; rotate that credential and remove the plaintext file after preserving it in a secret manager.
# Prompt reference images

- 2026-07-11: Prompt generation now sends selected project image assets to the configured vision-capable LLM as multimodal `image_url` data URLs. Previously, the model received only a local `/api/media/...` URL as text and could not inspect the image. Reference IDs are revalidated against the job project before files are read.
# 2026-07-12 — Restore generated identity image on page load

- Ringkasan: gambar hasil generasi yang sudah sukses kini kembali tampil ketika halaman `/character`, `/product`, atau `/environment` dibuka ulang.
- Akar masalah: `ReferenceStudio` hanya mengisi preview dari callback job aktif dan tidak mengambil aset generated terbaru saat komponen dimuat.
- Perbaikan: memuat aset `generated` terbaru milik project, mencocokkan `metadata.imageType` dengan tahap aktif, lalu memulihkan job terkait agar panel review tetap tersedia.
- Berkas: `app/components/ReferenceStudio.vue`.
## 2026-07-12 - Scene Satu Klik untuk Pengguna Non-Kreatif

- Ringkasan: menyederhanakan `/scene` dari formulir brainstorming menjadi pembuatan konsep video satu klik.
- UX: brief, audiens, penawaran, durasi, dan aset kini selalu diambil dari Project; hasil ditampilkan sebagai Pembuka, Alur Video, Dialog, dan Penutup, sedangkan edit serta catatan produksi dipindahkan ke bagian lanjutan.
- Otomasi: scene baru otomatis menjadi versi aktif sehingga pengguna dapat langsung melanjutkan ke Storyboard tanpa memilih radio button.
- Target segment: pengguna tidak lagi diminta memahami atau mengisi ulang detail kreatif yang sudah tersedia pada Project.
## 2026-07-12 - Storyboard Satu Klik dan Editor Kreatif Opsional

- Ringkasan: menyederhanakan `/storyboard` menjadi satu aksi utama yang otomatis menyusun prompt lalu membuat gambar storyboard.
- UX: Scene aktif dipakai otomatis; pengguna tidak lagi memilih Scene atau menjalankan pembuatan prompt dan gambar sebagai dua pekerjaan terpisah.
- Progressive disclosure: pilihan referensi, prompt mentah, metadata model, dan Editor Kreatif dipindahkan ke `Pengaturan lanjutan` serta diberi penjelasan bahwa semuanya opsional.
- Target segment: alur utama hanya menampilkan konsep aktif, tombol `Buat Storyboard`, dan hasil visual; kontrol operator tetap tersedia tanpa membebani pengguna umum.

## 2026-07-12 - Audio Ringkas dan Bahasa Indonesia Terkunci

- Ringkasan: menghapus Editor Kreatif dari `/audio` agar pengguna cukup membuat naskah, memilih suara, membuat audio, dan menyesuaikan durasi.
- Akar masalah: Editor Kreatif menambahkan isian operator yang tidak diperlukan pada alur pengguna umum; deteksi bahasa berbasis kata juga dapat gagal pada naskah pendek lalu membiarkan provider menebak bahasa.
- Perbaikan: request Kie ElevenLabs TTS non-dialogue kini selalu mengirim `language_code: "id"`, sesuai dukungan language enforcement pada Turbo v2.5.
- Berkas: `app/pages/audio.vue`, `server/utils/kie.ts`.

## 2026-07-12 - Loading Audio dan Alias Model Kie Turbo 2.5

- Ringkasan: tombol `Buat Audio` kini menampilkan spinner dan tetap terkunci sampai job selesai atau gagal.
- Akar masalah: state loading dimatikan segera setelah API membuat job, bukan setelah runner menyelesaikannya; nilai env `text-to-speech-turbo-2-5` juga dikirim mentah walaupun Kie meminta identifier penuh `elevenlabs/text-to-speech-turbo-2-5`.
- Perbaikan: penyelesaian state dipindahkan ke callback job tracker dan alias model dinormalisasi ke identifier Kie yang didukung.
- QA: ditambahkan regression test untuk lifecycle loading dan normalisasi model.

## 2026-07-12 - Tag Performa Tidak Lagi Dibaca TTS

- Ringkasan: naskah untuk Turbo 2.5 kini berupa teks ucapan polos; tag seperti `[warm]`, `[serious]`, dan `[pause 0.3s]` tidak lagi dikirim sebagai teks suara.
- Akar masalah: prompt masih dirancang untuk ElevenLabs v3 dan menghasilkan performance tags, sedangkan Turbo 2.5 dapat membacanya secara literal.
- Perbaikan: prompt audio memakai tanda baca untuk pacing, dan boundary adapter membersihkan daftar tag performa lama agar naskah tersimpan sebelumnya tetap aman saat dibuat ulang.
- Berkas: `prompts/audio-script.md`, `server/utils/audio-script.ts`, `server/utils/kie.ts`.

## 2026-07-12 - Audio 15 Detik dan Pelafalan Indonesia

- Ringkasan: target durasi proyek kini masuk ke prompt audio dan hasil 15 detik dibatasi maksimal 33 kata; `UMKM` diperluas sebelum TTS agar tidak dieja dengan pelafalan Inggris.
- Akar masalah: route audio hanya mengirim dialog tanpa durasi proyek, sementara `language_code: "id"` tidak menjamin voice premade melafalkan singkatan lokal dengan benar.
- Perbaikan: menambahkan konteks durasi/bahasa, batas 2,25 kata per detik di prompt dan server, normalisasi pelafalan di boundary TTS, serta mengganti pilihan UI dengan voice ID Turbo 2.5 yang tercantum pada dokumentasi Kie.
- QA: regression test mencakup batas 33 kata dan ekspansi `UMKM`.

## 2026-07-12 - Video Satu Klik untuk Pengguna Umum

- Ringkasan: `/video` kini hanya meminta satu aksi `Buat Video`; sistem otomatis membuat prompt teknis lalu mengirim job video memakai Scene aktif, audio fitted, durasi proyek, dan format yang diturunkan dari platform.
- Akar masalah: alur lama meminta pemilihan Scene ulang, dua tombol generasi, prompt mentah, Editor Kreatif, referensi, durasi, rasio, status teknis, serta lineage pada jalur utama.
- Perbaikan: kontrol referensi, prompt, durasi, dan format dipindahkan ke `Pengaturan lanjutan`; Editor Kreatif dihapus dari Video; loading bertahan sepanjang job prompt dan video; hasil langsung menampilkan preview serta review.
- UX: status memakai kalimat manusiawi, tombol utama berubah menjadi `Buat Ulang Video` setelah berhasil, detail lineage disembunyikan, dan karakter encoding rusak dihapus.
- QA: regression test memastikan satu aksi utama, advanced disclosure, tanpa Editor Kreatif, dan lifecycle loading gagal/sukses.

## 2026-07-12 - Payload Grok Imagine Video Kie

- Ringkasan: adapter video kini menormalisasi alias lama `grok-imagine-video-1-5-preview` menjadi model Kie saat ini: `grok-imagine/text-to-video` atau `grok-imagine/image-to-video` bila ada referensi.
- Akar masalah: payload generik mengirim `images` dan `audio`, sedangkan schema Grok Kie memakai `image_urls` serta memerlukan konfigurasi model seperti `mode`, `resolution`, durasi 6–30 detik, dan pemeriksaan NSFW.
- Perbaikan: payload Grok sekarang mengirim `prompt`, `mode: normal`, rasio, durasi terbatasi, `resolution: 720p`, `nsfw_checker`, dan `image_urls` hanya untuk image-to-video. Model Grok tidak menerima input audio; audio fitted tetap tercatat pada workflow tetapi tidak dikirim sebagai field yang tidak didukung.
- Konfigurasi contoh diperbarui ke `KIE_VIDEO_MODEL=grok-imagine/text-to-video`.
## 2026-07-12 — Sprint 11.1 Video fail-closed preflight

**Masalah:** `/video` dapat membuat prompt job dan video job ketika reference set kosong, active dependency hanya diperiksa sebagian, fitted audio yang dikirim tidak harus sama dengan versi aktif, dan prompt placeholder seperti “Please provide the approved materials” tetap diteruskan ke provider. Kondisi ini menyebabkan generation berbayar berjalan tanpa context visual yang cukup.

**Akar masalah:** Gate lama hanya membuktikan keberadaan approval `scene`, `storyboard`, dan `audio`; route prompt/submit tidak memiliki satu preflight contract bersama. UI juga hanya memakai pipeline status umum, sehingga tombol masih dapat aktif tanpa reference selection yang valid.

**Perbaikan:** Menambahkan `video-preflight.ts` sebagai fail-closed boundary untuk memvalidasi active character/product/environment/scene/storyboard/audio, tipe dan kepemilikan active record, kesamaan scene/audio request dengan versi aktif, minimal satu reference image project-owned, serta prompt minimum yang tidak meminta input tambahan. Preflight dipanggil sebelum `createJob` pada route prompt dan submit. Endpoint `/api/video/preflight` memberi state blocker ke UI; tombol generation tetap nonaktif sampai pemeriksaan server lulus.

**Error contract:** Kegagalan mengembalikan `VIDEO_PREFLIGHT_FAILED`, daftar `issues`, dan `missing` untuk dependency aktif. Missing approval menggunakan HTTP 409; input atau prompt invalid menggunakan HTTP 422.

**QA:** 31 unit test lulus, typecheck lulus, production build lulus, approval-gate HTTP QA lulus, dan video-preflight HTTP QA membuktikan reference kosong serta prompt placeholder menghasilkan nol job/provider task. Security review mencakup batas panjang/count Zod, project ownership, MIME image allowlist, active version type, parameterized query, dan kegagalan sebelum provider call.
## 2026-07-12 — Sprint 11.2 Honest video failure status

**Masalah:** Prompt video ditandai `completed` setiap kali LLM mengembalikan teks, termasuk respons placeholder yang meminta bahan. Output provider juga langsung menjadi `needs_review` setelah download tanpa memverifikasi container atau metadata file. `/video` membuang alasan gagal dari job tracker, sedangkan `/queue` hanya menampilkan label generik “Gagal”.

**Akar masalah:** Runner menyamakan transport success dengan contract success. Tidak ada semantic validation di antara respons LLM dan penyimpanan `prompt_records`, tidak ada output contract gate sebelum insert asset/`needs_review`, dan job status ditulis sebelum audit event/generation run selesai sehingga terminal state dapat terlihat setengah tersimpan.

**Perbaikan:** `prompt_video` sekarang menjalankan semantic guard sebelum membuat prompt record. Respons invalid menghasilkan `validation_failed`, `jobs.status=failed`, `last_error` eksplisit, dan `generation_runs.status=failed`. Video runner mengulang preflight saat eksekusi untuk menangkap dependency yang menjadi stale, memvalidasi signature MP4 (`ftyp`), ukuran, MIME, ekstensi, dan metadata hasil sebelum membuat asset atau status `needs_review`. Terminal `failed` ditulis terakhir setelah event, attempt, dan generation run tersimpan. `/video` dan `/queue` kini menampilkan `last_error` lengkap secara inline.

**Status contract:** Padanan `invalid_output` menggunakan status stabil `failed` + structured `validation_failed` event + `last_error`. Pilihan ini mempertahankan retry, filter queue, tracker, dan kompatibilitas database tanpa migration status baru.

**QA:** 34 unit test lulus, typecheck lulus, production build lulus. Isolated HTTP QA memakai fake LLM dan fake Kie: output “Please provide...” menjadi failed tanpa prompt record baru; MP4 korup menjadi failed tanpa video asset atau `needs_review`; kedua kasus menyimpan generation run failed dan tepat satu validation event. Security review memastikan provider bytes ditolak sebelum penyimpanan asset dan error UI tetap dirender sebagai interpolasi Vue, bukan HTML.

## 2026-07-12 — Sprint 11.3 Immutable video generation context

**What:** Menambahkan service `buildVideoGenerationContext(projectId, variationKey)` yang merakit campaign brief dan claim constraints, scene aktif lengkap, active character/product/environment beserta prompt sumber, storyboard dan prompt-nya, fitted/raw audio beserta script, durasi aktual dan voice, variation selections, serta creative version/regeneration review yang dipilih.

**Why:** Prompt dan video sebelumnya bergantung pada ID yang dikirim browser serta query record aktif/terbaru pada tahap berbeda. Kondisi itu tidak menyediakan satu bukti immutable yang dapat merekonstruksi input generation setelah state project berubah.

**Where:** `server/utils/video-generation-context.ts`, migration `005_video_generation_contexts.sql`, route `/api/video/prompt` dan `/api/video/submit`, variation handoff di `app/pages/video.vue`, migration/runtime QA, regression test, task Sprint 11, dan index task.

**Implementation:** Context dibangun hanya dari query parameterized dengan filter `project_id`, active version eksplisit, dan `variation_key` eksplisit. Snapshot disimpan sebelum prompt job ke tabel append-only `video_generation_contexts`, diberi checksum SHA-256, dan dilindungi trigger SQLite yang menolak `UPDATE`. Prompt job menyimpan snapshot ID/hash dan context utuh; video submit mengambil linkage dari generation run milik prompt, memverifikasi project, variation, dan checksum, lalu meneruskan snapshot yang sama tanpa membangun ulang latest state.

**Security:** Project/variation key dibatasi format dan panjang; seluruh dependency ID diverifikasi kepemilikannya; active role/type, source prompt, audio lineage, dan persisted variation reference set divalidasi fail-closed. Dynamic `IN` query hanya membentuk placeholder, sedangkan nilai tetap dibind sebagai parameter. Snapshot tidak memuat API key atau provider credential.

**QA:** 38 unit/regression test lulus, typecheck lulus, migration QA lulus untuk fresh upgrade, existing-data upgrade, idempotent rerun, dan immutable update rejection; production build lulus. Isolated HTTP video QA membuktikan context snapshot dibuat dan dilink dengan hash 64 karakter, prompt invalid tetap gagal, prompt valid memakai snapshot yang sama saat submit, dan output provider korup tetap ditolak.

## 2026-07-12 — Sprint 11.4 Provider-aware video prompt assembly

**Masalah:** Prompt video masih memakai template Seedance generik dan dump JSON context tanpa kontrak output yang cukup. Runner hanya menyimpan reference image pada `prompt_records.input_refs`, sementara validator tidak membuktikan section wajib atau keterkaitan hasil dengan konsep dan produk project.

**Perbaikan:** Menambahkan assembler allowlist `video-prompt-assembly.ts` yang menyusun brief, scene/timeline, storyboard, identity descriptions, fitted-audio timing, durasi project, aspect ratio, dan model Kie aktif di dalam trust boundary eksplisit. Template kini provider-aware; saat model aktif Grok Imagine, instruksi menggunakan pola Grok image-to-video dan tidak mengasumsikan fitur Seedance. Key database lama `seedance2_video_prompt_v1` dipertahankan hanya untuk kompatibilitas lineage.

**Integrity contract:** Snapshot dibatasi 256 KiB, string 32.000 karakter, array 200 item, kedalaman 12, dan prompt context allowlist 64 KiB. Output wajib memiliki `[BRIEF]`, `[SCENE]`, `[CHARACTER]`, `[PRODUCT]`, `[ENVIRONMENT]`, `[STORYBOARD]`, `[ACTION]`, `[AUDIO]`, `[CTA]`, dan `[NEGATIVE]`, serta harus menyebut keyword konsep dan produk project. Output FitPro/workout untuk fixture AI Video Maker/UMKM ditolak sebelum prompt record dibuat.

**Lineage:** `prompt_records.input_refs` untuk prompt video sekarang memuat project, scene, identity asset/source prompt, storyboard asset/source prompt, fitted/raw audio, audio-script prompt, creative/regeneration record bila ada, reference selection, dan immutable context snapshot ID. Scene/context yang diterima runner tidak lagi menjadi field mati karena telah dipakai untuk membangun dan memvalidasi input LLM sebelum job dibuat.

**QA dan security:** 42 unit/regression test lulus, typecheck lulus, production build lulus, `git diff --check` lulus, dan isolated HTTP video QA lulus. QA menangkap request LLM aktual untuk membuktikan AI Video Maker/UMKM, Grok image-to-video, durasi 15 detik, rasio 9:16, dan trust boundary benar-benar terkirim; database QA membuktikan seluruh input record ID tersimpan. Semua query tetap parameterized, context provider hanya memuat field allowlist tanpa credential/path media, dan instruksi di data context diperlakukan sebagai untrusted.

## 2026-07-12 — Sprint 11.5 Deterministic video reference resolution

**Masalah:** Default reference Video sebelumnya berasal dari aset upload terbaru per tipe, bukan active character/product/environment/storyboard yang disetujui. Selection dapat diedit menjadi kombinasi role arbitrer, query runner dengan `IN (...)` tidak mempertahankan urutan, dan Grok menerima array gambar tanpa capability cap yang eksplisit. Preview UI karena itu belum menjadi bukti payload provider aktual.

**Perbaikan:** Menambahkan policy murni dan resolver server yang mengambil tepat empat active asset project-owned dalam urutan `character → product → environment → storyboard`, memvalidasi `version_type`, MIME gambar, serta role dari metadata/role/type, lalu mempersist selection per project dan variation sebelum prompt job. Endpoint general `variation-selections` tidak lagi menerima mutasi stage Video; selection Video hanya dapat dibuat resolver deterministik.

**Strategi provider:** Untuk Grok Imagine image-to-video, capability ditetapkan maksimal satu gambar dengan strategy `storyboard_sheet`. Character, product, dan environment tetap dicatat sebagai sumber resolusi/context, sedangkan storyboard aktif—yang merangkum identity dan urutan shot—menjadi satu-satunya reference aktual. Adapter Kie menolak defense-in-depth bila Grok menerima lebih dari satu gambar. Provider multi-reference mempertahankan urutan empat role tersebut.

**Preview dan invalidation:** `/video` menampilkan kartu reference aktual berbadge “Akan dikirim ke provider”, model, strategy, limit, dan daftar empat active source. ID yang di-emit UI berasal dari response resolver yang sama dengan selection persisten dan preflight. Perubahan selection menghapus approval Video/Publish; perubahan active character/product/environment/storyboard menghapus selection Video yang stale serta approval downstream sehingga resolver wajib dijalankan ulang.

**QA dan security:** 49 unit/regression test lulus, typecheck lulus, production build lulus, isolated HTTP video QA lulus, dan `git diff --check` lulus. QA HTTP membuktikan empat active role ter-resolve, selection persisten hanya storyboard, prompt memakai selection tersebut, serta payload Kie aktual memiliki tepat satu `image_urls` storyboard. Query asset tetap difilter `project_id` dan parameterized; submitted IDs harus identik beserta urutannya dengan selection server, storyboard wajib, stale selection fail-closed, dan runner merekonstruksi urutan dari map ID alih-alih mengandalkan order SQL `IN`.

## 2026-07-12 — Sprint 11.6 Verified fitted-audio mux

**Masalah:** Runner sebelumnya membentuk URL fitted audio tetapi adapter Grok membuang field tersebut, lalu menyimpan video provider langsung sebagai final. Dengan demikian audio provider yang tidak terkait dapat tetap lolos dan metadata `fittedAudioAssetId` hanya menjadi klaim lineage tanpa bukti media.

**Capability contract:** Matrix model disimpan di `docs/video-provider-capabilities.md` dan direpresentasikan oleh `video-capabilities.ts`. Grok text-to-video menerima nol image, Grok image-to-video menerima satu storyboard, keduanya berdurasi 6–30 detik dengan rasio 9:16/16:9/1:1, tidak menerima native audio input, dan wajib memakai post-process `mux_fitted_audio`. Model tanpa capability terdokumentasi gagal tertutup.

**Perbaikan:** Runner memverifikasi record serta file fitted audio project-owned sebelum memanggil provider dan tidak lagi mengirim `audio` ke Grok. Setelah video visual diunduh dan lolos signature MP4, FFmpeg memetakan hanya `0:v:0` dari provider dan `1:a:0` dari fitted audio sehingga audio generated provider dibuang. Video stream disalin tanpa re-encode; audio dinormalisasi EBU R128 (`I=-16`, `LRA=11`, `TP=-1.5`) dan dikodekan AAC 192 kbps, 48 kHz stereo. Tidak ada `-shortest`; provider video dan fitted audio harus sudah sesuai target dalam toleransi 0,6 detik sebelum mux, lalu stream final diperiksa lagi.

**Verification dan lineage:** Audio fitted serta audio final didecode ke PCM mono 8 kHz dan diringkas sebagai fingerprint envelope 100 ms. Korelasi terbaik dengan toleransi offset 200 ms wajib minimal 0,90; nilai di bawah threshold menghasilkan `validation_failed`, job `failed`, dan tidak membuat asset Video. Metadata/lineage menyimpan fitted/raw source asset ID, checksum SHA-256 source audio, fingerprint source/final, checksum PCM audio final, checksum video final, durasi semua stream, correlation/threshold, serta parameter transformasi. Event `audio_mux_verified` dibuat sebelum status `needs_review`.

**QA dan security:** 54 unit/regression test lulus, typecheck lulus, production build lulus, isolated HTTP video QA lulus, dan `git diff --check` lulus. Test membuktikan scaling loudness tetap melewati korelasi sedangkan pola audio tidak terkait ditolak, command tidak memakai shell/`-shortest`, mapping membuang audio provider, dan mux verification terjadi sebelum persistence/status review. Semua executable dipanggil dengan `execFile` dan array argument, temporary directory acak selalu dihapus, serta media path fitted harus lolos project storage boundary. Integrasi mux binary nyata tidak dapat dijalankan pada workstation ini karena symlink WinGet `ffmpeg.exe`/`ffprobe.exe` menunjuk target yang sudah tidak ada; deployment wajib menyediakan `FFMPEG_PATH` dan `FFPROBE_PATH` yang valid.

## 2026-07-12 — Sprint 11.7 Explicit provider mode and actual payload contract

**Masalah:** Adapter sebelumnya menormalisasi alias text/image secara diam-diam berdasarkan keberadaan array URL, sementara runner mengirim URL `localhost` yang tidak dapat diakses provider. Response “success” tanpa output URL baru berakhir sebagai timeout, URL output belum memiliki SSRF boundary, dan audit hanya menyimpan task ID tanpa model/mode/payload aktual.

**Perbaikan:** Menambahkan provider contract yang memilih `image-to-video` secara eksplisit ketika approved reference tersedia dan menolak workflow identity continuity tanpa reference. Empat alias yang didukung (`grok-imagine-video-1-5-preview`, `grok-imagine-video`, `grok-imagine/text-to-video`, dan `grok-imagine/image-to-video`) selalu dinormalisasi ke capability/mode yang tercatat bersama alasan `approved_reference_set_requires_image_to_video`. Unknown model, duration, ratio, reference count, serta text-to-video continuity gagal tertutup.

**Media boundary:** Runner membaca reference hanya dari path project-owned dan MIME image, lalu meng-upload byte aktual melalui `KIE_UPLOAD_URL`; URL browser/localhost tidak lagi diteruskan. URL hasil upload dan output provider harus valid, tanpa credential, maksimal 2.048 karakter, HTTPS, dan bukan loopback/private network. HTTP loopback hanya diizinkan ketika `KIE_BASE_URL` sendiri loopback untuk isolated QA. Download menolak redirect, MIME selain `video/mp4`, dan `Content-Length` di atas batas storage 20 MB.

**Audit contract:** Migration `006_video_provider_contracts.sql` menambahkan `provider_model`, `provider_mode`, `provider_task_id`, `provider_request_snapshot`, dan `provider_response_snapshot` pada `generation_runs`. Runner juga menyimpan event immutable `provider_submitted` dan metadata asset. Snapshot menghapus query/hash signed URL, meredaksi key/token/secret/authorization, serta mengganti prompt mentah dengan SHA-256 dan panjang. Lineage API mengembalikan contract provider dari generation run tanpa membocorkan signed URL atau prompt mentah.

**Response dan UI:** Task ID dibatasi format/panjang; JSON/status response divalidasi; status completed tanpa output URL langsung menjadi failure; output URL divalidasi sebelum fetch. UI kini menyatakan fitted audio “akan dimux setelah visual selesai”, bukan seolah-olah Grok menerima audio native, dan storyboard dijelaskan sebagai panduan continuity, bukan jaminan identity sempurna.

**QA dan security:** 63 unit/regression test lulus, typecheck lulus, migration QA lulus untuk fresh/existing/idempotent, production build lulus, isolated HTTP video QA lulus, dan `git diff --check` lulus. QA HTTP membuktikan signed upload URL dikirim utuh ke payload Kie tetapi token dihapus dari snapshot audit; normalized image mode, task ID, sanitized request/response, serta event submission tersimpan pada generation run yang gagal output validation.

## 2026-07-12 — Sprint 11.8 Cross-stage consistency validator

**Masalah:** Approval tiap tahap belum membuktikan bahwa durasi project, fitted audio, scene timeline, storyboard shot timing, identity, wardrobe, product/interface, dan environment saling konsisten. Storyboard 20 detik dapat melewati project/audio 15 detik, dan perubahan dependency upstream hanya mencabut approval Video/Publish sehingga Scene, Storyboard, atau Audio lama tetap terlihat valid.

**Validator:** Menambahkan `video-consistency.ts` dengan warning terstruktur (`key`, `severity`, `stage`, `dependencyStage`, `message`, dan detail aman). Validator memeriksa timeline dimulai dari 0, tidak memiliki gap/overlap, berakhir pada durasi project, serta menolak overflow tanpa keputusan trim eksplisit. Durasi audio dibandingkan dengan project dalam toleransi 0,25 detik. Deskripsi source prompt aktif dibandingkan dengan section Storyboard untuk konflik environment (termasuk bedroom versus home-office), identity/hair, wardrobe item/warna, dan bentuk produk/interface.

**Gate approval dan generation:** Video preflight sekarang menggabungkan seluruh consistency issue sehingga prompt/job provider tidak dibuat ketika chain aktif bertentangan. Endpoint preview `/api/reviews/:jobId/consistency` mengevaluasi candidate asset sebelum approval. `ReviewPanel` menampilkan warning per tahap dan meminta acknowledgement eksplisit; approval API menghitung ulang server-side dan mengembalikan `CONSISTENCY_ACKNOWLEDGEMENT_REQUIRED` bila warning belum diakui.

**Invalidation:** Perubahan Character/Product/Environment menginvalidasi Scene→Storyboard→Audio→Video→Publish; perubahan Scene menginvalidasi Storyboard→Audio→Video→Publish; perubahan Storyboard menginvalidasi Audio→Video→Publish; perubahan Audio menginvalidasi Video→Publish. Active version downstream dihapus, generation run ditandai `invalidated`, selection reference Video dibuang, dan publish pack dipertahankan sebagai audit record tetapi diberi `invalidated_at`/alasan serta tidak dapat didaftar, dirender, atau diunduh. Migration `007_consistency_invalidation.sql` ditambahkan; migration `006_video_provider_contracts.sql` yang sebelumnya belum terdaftar juga dimasukkan ke runner migration.

**Perbaikan gate terkait:** Route prompt Video menjalankan gate active dependency sebelum reference resolution, kemudian menjalankan full preflight setelah selection deterministik dipastikan. Project tanpa approval lengkap kembali menghasilkan HTTP 409 `MISSING_DEPENDENCIES` alih-alih error reference HTTP 422 tanpa mengubah urutan persist-selection→preflight untuk project yang lengkap.

**QA:** 70 unit/regression test lulus, typecheck lulus, migration QA fresh/existing/idempotent lulus, production build lulus, dan isolated approval-gate HTTP QA lulus. Fixture mencakup 15→20 detik tanpa trim, trim eksplisit, bedroom→home-office, perubahan woman/long black hair/cream T-shirt menjadi man/short blonde hair/red dress, mobile app menjadi desktop website, decimal/en-dash timeline, wiring preflight/approval, dan invalidasi downstream.

## 2026-07-12 — Sprint 11.9 Planned versus actual provider lineage

**Masalah:** `generation_runs.input_snapshot` hanya merekam payload job dan detail proses menampilkan semua input sebagai satu lineage, sehingga operator tidak dapat membedakan aset yang direncanakan, field yang benar-benar masuk ke normalized provider payload, dan fitted audio yang baru digunakan setelah provider selesai. Response polling juga menimpa snapshot response submission awal.

**Planned snapshot:** Route submit menjalankan preflight lalu membangun `planned_input_snapshot` sebelum generation run dibuat. Snapshot memuat immutable context ID/hash, prompt ID/checksum, ordered reference ID/file/checksum, fitted-audio ID/file/checksum dengan strategy `mux_after_generation`, variation, durasi, dan rasio. Runner menghitung ulang SHA-256 prompt/reference/audio dari byte aktual sebelum upload/submission dan gagal tertutup bila sumber berubah sejak preflight.

**Actual provider snapshot:** Setelah adapter memilih model/mode, menormalisasi payload, dan meredaksi prompt, secret, serta signed URL, runner menyimpan `provider_request_snapshot` dengan `actualUsage`. Hanya prompt dan reference yang benar-benar hadir dalam normalized payload berstatus `sent`; audio Grok eksplisit `sent: false`. `provider_response_snapshot`, model, mode, task ID, dan waktu submission disimpan sekali. Response polling berikutnya masuk sebagai event `provider_completed`/`provider_failed` sehingga snapshot submission tidak ditimpa.

**Checksum dan immutability:** Migration `008_video_actual_lineage.sql` menambahkan checksum prompt, ordered references, audio source, provider output, dan final muxed output beserta timestamp submission/completion. Trigger SQLite write-once menolak perubahan pada setiap field lineage setelah nilainya tercatat, sehingga planned, request/response, task metadata, dan checksum tiap fase tidak dapat ditulis ulang.

**Detail proses:** API lineage kini mengembalikan kelompok `planned`, `sent`, `postProcess`, status perbandingan `sent_exact`/`planned_only`/`post_process_verified`, dan checksum. `AssetLineage` menampilkan dua kolom “Direncanakan saat preflight” versus “Benar-benar dikirim provider”; fitted audio diberi label “Dimux, bukan dikirim”, dan reference/audio tidak pernah diklaim digunakan provider bila field aktual tidak hadir.

**QA dan security:** 74 unit/regression test lulus, typecheck lulus, migration QA fresh/existing/idempotent serta write-once lulus, production build lulus, dan isolated video-preflight HTTP QA lulus. QA membuktikan sanitized storyboard reference tercatat sebagai sent, audio tercatat false, planned/checksum tersimpan, response submission tetap immutable, final polling response tersedia di audit event, serta provider output korup tetap gagal tanpa video asset. Fixture HTTP diperbarui dengan timeline scene/storyboard 15 detik agar memenuhi consistency gate Sprint 11.8.

## 2026-07-12 — Sprint 11.10 Truthful and verifiable Video UX

**Masalah:** Penyederhanaan `/video` sebelumnya memindahkan reference preview ke pengaturan lanjutan dan menghapus panel `Input Aktif`. Pengguna hanya melihat ringkasan scene/audio, tanpa dapat membedakan aset yang masuk prompt, storyboard file yang benar-benar dikirim provider, atau audio yang baru dimux setelah generation. Capability provider dan hasil preflight juga belum terlihat sebagai contract yang mudah dipahami.

**Input Aktif:** Panel utama kini menampilkan scene aktif, empat thumbnail Talent/Produk/Environment/Storyboard, dan nama fitted audio sebelum tombol generation. Setiap sumber memiliki badge penggunaan eksplisit: scene/talent/product/environment `hanya untuk prompt`, storyboard `akan dikirim`, dan fitted audio `akan di-mux setelah generation`. Copy menjelaskan bahwa audio tidak dikirim ke provider visual dan baru mengganti audio provider setelah visual selesai.

**Provider dan preflight:** Preflight menerima durasi serta aspect ratio aktual, memverifikasi capability model/mode, image-reference support/limit, duration range, ratio, native-audio flag, dan final-audio strategy. Response aman mengembalikan ringkasan provider tanpa credential. UI menampilkan status hijau bila workflow didukung atau warning merah keras beserta alasan Bahasa Indonesia bila capability tidak cocok. Missing active visual role dan input schema invalid juga dilokalkan; tombol tetap disabled selama blocker ada.

**Override:** Jalur default project tidak menampilkan confirmation. Confirmation hanya muncul ketika durasi atau format di pengaturan lanjutan berbeda dari default project. Override durasi yang dikonfirmasi diteruskan secara konsisten ke preflight, immutable video prompt context, prompt assembly, video submit, runner preflight, dan planned lineage—bukan hanya mengubah kontrol UI.

**QA:** 78 unit/regression test lulus, typecheck lulus, production build lulus, dan isolated video-preflight HTTP QA lulus. HTTP QA membuktikan provider `grok-imagine/image-to-video` dinyatakan supported dengan native audio false serta strategy `mux_fitted_audio`. Regression test memverifikasi panel berada sebelum detail lanjutan, semua thumbnail/badge/copy jujur hadir, unsupported-provider warning dan blocker Indonesia tersedia, default path tanpa confirmation, serta override dipropagasikan ke context. Browser in-app tidak tersedia pada sesi QA, sehingga inspeksi visual interaktif tidak dijalankan; browser eksternal tidak dipakai sesuai aturan skill.

## 2026-07-12 — Pemulihan polling gambar Kie setelah restart

**Masalah:** Job Character dapat tertinggal berstatus `running` setelah dev-server reload atau proses server restart ketika Kie sudah menerima task. Poller sebelumnya hanya mengambil job `queued`, sehingga task Kie yang sebenarnya selesai tidak pernah diambil, diunduh, atau disimpan sebagai asset; tombol **Buat Gambar** terus berputar.

**Perbaikan:** Poller kini memprioritaskan job image `running` yang terinterupsi. Runner membaca `kieTaskId` tervalidasi dari metadata, melanjutkan polling task yang sama, dan mencatat event `resumed` tanpa mengirim generation baru ke Kie. Setelah provider selesai, jalur download, penyimpanan asset, dan status `needs_review` tetap memakai mekanisme yang sama.

**QA:** Regression test memastikan recovery memilih job image `running`, memakai task ID lama, dan tidak memanggil submit Kie pada jalur resume.

## 2026-07-12 — Durasi Scene mengikuti Project

**Masalah:** Tombol **Buat konsep video** hanya mengirim `projectId`, tetapi schema endpoint Scene memberi default request 20 detik. Karena default tersebut selalu terisi sebelum project dibaca, prompt Scene memakai 20 detik walaupun durasi Project adalah 15 detik. Scene, Storyboard, dan fitted Audio kemudian menjadi 20 detik dan ditolak preflight Video yang memakai durasi Project 15 detik.

**Perbaikan:** Endpoint Scene kini menjadikan durasi tersimpan pada Project sebagai sumber utama. Fallback request hanya dipakai untuk kompatibilitas bila durasi Project invalid/tidak tersedia. Durasi efektif juga disimpan eksplisit sebagai `targetDuration` pada snapshot job agar dapat diaudit.

**Catatan data lama:** Perubahan mencegah generation berikutnya, tetapi tidak mengubah hasil Scene/Storyboard/Audio yang sudah dibuat. Chain lama yang berdurasi salah harus dibuat ulang dari Scene setelah perbaikan aktif.

## 2026-07-12 — Pemulihan panel approval Storyboard setelah reload

**Masalah:** Halaman Storyboard memulihkan gambar terbaru ketika dibuka ulang, tetapi tidak memulihkan ID job yang menghasilkan gambar tersebut. Karena `ReviewPanel` bergantung pada job ID, panel persetujuan menghilang setelah refresh dan Storyboard tidak dapat diaktifkan; akibatnya menu Audio tetap terkunci.

**Perbaikan:** `fetchLatestImage()` sekarang mengambil daftar job proyek setelah menemukan storyboard terbaru, mencocokkan `result_asset_id` dengan ID aset storyboard, lalu memulihkan `latestImageJobId`. Panel Review kini tetap tersedia setelah reload sehingga approval Storyboard dapat membuka tahap Audio.

**QA:** Ditambahkan regression test yang memastikan halaman memulihkan job berdasarkan aset dan tetap menghubungkannya ke `ReviewPanel`.

## 2026-07-12 — Sinkronisasi deterministik timeline Scene dan Storyboard

**Masalah:** Template Storyboard hanya meminta setiap shot memiliki waktu, tetapi tidak mewajibkan rentangnya sama dengan timeline Scene aktif. LLM dapat menghasilkan overlap seperti shot pertama `0-3s` dan shot kedua `2-8s`. Validator Video mendeteksinya dengan benar, tetapi masalah baru terlihat setelah Storyboard dan Audio disetujui.

**Perbaikan:** Route prompt Storyboard sekarang menyertakan snapshot timeline dari Scene aktif pada job. Runner menormalisasi setiap rentang `[SHOT SEQUENCE]` berdasarkan urutan timeline Scene sebelum menyimpan prompt. Jumlah shot yang berbeda ditolak lebih awal agar aset Storyboard yang tidak konsisten tidak dapat dibuat atau disetujui. Master prompt juga secara eksplisit melarang overlap, gap, perubahan durasi, dan perubahan jumlah shot.

**QA:** Regression test membuktikan output provider `0-3s, 2-8s, 8-12s, 12-15s` dinormalisasi menjadi `0-3s, 3-8s, 8-12s, 12-15s`, serta respons dengan jumlah shot berbeda ditolak.

### Koreksi deteksi rentang non-waktu

Detektor awal masih menganggap semua pola angka ber-hyphen sebagai waktu karena satuan waktunya opsional. Instruksi kamera seperti lensa `24-70mm` dapat terbaca sebagai shot kelima dan menyebabkan job gagal dengan pesan jumlah shot tidak sama. Parser Storyboard dan validator consistency sekarang hanya menerima rentang yang memiliki satuan waktu eksplisit (`s`, `sec`, `seconds`, atau `detik`); focal length dan aperture diabaikan. Regression test mencakup `24-70mm` dan `f/2.8-4` di dalam deskripsi shot.

## 2026-07-12 — Batas panjang prompt provider Video

**Masalah:** Prompt Video terbaru mencapai 7.658 karakter dan dikirim utuh ke Grok melalui Kie. Kontrak provider belum memiliki batas panjang prompt, sehingga request baru gagal di Kie dengan HTTP 500 `The text length cannot exceed the maximum limit` setelah upload reference dilakukan.

**Perbaikan:** Output LLM untuk prompt Video kini dinormalisasi dan dipadatkan sebelum disimpan dengan target maksimum aman 4.800 karakter. Pemadatan memangkas section paling panjang secara bertahap sambil mempertahankan seluruh heading wajib, sehingga planned lineage dan checksum tetap merepresentasikan prompt yang benar-benar akan dikirim. Event `prompt_compacted` mencatat panjang asli dan akhir. Adapter provider memiliki defense-in-depth yang menolak prompt kosong atau di atas kontrak 5.000 karakter sebelum request Kie.

**QA:** Regression test memastikan prompt panjang tetap memiliki seluruh section wajib setelah dipadatkan dan adapter menolak 5.001 karakter secara lokal. Seluruh test dan type-check dijalankan setelah perubahan.

## 2026-07-12 — Output MP4 Kie tanpa Content-Type

**Masalah:** Kie menyelesaikan generation dan mengembalikan URL MP4 dari `tempfile.aiquickdraw.com`, tetapi CDN tersebut tidak selalu mengirim header `Content-Type`. Runner sebelumnya mewajibkan header persis `video/mp4` sebelum membaca body, sehingga output valid ditolak dengan `Provider output content type is not video/mp4: missing`.

**Perbaikan:** Header `video/mp4` tetap diterima dan MIME eksplisit yang bertentangan tetap ditolak. Header kosong serta MIME generik `application/octet-stream`/`binary/octet-stream` kini boleh melewati pemeriksaan header, tetapi file wajib lolos verifikasi signature MP4 `ftyp` yang sudah ada sebelum mux atau penyimpanan. Header kosong dicatat sebagai event audit `provider_output_header_missing`. Batas 20 MB kini diperiksa ulang dari ukuran buffer aktual agar response tanpa `Content-Length` tidak dapat melewati storage boundary.

**QA:** Regression wiring memastikan fallback hanya berlaku untuk header kosong/generik, binary signature tetap diperiksa setelah download, dan ukuran buffer aktual dibatasi.

## 2026-07-12 — Pilihan resolusi Grok Imagine Video

**Fitur:** Pengaturan Video kini menyediakan pilihan `480p` dan `720p`. Default tetap `720p` untuk kompatibilitas project lama. UI menampilkan tarif 1,6 kredit/detik untuk 480p dan 3 kredit/detik untuk 720p beserta estimasi kredit berdasarkan durasi aktif.

**Contract:** Resolusi dipropagasikan melalui preflight, immutable generation context, prompt context, submit payload, planned lineage, runner, payload Kie, dan metadata aset. Capability provider membatasi nilai pada 480p/720p; input lain gagal sebelum provider dipanggil. Preflight mengembalikan resolusi yang diminta serta estimasi kredit.

**QA:** Test memastikan payload Kie menerima resolusi pilihan, request lama default ke 720p, nilai tidak dikenal ditolak, context menyimpan resolusi, dan kontrol UI menampilkan kedua tarif.

## 2026-07-12 — Foto upload sebagai identity aktif

**Fitur:** `/character`, `/product`, dan `/environment` kini menawarkan dua jalur. Pengguna dapat memilih foto upload yang sesuai dan menekan **Gunakan foto ini** untuk auto-approve tanpa generation, atau tetap membuat prompt/gambar AI yang wajib melalui review manual.

**Security dan workflow:** Endpoint aktivasi memverifikasi asset ID dan project ownership, MIME gambar, serta kecocokan role `actor → character`, `product → product`, dan `place → environment`. Aset diberi metadata `approvalSource: user_upload`, diaktifkan melalui workflow yang sama, dan perubahan sumber tetap menginvalidasi approval downstream. Selection variation diselaraskan ke foto aktif.

**Context:** Identity upload tidak berpura-pura memiliki source prompt AI. Video generation context mengizinkan prompt kosong hanya ketika metadata membuktikan `user_upload`, lalu memakai deskripsi metadata/filename sebagai konteks aman. Aset AI tetap wajib memiliki source prompt dan approval manual.

## 2026-07-13 — Video prompt aman untuk audio script-only

**Masalah:** Tahap Audio yang aktif dapat masih berupa prompt naskah sehingga `audio.fitted` dan `audio.source` bernilai `null`. Penyusun prompt Video mengakses kedua ID secara langsung dan menyebabkan error `Cannot read properties of null (reading 'id')` sebelum job prompt dibuat.

**Perbaikan:** Formatter context dan pengumpul lineage kini memperlakukan fitted/source audio sebagai referensi opsional. ID hanya disertakan ketika asetnya tersedia, sedangkan prompt naskah aktif tetap dicatat sebagai input lineage.

**QA:** Regression test memastikan context audio script-only dapat diformat dan menghasilkan lineage tanpa ID audio kosong.

## 2026-07-13 — Integritas aspect ratio Storyboard dan Video

**Masalah:** Brief, immutable video context, dan payload Kie project Azalea sudah meminta vertikal `9:16`, tetapi generation Storyboard selalu mengirim `aspect_ratio: auto`. Storyboard provider menjadi `1024×768` (4:3), lalu Grok image-to-video mengikuti kanvas referensi tersebut dan menghasilkan MP4 `640×480`. Validasi output lama hanya memeriksa container, MIME, ukuran file, dan ekstensi sehingga mismatch diterima sebagai `needs_review`.

**Perbaikan:** Aspect ratio target kini menjadi bagian wajib job Storyboard, diturunkan dari platform project di UI, dan diteruskan eksplisit ke adapter gambar Kie. Runner membaca dimensi binary Storyboard sebelum menyimpannya dan menolak hasil yang berbeda dari target. Video preflight membaca file Storyboard aktif dan memblokir reference lama yang tidak sesuai. Setelah provider Video selesai, runner membaca dimensi coded MP4 dan menolak output dengan aspect ratio berbeda sebelum asset atau status review dibuat. Metadata asset menyimpan dimensi aktual dan flag verifikasi.

**Where:** `server/utils/media-dimensions.ts`, `server/utils/kie.ts`, `server/routes/api/generate/image.ts`, `server/utils/runner.ts`, `server/utils/video-preflight.ts`, `app/pages/storyboard.vue`, `app/pages/video.vue`.

**QA:** Seluruh 111 unit/regression test lulus, termasuk reproduksi dimensi bermasalah `1024×768` dan `640×480`; `npm.cmd run typecheck` lulus. Project lama dengan Storyboard landscape sekarang gagal tertutup di preflight dan harus membuat ulang Storyboard sesuai target sebelum membayar generation Video baru.

## 2026-07-13 — Subtitle deterministik dan aman untuk teks panjang

**Masalah:** Publish Pack memang dapat membakar subtitle dengan FFmpeg, tetapi setiap baris diberi durasi tetap tiga detik tanpa mempertimbangkan panjang teks, kecepatan baca, durasi video, overlap, atau safe area. Prompt Video juga masih dapat meminta provider menggambar teks, sehingga ejaan dan stabilitas teks panjang tidak dapat dijamin.

**Perbaikan:** Subtitle sekarang memakai kontrak cue bertimestamp (`id`, `startMs`, `endMs`, `text`) dengan segmentasi kalimat maksimal dua baris, 36 karakter per baris, target tujuh kata per cue, durasi 1–4 detik, dan batas baca 17 karakter/detik. Nama produk berformat title case dijaga agar tidak terpisah pada pergantian baris. Cue divalidasi fail-closed terhadap overlap, waktu di luar video, teks kosong, overflow, dan kecepatan baca sebelum Publish Pack atau render dijalankan. Timing otomatis diberi provenance jujur `estimated_project_duration`; perubahan operator menjadi `user_edited`, sedangkan `audio_aligned` disediakan hanya untuk sumber alignment nyata di masa depan.

**Render dan artifact:** Burn-in memakai ASS dengan resolusi, font, outline, latar, dan margin safe area sesuai preset. CTA dipindahkan ke area atas agar tidak bertabrakan dengan subtitle bawah. Setiap paket mengekspor `.ass`, `.srt`, `.vtt`, cue JSON, caption, metadata kampanye, manifest, MP4 render, dan cover. Metadata MP4 mencatat jumlah cue, sumber timing, serta status burn-in. Konfigurasi lama berbasis satu baris per cue dimigrasikan secara lazy dengan label timing perkiraan; tidak diklaim selaras audio.

**UI dan provider:** Halaman Publish menyediakan penyusunan cue otomatis, editor waktu mulai/selesai, split, merge, hapus/tambah cue, indikator karakter/detik, sumber timing, serta preview subtitle di safe area. Prompt Scene, Storyboard, dan Video kini melarang provider menggambar subtitle, CTA, harga, disclaimer, atau teks presisi dan meminta ruang bersih untuk overlay post-processing.

**Where:** `server/utils/subtitle-cues.ts`, `server/utils/publish-renderer.ts`, `server/routes/api/subtitles/prepare.post.ts`, `server/routes/api/publish-packs.ts`, `server/utils/runner.ts`, `app/pages/publish.vue`, `prompts/video-prompt.md`, `prompts/storyboard-prompt.md`, `prompts/scene-generator.md`.

**QA:** Seluruh 120 unit/regression test dan Nuxt type-check lulus. Render FFmpeg aktual menggunakan libass berhasil menghasilkan MP4 vertikal dengan subtitle dua baris yang terbaca pada frame QA. Browser in-app tidak tersedia pada sesi ini, sehingga QA visual dilakukan terhadap frame hasil render aktual, bukan simulasi DOM.

## 2026-07-13 — Recovery manual output Video Azalea

**Masalah:** Output provider untuk job Video Azalea selesai sebagai MP4 portrait `400×736`, tetapi validator lama menolaknya karena deviasi aspect ratio sekitar 3,38% sedikit melampaui toleransi 3%. Akibatnya output yang valid tidak muncul pada halaman Video walaupun task provider telah selesai.

**Recovery:** MP4 dari provider diverifikasi melalui signature container, full decode, dimensi, durasi, ukuran, dan SHA-256, lalu disimpan sebagai asset video `c25f98a9-6b19-4733-a64b-b269251a32c7`. Job `5352fb21-a1ef-4eeb-bfd4-c65df0107b08` dan generation run `39178da2-889a-4963-84d4-769900b2b37b` dikembalikan ke `needs_review`, dihubungkan ke asset tersebut, dan lineage checksum dilengkapi. Event `manual_provider_output_recovered` mencatat provenance recovery tanpa menyimpan signed URL lengkap.

**QA:** File tersimpan berukuran 4.706.479 byte dengan signature `ftyp`, dimensi metadata `400×736`, dan SHA-256 `1199de7c2f6515d9fe2854c654055c1d030f7eaaba277241871383f69b4bf650`. Asset, job, generation run, checksum lineage, dan event recovery diverifikasi langsung dari database persisten.

**Catatan runtime:** Karena `sql.js` memuat database ke memori saat server mulai, reload browser tidak cukup setelah recovery database dilakukan dari luar proses. Dev server harus direstart agar state disk terbaru dimuat. Setelah restart, endpoint asset dan job mengembalikan asset recovery serta status `needs_review` dengan benar.

## 2026-07-13 — Scene edit refresh and Grok opening frame

- `/scene`: hasil PATCH sekarang langsung menggantikan record scene lokal dengan response authoritative dari server. Konsep, dialog, penutup, dan catatan produksi pada kartu `REKOMENDASI AKTIF` berubah segera setelah Simpan tanpa bergantung pada refetch GET.
- `/video`: Grok Imagine sekarang memakai `grok-imagine/text-to-video`. Character, product, environment, dan storyboard approved tetap masuk ke immutable prompt context, tetapi storyboard sheet tidak lagi dikirim sebagai image-to-video frame sehingga tidak muncul sebagai tampilan pembuka hasil video.
- Seedance 2 tetap memakai ordered multi-reference image workflow.
- Regression coverage: `tests/scene-edit-refresh.test.ts` dan kebijakan `prompt_only` pada `tests/video-references.test.ts`.

### Follow-up: editor Alur video

- Teks seperti detail shot “siku dan lutut” berasal dari `timeline[].action`, bukan dari konsep atau dialog. Modal `/scene` sekarang menampilkan seluruh bagian Alur video agar waktu dan aksi dapat diedit, ditambah, atau dihapus.
- PATCH timeline sekarang memakai schema terstruktur dan sanitasi server-side sebelum disimpan; kartu `REKOMENDASI AKTIF` langsung memakai timeline hasil response server.

### Follow-up: invalidasi Prompt teknis video

- Perubahan pada scene aktif sekarang menginvalidasi approval Storyboard, Audio, Video, dan Publish beserta selection video, sehingga output downstream lama tidak dianggap masih cocok.
- `/video` tidak lagi menampilkan fallback prompt teknis lama saat tidak ada prompt video aktif. Fallback terbaru hanya digunakan secara eksplisit sesaat setelah job prompt baru selesai agar submit video tetap memakai prompt dari run tersebut.
- Prompt video aktif yang approval-nya lebih lama daripada `updated_at` scene juga dianggap stale. Pemeriksaan ini menutup data lama yang scene-nya sudah diedit sebelum invalidasi otomatis ditambahkan.

### Follow-up: loading tombol naskah Audio

- Tombol `Buat Naskah Suara` sekarang langsung disabled setelah diklik dan menampilkan `Membuat naskah Audio...` selama job masih queued/running.
- State loading baru dilepas setelah callback job `completed` selesai mengambil hasil terbaru atau saat job/request gagal. Guard di awal handler juga mencegah double-submit.
## 2026-07-14 — Grok memakai reference image-to-video

- Kebijakan `/video` untuk Grok diubah dari `prompt_only` menjadi `ordered_multi_reference` seperti jalur Seedance.
- Karena capability Grok hanya mendukung satu image reference, resolver memilih storyboard aktif dan menormalisasi model provider menjadi `grok-imagine/image-to-video`.
- Character, product, environment, dan storyboard tetap lengkap di immutable prompt context; hanya storyboard yang diunggah ke provider. Seedance tetap mengirim maksimal empat reference berurutan.
- Preview reference dan regression test diperbarui agar menunjukkan bahan yang benar-benar dikirim.
## 2026-07-14 — Upload actor gagal tanpa respons

- Memperbaiki jalur kegagalan upload di `/projects/:id` yang sebelumnya dapat tampil sebagai `[POST] /api/assets/upload: <no response> Failed to fetch`.
- UI kini menolak format yang tidak didukung dan file di atas 20 MB sebelum request, memastikan project tersedia, menampilkan pesan koneksi yang dapat ditindaklanjuti, serta selalu menghentikan timer progress ketika request gagal.
- Endpoint upload kini memvalidasi `multipart/form-data` dan `Content-Length`, serta memetakan kegagalan parser multipart menjadi respons HTTP 400 yang jelas.
- Upload PNG actor aktual diverifikasi melalui endpoint aktif; regression test dan typecheck dijalankan setelah perubahan.
## 2026-07-14 — Video berhenti setelah prompt teknis

- Memperbaiki `/video` yang berhenti setelah job prompt sukses karena UI mengirim alias `grok-imagine/text-to-video`, sedangkan immutable context sudah menormalisasinya menjadi `grok-imagine/image-to-video` setelah storyboard dipilih sebagai reference.
- Route submit kini membandingkan model setelah normalisasi dan selalu menyimpan model immutable context ke payload job video, sehingga provider menerima kontrak yang sama dengan prompt.
- Error submit kini tetap terlihat meskipun `videoJobId` belum sempat dibuat.
- QA video terisolasi diperbarui ke kontrak aktual: satu storyboard Grok, audio provider, fitted audio `reference_only`, fixture PNG 9:16 yang dapat diverifikasi, dan submit eksplisit memakai alias text-to-video untuk membuktikan normalisasi menghasilkan job image-to-video.

## 2026-07-14 — Review prompt sebelum membuat Video

- Alur utama `/video` dipisahkan menjadi dua tahap eksplisit: **Siapkan Prompt** dan **Buat Video**.
- Job prompt tidak lagi otomatis memanggil endpoint submit video setelah selesai. Prompt hasil AI ditampilkan penuh pada panel review, lengkap dengan model, provider, dan ID record untuk audit.
- Tombol **Buat Video dengan Prompt Ini** tetap terkunci sampai prompt untuk scene, reference, audio, model, durasi, format, dan resolusi aktif selesai dibuat.
- Perubahan input atau pengaturan setelah prompt dibuat menandai prompt perlu diperbarui dan mengunci kembali submit, sehingga provider tidak menerima prompt dari konfigurasi lama.
- Konfirmasi override durasi/format dipindahkan ke tahap penyiapan prompt; kredit video baru dipakai setelah operator meninjau prompt dan menekan tombol tahap kedua.
- QA Playwright membuktikan endpoint submit tidak dipanggil otomatis, prompt tampil untuk ditinjau, dan satu klik tahap kedua mengirim tepat satu `promptRecordId` yang terlihat.

## 2026-07-14 — Draf publikasi otomatis dari LLM

- `/publish` sekarang otomatis meminta LLM menganalisis brief, objective, platform, format kreatif, audiens, tone, offer, USP, pain point, aturan klaim, CTA, destination, brand guideline, scene aktif, dan variasi terpilih.
- Hasil terstruktur mengisi caption dan hashtag, CTA, end card, preset platform, subtitle dari naskah/dialog yang disetujui, serta metadata kampanye. Semua field tetap berupa input biasa dan dapat diedit sebelum render.
- Draf LLM divalidasi melalui schema ketat, dibersihkan dari karakter kontrol, dan disimpan sebagai `prompt_records` dengan template `publish_draft_v1`, model/provider, serta fingerprint sumber. Analisis yang sama memakai cache agar halaman tidak membayar request LLM berulang.
- Tombol **Analisis Ulang dengan AI** meminta konfirmasi sebelum menimpa edit operator. Perubahan variasi tidak menimpa field secara diam-diam.
- Variasi A/B dipindahkan ke panel opsional yang tertutup secara default agar jalur utama fokus pada materi siap unggah.
- Prompt publikasi memiliki trust boundary dan melarang model mengarang harga, diskon, jaminan, sertifikasi, klaim medis, tautan, atau kemampuan produk.
- QA Playwright membuktikan enam area draf terisi otomatis, tetap editable, dan variasi A/B tidak menghalangi alur utama. Seluruh regression test, typecheck, dan parser JSON ketat mencakup flow ini.


## 2026-07-14 — Overlay CTA dan end card dibuat opt-in

**Masalah:** Render Publish Pack selalu membakar nilai CTA dan end card di bagian atas sepanjang video. Pada paket Azalea terbaru, ini menyebabkan teks “Temukan di TikTok Shop” dan “Lembap tanpa rasa lengket” terus tampil, meskipun kedua nilai tersebut seharusnya tetap dapat dipakai sebagai copy publikasi tanpa wajib menjadi overlay video.

**Perbaikan:** Menambahkan opsi `Tampilkan CTA dan end card di dalam video` pada halaman Publish dengan nilai awal nonaktif. Renderer sekarang hanya menggambar kedua callout jika `burnCallouts` diaktifkan secara eksplisit; preview mengikuti pilihan yang sama. CTA dan end card tetap disimpan dalam konfigurasi, manifest, dan artifact copy.

**Where:** `app/pages/publish.vue`, `server/routes/api/publish-packs.ts`, `server/utils/publish-renderer.ts`, `tests/subtitle-pipeline.test.ts`.

**QA:** Seluruh 144 test dan Nuxt type-check lulus.
