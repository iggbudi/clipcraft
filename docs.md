# ClipCraft Engineering Notes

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
