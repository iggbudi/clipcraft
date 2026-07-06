# TECHSTACK: ClipCraft

## 1. Runtime Decision

Use Nuxt 4 with SPA behavior through `ssr: false`, served by Nitro as a Node app.

The app is not static-only. It needs server routes for provider secrets, Postgres, R2, polling, media copying, and audio post-processing.

Use an even Node LTS version for deployment. The exact Nuxt patch should be pinned during scaffold and kept current through normal dependency maintenance. The previous version used `nuxt@4.4.8`, which is a useful reference, not a permanent requirement.

## 2. Frontend Stack

| Layer | Choice |
|---|---|
| Framework | Nuxt 4 |
| UI runtime | Vue 3 and Nuxt file-based routing |
| Language | TypeScript |
| Styling | App-level CSS with warm light operator dashboard tone |
| Icons | `@lucide/vue` |
| State | Shared `useStudio` composable, `useFetch`, `useState`, and local route refs |
| Forms | Native Vue forms plus Zod validation on submitted payloads |
| Media preview | Native image, audio, and video elements |

Do not start with a landing page. Start with the operator dashboard.

Do not ship static mock panels as if they are working. If a feature is not wired, the UI must show its real blocked state.

## 3. Current Frontend Structure

The current ClipCraft app uses real Nuxt pages instead of a single giant dashboard component.

| Path | Responsibility |
|---|---|
| `app/app.vue` | Wraps `NuxtPage` in the default layout |
| `app/layouts/default.vue` | Shared shell, sidebar, topbar, project selector, refresh, notices, route scroll reset |
| `app/composables/useStudio.ts` | Shared typed project/library/job/settings fetches and all generation/upload/review actions |
| `app/components/UploadPicker.vue` | File input wrapper for reference uploads |
| `app/components/MediaCard.vue` | Shared media preview card for images, audio, video, select state, assign actions, active-result actions, and delete actions |
| `app/components/ReferenceStudio.vue` | Shared Character/Product/Environment workflow surface with selectable references and managed sheet outputs |
| `app/pages/index.vue` | Dashboard |
| `app/pages/projects/new.vue` | Project creation |
| `app/pages/projects/index.vue` | Project landing/redirect |
| `app/pages/projects/[id].vue` | Project workspace |
| `app/pages/character.vue` | Actor reference and character sheet workflow |
| `app/pages/product.vue` | Product reference and product sheet workflow |
| `app/pages/environment.vue` | Place reference and environment sheet workflow |
| `app/pages/scene.vue` | Scene generation and selection |
| `app/pages/storyboard.vue` | Storyboard prompt and image workflow |
| `app/pages/audio.vue` | Audio script, raw audio, and fitted audio workflow |
| `app/pages/video.vue` | Seedance 2 prompt and video workflow |
| `app/pages/library.vue` | Asset library and assignment actions |
| `app/pages/queue.vue` | Job review, retry, reject, approve, and delete |
| `app/pages/settings.vue` | Provider health and prompt template visibility |

Do not collapse these routes back into `index.vue`. Shared workflow logic belongs in composables or components, not page-level switch statements.

## 4. Backend Stack

| Layer | Choice |
|---|---|
| API server | Nitro server routes |
| Request validation | Zod schemas per route group |
| Database driver | `pg` |
| Migrations | Explicit SQL migrations run by a Nitro startup plugin |
| Object storage | Cloudflare R2 through `@aws-sdk/client-s3` |
| Prompt LLM calls | OpenAI-compatible HTTP adapter for 9router |
| Media calls | Direct Kie.ai HTTP adapter |
| Local processing | `ffprobe` and `ffmpeg` |
| Async execution | In-process Nitro runner with Postgres leases |

Keep provider calls server-side. The browser never sees Kie keys, 9router keys, R2 secret keys, or raw provider credentials.

## 5. Provider Stack

| Use case | Provider | Model or adapter |
|---|---|---|
| Master-prompt execution | 9router | GPT-5.5 with `reasoning.effort=high` |
| Character sheet image | Kie.ai | GPT Image 2, env default can map to `gpt-image-2-image-to-image` |
| Product sheet image | Kie.ai | GPT Image 2 |
| Environment sheet image | Kie.ai | GPT Image 2 |
| Storyboard image | Kie.ai | GPT Image 2 |
| Raw audio | Kie.ai | ElevenLabs-compatible audio model |
| Audio speed fitting | Local runtime | ffprobe and ffmpeg |
| Final video | Kie.ai | Seedance 2 |

The prompt provider must stay pluggable through an OpenAI-compatible adapter, but 9router is the default path for ClipCraft.

