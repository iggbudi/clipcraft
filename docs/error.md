---
type: reference
title: "ClipCraft — Error Log & Solutions"
created: 2026-07-06
updated: 2026-07-06
tags:
  - reference
  - error
  - debugging
  - termux
---

# ClipCraft — Error Log & Solutions

> Dokumen ini mencatat semua error yang ditemui selama development ClipCraft beserta solusinya.

---

## Error #1: npm install — EALLOWSCRIPTS

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 0 (Setup)  
**Severity**: Medium  
**Environment**: Termux (Android ARM64)

### Error Message
```
npm error code EALLOWSCRIPTS
npm error --allow-scripts is not allowed in project-scoped installs. Add the entries to the "allowScripts" field in package.json, or to .npmrc, instead.
```

### Penyebab
npm tidak mengizinkan script execution dalam project-scoped install karena security policy.

### Solusi
Tambahkan konfigurasi `allowScripts` di `.npmrc`:

```bash
echo 'allowScripts=true' >> .npmrc
```

Atau tambahkan di `package.json`:
```json
{
  "scripts": {
    "allowScripts": true
  }
}
```

### Catatan
- Warning `allowScripts` muncul tapi tidak blocking
- Bisa juga gunakan `npm install --legacy-peerdeps` jika ada dependency conflict

---

## Error #2: @libsql/client — Unsupported Platform

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 0 (Setup)  
**Severity**: Critical  
**Environment**: Termux (Android ARM64)

### Error Message
```
npm error code EBADPLATFORM
npm error notsup Unsupported platform for libsql@0.5.29: wanted {"os":"darwin,linux,win32","cpu":"x64,arm64,wasm32,arm"} (current: {"os":"android","cpu":"arm64"})
```

### Penyebab
`@libsql/client` memiliki native module (`libsql`) yang tidak mendukung platform Android.

### Solusi Awal
Gunakan `--force` untuk bypass platform check:
```bash
npm install @libsql/client --force
```

### Solusi Akhir
Ganti dengan `sql.js` (pure JavaScript SQLite):
```bash
npm uninstall @libsql/client
npm install sql.js
```

### Catatan
- `--force` berhasil install tapi runtime error saat inisialisasi database
- `sql.js` pure JavaScript, tidak butuh native compilation
- Trade-off: `sql.js` sedikit lebih lambat dari native SQLite

---

## Error #3: @libsql/client — Cannot find module '@libsql/android-arm64'

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: Critical  
**Environment**: Termux (Android ARM64)

### Error Message
```
Cannot find module '@libsql/android-arm64'
Require stack:
- /data/data/com.termux/files/home/downloads/blueprint/clipcraft/node_modules/libsql/index.js
```

### Penyebab
Native module `@libsql/android-arm64` tidak tersedia karena platform Android tidak didukung.

### Solusi
Ganti `@libsql/client` dengan `sql.js`:

1. Uninstall `@libsql/client`:
```bash
npm uninstall @libsql/client
```

2. Install `sql.js`:
```bash
npm install sql.js
```

3. Rewrite `server/utils/db.ts` untuk gunakan `sql.js`:
```typescript
import initSqlJs, { Database } from 'sql.js'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'

let _db: Database | null = null
let _dbPath: string = ''

export async function getDb(): Promise<Database> {
  if (_db) return _db

  // Load WASM binary
  const wasmPath = join(process.cwd(), 'public', 'sql-wasm.wasm')
  const wasmBuffer = existsSync(wasmPath) ? readFileSync(wasmPath) : undefined

  const SQL = await initSqlJs({
    ...(wasmBuffer ? { wasmBinary: wasmBuffer } : {}),
  })

  _dbPath = join(process.cwd(), 'data', 'clipcraft.db')
  const dataDir = dirname(_dbPath)
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true })
  }

  if (existsSync(_dbPath)) {
    const buffer = readFileSync(_dbPath)
    _db = new SQL.Database(buffer)
  } else {
    _db = new SQL.Database()
  }

  return _db
}
```

4. Copy WASM file ke public directory:
```bash
cp node_modules/sql.js/dist/sql-wasm.wasm public/
```

---

## Error #4: sql.js — ENOENT sql-wasm.wasm

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: Critical  
**Environment**: Termux (Android ARM64)

