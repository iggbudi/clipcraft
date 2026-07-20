# ClipCraft

ClipCraft adalah dashboard operator Nuxt untuk membuat video promosi pendek melalui pipeline AI yang dapat ditinjau dan ditelusuri.

## Workflow

```text
Campaign Brief → References → Identity Sheets → Scene → Storyboard
→ Audio → Video → Review → Publish Pack / A-B Variations
```

Setiap job menyimpan snapshot input. Output downstream hanya dapat dibuat setelah prerequisite disetujui. Edit operator disimpan sebagai versi baru dan tidak menimpa output AI.

## Runtime Aktual

- Nuxt 4 SPA dan Nitro API.
- SQLite berbasis `sql.js` di `data/clipcraft.db`.
- Media lokal di `storage/media/{projectId}`.
- Prompt provider melalui adapter OpenAI-compatible.
- Image, audio, dan video melalui adapter Kie.
- FFmpeg/ffprobe untuk pemrosesan audio.
- Poller in-process untuk durable jobs.

Postgres dan Cloudflare R2 di PRD/techstack adalah target production, bukan implementasi runtime saat ini.

## Setup

```bash
npm install
npm run dev
```

Aplikasi tersedia di `http://localhost:3000`. Salin `.env.example` menjadi `.env` dan lengkapi provider. Gunakan Dry Run melalui Settings untuk QA tanpa biaya provider.

## Production

```bash
npm run build
npm run preview
```

## Struktur Penting

- `app/pages` — route workflow operator.
- `app/components` — media, editor, reference selector, dan review UI.
- `server/routes/api` — API tervalidasi dengan Zod.
- `server/utils/workflow.ts` — pipeline, dependency gates, active versions.
- `server/utils/runner.ts` — eksekusi job dan output.
- `server/db/migrations` — schema berurutan dan idempotent.
- `prompts` — master prompt templates.
- `tasks` — backlog dan acceptance criteria.

## State dan Versioning

- `generation_runs` menyimpan input snapshot setiap job.
- `active_stage_versions` menunjuk output approved untuk downstream.
- `creative_versions` menyimpan edit AI/operator secara immutable.
- `variation_selections` menyimpan referensi eksplisit.
- `campaign_variations` memakai ulang brief/assets/identity.
- `publish_packs` menyimpan konfigurasi dan lineage artefak publikasi.

## Security dan QA

Jangan commit `.env`. Semua provider call berjalan di server. Asset dan media path divalidasi terhadap project serta storage root. Jalankan `npm run build`, kemudian smoke test workflow project hingga Publish Pack. Baseline typecheck lama dicatat di `docs.md`.

Lihat `docs/prd.md`, `docs/blueprint.md`, `docs/techstack.md`, dan `docs.md` untuk detail.