## 6. Required Environment Variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | Postgres connection |
| `APP_BASE_URL` | Yes | Public app base URL for links and callbacks |
| `PROMPT_LLM_PROVIDER` | Yes | Default `9router` |
| `PROMPT_LLM_BASE_URL` | Yes | OpenAI-compatible base URL |
| `PROMPT_LLM_API_KEY` | Yes | 9router API key |
| `PROMPT_LLM_MODEL` | Yes | GPT-5.5 model id configured in 9router |
| `PROMPT_LLM_MODELS` | Yes | Comma-separated allowlist for UI and validation |
| `PROMPT_LLM_REASONING_EFFORT` | Yes | Default `high` |
| `KIE_API_KEY` | Yes | Kie provider key |
| `KIE_BASE_URL` | Yes | Default `https://api.kie.ai` |
| `KIE_IMAGE_MODEL` | Yes | GPT Image 2 model id |
| `KIE_VIDEO_MODEL` | Yes | Seedance 2 model id |
| `KIE_AUDIO_MODEL` | Yes | Kie audio model id |
| `KIE_CALLBACK_URL` | No | Optional future callback URL |
| `R2_ACCOUNT_ID` | Yes | Cloudflare account id |
| `R2_ACCESS_KEY_ID` | Yes | R2 access key id |
| `R2_SECRET_ACCESS_KEY` | Yes | R2 secret key |
| `R2_BUCKET` | Yes | Durable media bucket |
| `R2_PUBLIC_BASE_URL` | Yes | Public CDN base URL |
| `POLL_INTERVAL_SECONDS` | Yes | Job runner interval |
| `POLL_MAX_ATTEMPTS` | Yes | Retry limit |
| `POLL_CONCURRENCY` | Yes | Runner concurrency |
| `FFMPEG_PATH` | Yes | ffmpeg binary path |
| `FFPROBE_PATH` | No | ffprobe binary path, default can infer beside ffmpeg |

Settings UI can display env-backed config, but secrets should not be echoed back.

## 7. Package Baseline

| Package | Reason |
|---|---|
| `nuxt` | App framework and Nitro server |
| `vue` | UI runtime |
| `@lucide/vue` | Icons |
| `pg` | Postgres driver |
| `@aws-sdk/client-s3` | R2 uploads and copies |
| `zod` | Route input validation |
| `typescript` | Type safety |
| `vue-tsc` | Typecheck |
| `@types/pg` | Driver types |

Do not add Prisma, Drizzle, Redis, BullMQ, auth frameworks, billing packages, or a separate worker service in v1 unless the implementation proves it needs them.

## 8. Database Choice

Use Postgres from the start. There is no local-only JSON storage mode for the production app.

Use explicit SQL migrations because the schema is small, deployment is simple, and job locking is easier to reason about directly.

Required tables:

| Table | Notes |
|---|---|
| `projects` | Main project record |
| `project_references` | Actor, product, place, storyboard, and extra references |
| `assets` | R2-backed media records |
| `prompt_templates` | Current editable prompt templates |
| `prompt_template_versions` | Immutable versions seeded from `ClipCraft` |
| `prompt_records` | Generated and edited prompt outputs |
| `scenes` | Scene concepts, selected hook, timeline, dialogue, and notes |
| `jobs` | Durable async jobs |
| `job_events` | Runner and provider event log |
| `reviews` | Approval and rejection records |
| `operator_settings` | Editable defaults and non-secret settings |

## 9. Object Storage

Use Cloudflare R2 as the canonical media store.

Provider URLs are temporary. The runner must copy completed images, audio, and video into R2 before marking a job completed.

Uploaded source references also go to R2 first, then get indexed in Postgres.

Public R2 URLs are acceptable for private-operator v1. The docs and UI should make that privacy tradeoff clear.

## 10. Prompt LLM Adapter

Use one OpenAI-compatible chat completions adapter.

Request behavior:

| Field | Required behavior |
|---|---|
| `model` | Defaults to `PROMPT_LLM_MODEL`, selectable from `PROMPT_LLM_MODELS` |
| `messages` | System message is the master prompt, user message is the project input and selected references |
| `reasoning` | Include `{ "effort": "high" }` when `PROMPT_LLM_REASONING_EFFORT=high` |
| `temperature` | Low to moderate default, usually `0.3` to `0.5` |
| response format | Prefer JSON for records that the UI must parse |

The adapter should support model discovery when `/models` is available, but the allowlist is the source of truth for what the UI offers.

## 11. Kie Adapter

Use one Kie adapter with typed helpers for image, audio, video, and task detail.

Expected behavior:

| Helper | Responsibility |
|---|---|
| `submitKieImageJob` | Sends prompt and selected image URLs to GPT Image 2 |
| `submitKieAudioJob` | Sends audio script and voice settings to Kie audio |
| `submitKieVideoJob` | Sends Seedance 2 prompt, selected references, fitted audio, duration, and aspect ratio |
| `getKieTask` | Polls task status |
| `extractKieMediaUrls` | Normalizes returned image, audio, or video URLs |

Create local jobs before calling these helpers. The previous version currently submits media tasks first, then creates job rows. ClipCraft should not copy that behavior.

## 12. Audio Processing

Use ffprobe to measure raw audio duration.

Use ffmpeg to speed-fit audio to the target video duration. The default fitted target is about one second shorter than the video.

The speed fitter must use safe tempo ranges. If the required speed factor is too extreme, keep the fitted output if possible but mark the job `needs_review` with a clear reason.

Do not claim pronunciation quality from duration checks. V1 checks length only.

## 13. Async Execution

Use an in-process Nitro runner backed by Postgres leases.

| Job kind | Runner action |
|---|---|
| `prompt` | Call 9router and save prompt or scene records |
| `image` | Submit to Kie, poll, copy image to R2 |
| `audio` | Submit to Kie, poll, copy raw audio to R2 |
| `audio_fit` | Run local ffmpeg speed fit and save fitted audio |
| `video` | Submit to Kie, poll, copy video to R2 |

Canonical job states are `queued`, `running`, `completed`, `failed`, and `needs_review`.

Display labels can say rendering, retrying, awaiting review, or copying media, but the database state machine should stay small.

## 14. Validation And Error Handling

Every mutation route should validate input with Zod.

Provider config errors return 503 with actionable messages.

Invalid reference types return 400. For example, a character sheet image job cannot receive audio references.

Provider failures should store the raw provider status, failure code, failure message, and retry metadata in `jobs` and `job_events`.

## 15. UI Implementation Standards

The current ClipCraft visual reference is a warm, compact operator console: off-white shell, white panels, beige borders, black primary actions, muted slate text, purple accent/focus state, green success chips, and amber warning chips.

The structure is route-first: each major workflow has a dedicated page, while the default layout supplies shared navigation and project context.

The new app should make each next action obvious. Each stage should show:

| Area | Required UI |
|---|---|
| Inputs | Selectable references and editable text |
| Action | Primary button for the next generation job |
| Output | Latest prompt, media preview, active output selection, or scene text |
| Review | Approve, reject, retry, edit |
| Lineage | Which references and template version created the output |

Do not hide errors behind generic toast text. The operator needs to know exactly which config, input, provider, or generation step is blocking work.

## 16. Testing

| Test type | Minimum target |
|---|---|
| Typecheck | `nuxt typecheck` passes |
| Build | `nuxt build` passes |
| API tests | Health, project creation, upload validation, queue creation, prompt job execution with mocked provider |
| Runner tests | Job state transitions, retry, provider task id persistence, R2 copy path |
| UI smoke | Create project, upload references, queue one prompt job, open queue, open library |
| Audio test | ffprobe duration parse and ffmpeg speed factor logic |

Use mocked providers for normal tests and a separate manual paid-provider smoke pass for Kie image, Kie audio, and Seedance 2.

Current manual verification includes `npm run typecheck`, `npm run build`, HTTP route smoke for every Nuxt page, and browser smoke across the route set.

## 17. Deployment

Deploy as a normal Node service running the Nuxt Nitro server.

The app can live beside OpenClaw or another local operator stack, but it remains its own service with its own environment variables and database migrations.

Production start must check:

| Check | Behavior |
|---|---|
| Postgres unavailable | App loads setup/health state, APIs return controlled 503 |
| R2 unavailable | Upload and media-copy actions blocked |
| Kie key missing | Media generation blocked |
| 9router key missing | Prompt generation blocked |
| ffmpeg missing | Audio fitting blocked |

## 18. ClipCraft Reference Notes

Useful ClipCraft files:

| File | Reuse |
|---|---|
| `ClipCraft/nuxt.config.ts` | SPA config pattern |
| `ClipCraft/app/pages/index.vue` | Dashboard and studio surface reference |
| `ClipCraft/server/utils/db.ts` | `pg` connection pattern |
| `ClipCraft/server/utils/repository.ts` | Repository style reference |
| `ClipCraft/server/utils/r2.ts` | R2 helper reference |
| `ClipCraft/server/utils/kie.ts` | Kie helper reference |
| `ClipCraft/server/utils/prompt-llm.ts` | OpenAI-compatible prompt adapter reference |
| `ClipCraft/server/plugins/poller.ts` | Poller and lease reference |
| `ClipCraft/server/db/migrations/001_initial.sql` | Migration style reference |

Do not copy previous static copy blocks, default Aura demo content, or media submission order.