### Error Message
```
failed to asynchronously prepare wasm: Error: ENOENT: no such file or directory, open '/data/data/com.termux/files/home/downloads/blueprint/clipcraft/.output/server/node_modules/sql.js/dist/sql-wasm.wasm'
Aborted(Error: ENOENT: no such file or directory, open '...')
```

### Penyebab
File `sql-wasm.wasm` tidak ditemukan di output directory karena Nuxt build tidak otomatis menyalin file WASM.

### Solusi
1. Copy WASM file secara manual atau buat plugin untuk copy otomatis:

```typescript
// server/plugins/init.ts
import { copyFileSync, existsSync } from 'fs'
import { join } from 'path'

export default defineNitroPlugin(() => {
  const publicDir = join(process.cwd(), 'public')
  const wasmSource = join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
  const wasmDest = join(publicDir, 'sql-wasm.wasm')

  if (existsSync(wasmSource) && !existsSync(wasmDest)) {
    copyFileSync(wasmSource, wasmDest)
  }
})
```

2. Setelah build, copy ke output:
```bash
cp node_modules/sql.js/dist/sql-wasm.wasm .output/public/
```

3. Update `server/utils/db.ts` untuk cek multiple paths:
```typescript
const wasmPaths = [
  join(process.cwd(), 'public', 'sql-wasm.wasm'),
  join(process.cwd(), '.output', 'public', 'sql-wasm.wasm'),
  join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
]

let wasmBuffer: Buffer | undefined
for (const wasmPath of wasmPaths) {
  if (existsSync(wasmPath)) {
    wasmBuffer = readFileSync(wasmPath)
    break
  }
}
```

---

## Error #5: Migration — no such table

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: High  
**Environment**: Termux (Android ARM64)

### Error Message
```
[migrate] Statement failed: CREATE INDEX IF NOT EXISTS idx_assets_type ON assets(type) no such table: main.assets
```

### Penyebab
SQL migration di-split by semicolons (`;`), tapi CREATE TABLE statements memiliki multiple lines dan comments yang menyebabkan parsing gagal.

### Solusi
Update migration plugin untuk handle SQL dengan benar:

```typescript
// server/plugins/migrate.ts
import { readFileSync } from 'fs'
import { join } from 'path'
import { getDb, saveDb } from '../utils/db'

export default defineNitroPlugin(async () => {
  try {
    const migrationPath = join(process.cwd(), 'server/db/migrations/001_initial.sql')
    const migrationSQL = readFileSync(migrationPath, 'utf-8')

    const db = await getDb()
    
    // Remove comments and split by semicolons
    const statements = migrationSQL
      .replace(/--.*$/gm, '') // Remove comments
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && s.toUpperCase().startsWith('CREATE'))

    for (const statement of statements) {
      try {
        db.run(statement)
      } catch (e: any) {
        if (!e.message?.includes('already exists')) {
          console.error('[migrate] Statement failed:', e.message)
        }
      }
    }

    await saveDb()
    console.log('[migrate] Database migrations completed successfully')
  } catch (error) {
    console.error('[migrate] Migration failed:', error)
  }
})
```

### Catatan
- Filter `s.toUpperCase().startsWith('CREATE')` memastikan hanya CREATE statements yang dieksekusi
- Error "already exists" di-ignore karena idempotent

---

## Error #6: db.execute is not a function

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: Medium  
**Environment**: Termux (Android ARM64)

### Error Message
```json
{"database":{"ok":false,"reason":"db.execute is not a function"}}
```

### Penyebab
Health check endpoint menggunakan `db.execute()` yang tidak ada di `sql.js`. API `sql.js` berbeda dari `@libsql/client`.

### Solusi
Update health check untuk gunakan API yang benar:

```typescript
// server/routes/api/health.ts
export default defineEventHandler(async () => {
  // ...
  
  // Check database
  try {
    const db = await getDb()
    db.run('SELECT 1') // Bukan db.execute()
    result.database = { ok: true }
  } catch (e: any) {
    result.database = { ok: false, reason: e.message }
  }
  
  // ...
})
```

### Catatan
- `sql.js` menggunakan `db.run()` untuk execute SQL
- `db.exec()` untuk query yang return results
- `db.prepare()` untuk prepared statements

---

## Error #7: better-sqlite3 — gyp ERR!

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 0 (Setup)  
**Severity**: Critical  
**Environment**: Termux (Android ARM64)

### Error Message
```
gyp ERR! build error
gyp ERR! stack Error: `gyp` failed with exit code: 1
gyp: Undefined variable android_ndk_path in binding.gyp
```

### Penyebab
`better-sqlite3` membutuhkan native compilation dengan Android NDK yang tidak tersedia di Termux.

### Solusi
Gunakan `sql.js` sebagai alternatif pure JavaScript:

```bash
npm uninstall better-sqlite3 @types/better-sqlite3
npm install sql.js
```

### Catatan
- `better-sqlite3` membutuhkan `node-gyp` dan Android NDK
- `sql.js` pure JavaScript, tidak butuh compilation
- Performance `sql.js` cukup baik untuk MVP

---

## Error #8: Nuxt Typecheck — Module not found

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 0 (Setup)  
**Severity**: Low  
**Environment**: All

### Error Message
```
server/routes/api/health.ts(3,27): error TS2307: Cannot find module '../../utils/config' or its corresponding type declarations.
```

### Penyebab
Nuxt auto-imports tidak bekerja untuk explicit imports di server routes.

### Solusi
Hapus explicit imports dan gunakan auto-imports:

```typescript
// Sebelum (error)
import { getConfig } from '../../utils/config'
import { getDb } from '../../utils/db'

export default defineEventHandler(async () => {
  const config = getConfig()
  // ...
})

// Sesudah (berhasil)
export default defineEventHandler(async () => {
  const config = getConfig() // Auto-imported
  // ...
})
```

### Catatan
- Nuxt auto-imports dari `server/utils/` secara otomatis
- Tidak perlu explicit imports untuk utils yang ada di server/utils/
- Hapus semua `import { ... } from '../../utils/...'` di server routes

---

## Error #9: Nuxt Build — Could not resolve module

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 2 (Asset Upload)  
**Severity**: Medium  
**Environment**: All

### Error Message
```
RollupError: Could not resolve "../../utils/media-store" from "server/routes/api/assets/upload.ts"
```

### Penyebab
Explicit imports di server routes tidak bisa di-resolve saat build karena Nuxt auto-imports.

### Solusi
Gunakan auto-imports:

```typescript
// Sebelum
import { saveFile, validateFile } from '../../utils/media-store'
import { query } from '../../utils/db'

// Sesudah
// Hapus semua imports, langsung gunakan fungsi
export default defineEventHandler(async (event) => {
  const result = await saveFile(...) // Auto-imported
  const data = await query(...) // Auto-imported
})
```

---

## Error #10: Nuxt Typecheck — Strict Type Issues

**Tanggal**: 2026-07-06  
**Sprint**: Sprint 1 (Prompt Engine)  
**Severity**: Low  
**Environment**: All

### Error Message
```
server/utils/runner.ts(23,40): error TS2538: Type 'ArrayBuffer' cannot be used as an index type.
server/utils/runner.ts(44,32): error TS2345: Argument of type 'string | number | bigint | ArrayBuffer' is not assignable to parameter of type 'string'.
```

### Penyebab
TypeScript strict mode tidak bisa infer type dari database query results.

### Solusi
Gunakan type assertions:

```typescript
// Sebelum
const job = await getJob(jobId)
const kind = job.kind // Error: might be undefined

// Sesudah
const job = await getJob(jobId)
const kind = String(job.kind || '') // Type assertion
```

### Catatan
- Typecheck punya strict issues tapi build tetap pass
- Bisa diabaikan untuk MVP, fix nanti
- Atau disable strict mode di tsconfig.json

---

## Error #11: ffmpeg not found

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: Medium  
**Environment**: Termux

### Error Message
```json
{"ffmpeg":{"ok":false,"reason":"ffmpeg not found or not executable"}}
```

### Penyebab
`ffmpeg` belum diinstall di Termux.

### Solusi
Install ffmpeg di Termux:

```bash
pkg install ffmpeg
```

### Catatan
- ffmpeg dibutuhkan untuk audio speed fitting
- Jika tidak diinstall, fitur audio fitting tidak bisa digunakan
- Health check akan menunjukkan status ffmpeg

---

## Error #12: Port already in use

**Tanggal**: 2026-07-06  
**Sprint**: Runtime  
**Severity**: Low  
**Environment**: All

### Error Message
```
Error: listen EADDRINUSE: address already in use :::3000
```

### Penyebab
Port 3000 sudah digunakan oleh proses lain.

### Solusi
Gunakan port berbeda:

```bash
PORT=3001 node .output/server/index.mjs
```

Atau kill proses yang menggunakan port:

```bash
lsof -i :3000
kill -9 <PID>
```

---

## Best Practices

### 1. Selalu Cek Kompatibilitas Native Modules
Sebelum install package dengan native bindings (better-sqlite3, @libsql/client), cek apakah support platform target.

### 2. Gunakan Pure JavaScript Alternatives
Di environment seperti Termux, prioritaskan pure JavaScript packages:
- `sql.js` daripada `better-sqlite3` atau `@libsql/client`
- `wa-sqlite` sebagai alternatif lain

### 3. Handle WASM Files dengan Benar
- Copy WASM file ke public directory
- Cek multiple paths saat loading
- Buat plugin untuk copy otomatis

### 4. Nuxt Auto-Imports
- Jangan gunakan explicit imports untuk server utils
- Nuxt auto-imports dari `server/utils/` secara otomatis
- Hapus semua `import { ... } from '../../utils/...'`

### 5. SQL Migration
- Remove comments sebelum split
- Filter hanya CREATE statements
- Handle "already exists" errors gracefully

### 6. Konfigurasi via UI
- Untuk setting yang sering berubah, sediakan toggle di UI
- Simpan di database (operator_settings) agar persist
- Prioritas: database > env variable
- Contoh: dry run mode bisa di-toggle dari Settings page

---

## Error #13: Naskah audio gagal setelah durasi proyek diedit

**Tanggal**: 2026-07-12
**Severity**: Medium
**Gejala**: Tombol pembuatan naskah audio menampilkan error setelah proyek diubah menjadi 10 detik.

### Penyebab

Durasi 10 detik valid. Pada kasus proyek "Iklan Launching Aplikasi AI Video Generator", job storyboard sudah selesai dibuat tetapi hasil storyboard belum disetujui. Karena tahap `storyboard` belum aktif, API audio menolak request sebelum membuat job. UI sebelumnya hanya menampilkan pesan error umum dan status gate dapat belum terbarui.

### Solusi

- Studio Suara menampilkan alasan tahap audio masih terkunci.
- Gate pipeline diperbarui kembali tepat sebelum request naskah dikirim.
- Error API `MISSING_DEPENDENCIES` diterjemahkan menjadi instruksi untuk menyetujui tahap yang belum selesai.
- Target durasi tetap diambil dari nilai proyek; durasi 10 detik menghasilkan batas maksimal 22 kata.

---

## Error #14: Preflight video menemukan konflik storyboard dengan approved sheets

**Tanggal**: 2026-07-12
**Severity**: High

### Penyebab

Generator prompt storyboard hanya menerima konsep dan timeline scene. Walaupun character, product, dan environment diwajibkan sudah approved, deskripsi ketiga sheet tidak dimasukkan ke request LLM. Model kemudian mengarang home office, wardrobe kasual, dan UI dark mode yang bertentangan dengan bedroom, blazer taupe-beige, serta dashboard web terang yang approved.

### Solusi

Route storyboard sekarang mengambil deskripsi dari prompt record setiap asset aktif dan menyuntikkannya sebagai `APPROVED_CHARACTER_SHEET`, `APPROVED_PRODUCT_SHEET`, dan `APPROVED_ENVIRONMENT_SHEET`. Ketiganya menjadi constraint otoritatif. Storyboard lama yang sudah konflik tetap perlu dibuat ulang dan disetujui kembali.

Perbaikan lanjutan: sesudah prompt baru selesai, UI sebelumnya kembali memilih prompt milik storyboard aktif lama sebelum membuat gambar. Kini UI memakai `promptRecordId` dari metadata job yang baru selesai sehingga gambar versi baru pasti berasal dari prompt baru yang konsisten.

Validator produk juga diperbaiki agar mengenali istilah `web dashboard`/`dashboard web` sebagai interface website dan mengabaikan bentuk produk yang hanya disebut dalam kalimat negatif seperti “no physical packaging”.

Restore halaman Storyboard kini memilih kandidat dari job storyboard paling baru bila statusnya `needs_review`. Versi approved lama hanya menjadi fallback. Prompt preview diambil dari metadata asset yang sedang ditampilkan agar gambar, checklist, dan prompt selalu menunjuk versi yang sama.

## Fitur: Edit naskah suara hasil AI

Studio Suara menyediakan textarea untuk mengedit output AI. Penyimpanan membuat prompt record baru yang tetap terhubung ke project dan sumber awal, membersihkan tag yang tidak didukung Turbo TTS, serta membatasi jumlah kata berdasarkan durasi project. Pembuatan audio diblokir bila perubahan belum disimpan agar TTS selalu menggunakan versi yang terlihat oleh user.

## Perubahan strategi audio video

Audio bawaan hasil generation Grok dan Seedance sekarang dipertahankan sebagai audio final agar sinkron dengan visual. Runner tidak lagi membuang audio provider atau menggantinya melalui mux audio fitted. Asset audio dari `/audio` tetap dipakai sebagai konteks naskah dan pacing pada prompt.

Halaman `/audio` kemudian disederhanakan menjadi pembuatan dan penyuntingan naskah saja. Naskah yang dibuat atau disimpan otomatis menjadi versi aktif tahap audio. Video menerima naskah tersebut sebagai konteks dialog tanpa mewajibkan pembuatan audio mentah, pemilihan voice, fitting durasi, atau review asset audio.

## Error: pilihan Proyek Aktif tidak memperbarui halaman

Sidebar sebelumnya hanya menyimpan ID project ke `localStorage`, sedangkan halaman membacanya sekali saat mount. Pemilih project kini memperbarui state global `active-project-id`; key `NuxtPage` menggabungkan route dan project aktif sehingga halaman yang sedang dibuka otomatis diremount dan mengambil seluruh data milik project baru.

---

## Error #15: Pembuatan prompt Product berjalan tanpa batas

**Tanggal**: 2026-07-14
**Severity**: High

### Penyebab

Request prompt ke provider tidak memiliki timeout. Job sudah berubah menjadi `running` sebelum request dilakukan, tetapi poller hanya memulihkan job gambar. Jika koneksi provider macet atau server restart, job prompt tertinggal dalam status `running` dan browser terus memantaunya tanpa batas.

### Solusi

- Request Prompt LLM dibatalkan setelah `PROMPT_LLM_TIMEOUT_SECONDS` (default 120 detik).
- Job `prompt_*` yang terputus ditandai `failed` setelah timeout ditambah grace period 30 detik.
- Pemantauan browser memiliki deadline; alur prompt di Reference Studio berhenti setelah tiga menit dan mengarahkan operator memeriksa Queue.
- Timeout membersihkan state tombol agar prompt dapat dicoba ulang tanpa reload halaman.

## Error #16: Model OpenAI reasoning menolak temperature 0.4

**Tanggal**: 2026-07-14
**Severity**: High

### Penyebab

Adapter hanya menghapus `temperature` ketika `PROMPT_LLM_REASONING_EFFORT=high`. Model keluarga GPT-5 dan o-series tetap hanya menerima temperature default meskipun konfigurasi reasoning menggunakan `medium`, sehingga request prompt gagal dengan HTTP 400 `unsupported_value`.

### Solusi

Adapter sekarang mengenali model OpenAI keluarga `gpt-5*`, `o1*`, `o3*`, dan `o4*` serta tidak mengirim parameter `temperature`. Model OpenAI non-reasoning dan provider OpenAI-compatible lain tetap menerima temperature yang dikonfigurasi.

---

## Error #17: Halaman kosong saat aplikasi pertama dibuka

**Tanggal**: 2026-07-14
**Severity**: High

### Penyebab

Project aktif baru dipulihkan dari `localStorage` setelah layout selesai mount dan request daftar project selesai. Perubahan state tersebut mengganti `key` komponen `NuxtPage` ketika navigasi awal masih berjalan, sehingga router view dapat dibongkar dan dibuat ulang pada fase bootstrap dan meninggalkan layar kosong sampai hard refresh.

### Solusi

- Project aktif dipulihkan secara sinkron saat state aplikasi pertama dibuat sehingga page key stabil sejak render pertama.
- `NuxtPage` memakai prop resmi `page-key`, bukan mengganti key wrapper router view.
- Sidebar langsung mengambil nilai dari state global dan membersihkan ID project tersimpan yang sudah tidak valid.
- Saat operator mengganti project, state global diperbarui sebelum request pipeline agar halaman tidak menunggu request jaringan untuk diremount.
- Ditambahkan regression test untuk kontrak initial render dan urutan perubahan project.

---

## Error #18: Pilihan sidebar tidak mengikuti project dari daftar

**Tanggal**: 2026-07-14
**Severity**: Medium

### Penyebab

Kartu pada halaman Daftar Proyek hanya melakukan navigasi ke `/projects/:id`. Navigasi tersebut tidak memperbarui state global `active-project-id`, sementara select pada sidebar menyimpan salinan nilainya sendiri dan hanya berubah melalui event select.

### Solusi

- Klik kartu project sekarang menetapkan project tersebut sebagai project aktif sebelum navigasi.
- Layout mengamati perubahan `active-project-id` dari halaman lain, menyinkronkan select sidebar, penyimpanan lokal, dan pipeline navigasi.
- Menghapus project yang sedang aktif juga mengosongkan pilihan sidebar.
- Ditambahkan regression test untuk sinkronisasi kartu project dan sidebar.

---

## Error #19: Pustaka meminta berkas media yang sudah hilang

**Tanggal**: 2026-07-14
**Severity**: Medium

### Penyebab

Database masih dapat memiliki catatan asset untuk kebutuhan histori/audit walaupun berkas fisiknya sudah tidak ada di `storage/media`. Endpoint asset sebelumnya selalu membentuk URL media tanpa memberi tahu UI apakah berkas tersedia. Akibatnya kartu Pustaka langsung meminta URL tersebut dan menghasilkan HTTP 404 di browser.

### Solusi

- Endpoint daftar, detail, dan pembaruan asset sekarang menyertakan flag `available` berdasarkan keberadaan berkas aktual.
- `MediaCard` menampilkan status **Berkas tidak tersedia** tanpa mengirim request media yang pasti gagal.
- Pemilih Pustaka mengecualikan asset yang tidak dapat disalin karena berkasnya hilang.
- Pratinjau hasil di Antrean memberikan pesan audit yang jelas jika record job masih ada tetapi berkas hasil sudah hilang.
- Ditambahkan regression test untuk kontrak asset unavailable dan fallback UI.

---

## Error #20: Render paket 9:16 gagal pada filter teks FFmpeg Windows

**Tanggal**: 2026-07-14
**Severity**: High

### Penyebab

Render pack `c7c07b73` gagal saat FFmpeg Windows menjalankan filter `subtitles`/`drawtext`. Path drive-letter pada filter tidak ter-escape dengan benar, lalu build FFmpeg 8.1.1 yang aktif mengalami crash saat inisialisasi fontconfig/libass. Source MP4 juga memiliki stream cover `attached_pic`, sehingga pemilihan stream implisit tidak cukup aman.

### Solusi

- Render teks memakai `drawtext` bertiming per cue dengan file font TTF/OTF eksplisit, bukan bergantung pada fontconfig/libass saat compositing video.
- Font dicari dari `FFMPEG_FONT_PATH` lalu fallback ke Segoe UI/Arial, DejaVu Sans, Liberation Sans, atau Arial macOS.
- Path filter Windows di-escape sesuai parser FFmpeg dan stream utama dipilih eksplisit dengan `0:v:0` serta `0:a?`.
- File ASS/SRT/VTT tetap dibuat sebagai artifact subtitle yang dapat diunduh.
- Job gagal `b2941423` dipulihkan dan berhasil menghasilkan MP4 `1080×1920`, durasi 10,04 detik, ukuran 6.054.196 byte.

---

## Error #21: Vite gagal menemukan global CSS pada Nuxt 4

**Tanggal**: 2026-07-14
**Severity**: High

### Penyebab

Pada Nuxt 4, alias `~` mengarah ke source directory `app/`. Konfigurasi `~/app/assets/css/tokens.css` karena itu di-resolve sebagai `app/app/assets/css/tokens.css`, padahal berkas sebenarnya berada di `app/assets/css/tokens.css`.

### Solusi

- Ubah entri global CSS di `nuxt.config.ts` menjadi `~/assets/css/tokens.css`.
- Verifikasi konfigurasi dengan build Nuxt agar virtual module `.nuxt/css.mjs` dapat mengimpor stylesheet tersebut.
- Saat verifikasi, build juga menemukan import ikon lama `lucide-vue`; import halaman dashboard diselaraskan ke paket yang terpasang, yaitu `@lucide/vue`.

---

*Last updated: 2026-07-14*
*Dokumentasi error dari development ClipCraft v1.0.0*
