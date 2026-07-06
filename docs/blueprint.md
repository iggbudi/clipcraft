# BLUEPRINT: ClipCraft

## 1. Source Of Truth

ClipCraft is a Nuxt app for producing short ads through a strict, reviewable, master-prompt pipeline.

The source material for this blueprint is:

| Source | Role |
|---|---|
| `ClipCraft/1_master_prompt_consistent_actor_character_sheet.md` | Actor identity lock and character sheet generation |
| `ClipCraft/2_master_prompt_environment_sheet.md` | Place identity lock and environment sheet generation |
| `ClipCraft/3_master_prompt_product_sheet.md` | Product identity lock and product sheet generation |
| `ClipCraft/4_master_prompt_scene_generator.md` | Scene brainstorming, concept, dialogue, and shot plan |
| `ClipCraft/4_elevenlabs_v3_audio_master_prompt.md` | Audio script formatting with ElevenLabs v3 style tags |
| `ClipCraft/5_seedance2_optipro_stable_master_prompt.md` | Seedance 2 video prompt structure, reference priority, and continuity rules |
| `ClipCraft/` | Reference implementation for Nuxt, Nitro, Postgres, R2, Kie, prompt LLM, queue, and dashboard layout |

ClipCraft is not the product target. It is a source-code reference for useful implementation pieces.

## 2. Product Shape

The app is a private operator dashboard. The first screen is the working dashboard, not a marketing page.

The core promise is simple: upload actor, product, and place references, move through each generation step with visible inputs, review the output, then use the approved assets to generate audio and video.

Every creative step starts with a versioned master prompt. The prompt request goes to 9router using GPT-5.5 with high reasoning effort. Media generation goes through Kie.ai. Durable generated files are copied to Cloudflare R2. Metadata, prompts, lineage, and jobs are stored in Postgres.

## 3. System Parts

| Part | Responsibility |
|---|---|
| Nuxt SPA UI | Route-based dashboard, project workspace, studios, library, queue, settings |
| Nitro API | API routes, validation, provider calls, secret handling, polling hooks |
| Postgres | Projects, source references, prompt outputs, generated assets, jobs, settings, lineage |
| Cloudflare R2 | Durable storage for uploaded references and provider outputs |
| 9router prompt adapter | OpenAI-compatible chat completions for master-prompt execution |
| Kie.ai adapter | GPT Image 2 image jobs, Seedance 2 video jobs, Kie audio jobs |
| Local audio processor | ffprobe duration check and ffmpeg speed fitting |
| Job runner | Durable async submission, polling, retries, media copy, final state updates |

## 4. ClipCraft Manual Pipeline

This is the required production flow.

| Step | User intent | Required inputs | Prompt or provider | Stored output | Review gate |
|---:|---|---|---|---|---|
| 1 | Create character sheet prompt | Actor image, optional wardrobe notes | 9router GPT-5.5 high using actor character master prompt | Character prompt record | User can edit prompt |
| 2 | Generate character sheet image | Approved character prompt, actor image | Kie GPT Image 2 | Character sheet image in R2 | User approves identity consistency |
| 3 | Create product sheet prompt | Product images, optional product facts | 9router GPT-5.5 high using product sheet master prompt | Product prompt record | User can edit prompt |
| 4 | Generate product sheet image | Approved product prompt, product images | Kie GPT Image 2 | Product sheet image in R2 | User approves product accuracy |
| 5 | Create environment sheet prompt | Place image, optional location notes | 9router GPT-5.5 high using environment sheet master prompt | Environment prompt record | User can edit prompt |
| 6 | Generate environment sheet image | Approved environment prompt, place image | Kie GPT Image 2 | Environment sheet image in R2 | User approves location consistency |
| 7 | Brainstorm scene | Brief, approved sheets, target audience, offer, duration | 9router GPT-5.5 high using scene generator | Scene record with concept, timeline, dialogue, hooks, endings | User selects or edits final scene |
| 8 | Create storyboard prompt and image | Approved scene, character sheet, actor image, product image, optional product and environment sheets | 9router GPT-5.5 high, then Kie GPT Image 2 | Storyboard prompt and storyboard image in R2 | User approves shot logic |
| 9 | Create audio script | Approved scene and dialogue | 9router GPT-5.5 high using ElevenLabs v3 audio master prompt | Audio script prompt record | User can edit copy |
| 10 | Generate raw audio | Approved audio script, voice settings | Kie audio model | Raw audio asset in R2 | Duration is measured |
| 11 | Fit audio duration | Raw audio, video duration | ffprobe and ffmpeg | Speed-fitted audio asset in R2 | Mark `needs_review` if speed factor is too aggressive |
| 12 | Create video prompt | Scene, storyboard, character, product, environment, fitted audio | 9router GPT-5.5 high using Seedance 2 master prompt pattern | Seedance 2 video prompt record | User can edit prompt |
| 13 | Submit video task | Approved video prompt, selected references, fitted audio | Kie Seedance 2 | Video job, then video asset in R2 | User approves final output |

The UI can show this as a compact five-stage flow, but the underlying system must keep the detailed steps above.

## 5. Dashboard And Screens

| Screen | Must be usable from day one |
|---|---|
| `/` Dashboard | Shows real projects, real next actions, provider health, queue counts, recent outputs, and blocked config |
| `/projects/new` New Project | Creates a project, starts the ClipCraft flow, and never relies on fake demo state |
| `/projects/:id` Project Workspace | Shows the pipeline, reference uploads, current assets, prompt records, generated files, queue state, and next action |
| `/character` Character Studio | Actor image intake, prompt generation, fallback prompt, image generation, identity review |
| `/product` Product Studio | Product image intake, prompt generation, fallback prompt, image generation, product accuracy review |
| `/environment` Environment Studio | Place image intake, prompt generation, fallback prompt, image generation, location review |
| `/scene` Scene Studio | Scene brainstorming, selected scene state, dialogue and scene text review |
| `/storyboard` Storyboard Studio | Storyboard prompt generation, storyboard image generation, shot review |
| `/audio` Audio Studio | Audio script generation, raw audio job, speed-fit job, playback |
| `/video` Video Studio | Seedance 2 prompt generation, fitted audio attach, video submit, status |
| `/library` Library | Source references, prompts, generated sheets, audio, and video with asset actions |
| `/queue` Queue | Prompt, image, audio, and video jobs with retry, approve, reject, delete, context, and output preview |
| `/settings` Settings | Provider keys, model ids, R2 settings, poll settings, prompt templates, health checks |

## 6. Current Frontend Architecture

The frontend is now route-based. The old single `app/pages/index.vue` switchboard should not return.

| File or folder | Role |
|---|---|
| `app/layouts/default.vue` | Shared sidebar, topbar, project selector, refresh action, notices, route scroll reset |
| `app/composables/useStudio.ts` | Shared API fetches, selected project state, uploads, queue actions, generation actions, review actions |
| `app/components/UploadPicker.vue` | Reusable R2-backed image upload control |
| `app/components/MediaCard.vue` | Reusable image/audio/video preview card with select, assign, active-result, and delete actions |
| `app/components/ReferenceStudio.vue` | Shared Character/Product/Environment studio workflow with selectable input references and managed sheet results |
| `app/pages/*.vue` | Real Nuxt routes for each dashboard/workflow page |

Frontend state should stay centralized in `useStudio` unless a field is truly local to one route. Pages should stay thin and focused on one workflow surface.

## 7. Component Index

These component ids should stay stable across this blueprint, the PRD, and the tech stack.

| ID | Component | Role |
|---:|---|---|
| 1 | Project Workspace | Owns the campaign, references, pipeline state, and output history |
| 2 | Reference Intake | Uploads actor, product, place, and optional extra references |
| 3 | Prompt Template Store | Stores ClipCraft master prompts and immutable versions |
| 4 | Prompt Job Runner | Sends master-prompt requests to 9router GPT-5.5 high |
| 5 | Character Sheet Prompt | Creates the actor identity-lock prompt |
| 6 | Character Sheet Image | Generates and reviews the character sheet image |
| 7 | Product Sheet Prompt | Creates the product identity-lock prompt |
| 8 | Product Sheet Image | Generates and reviews the product sheet image |
| 9 | Environment Sheet Prompt | Creates the place identity-lock prompt |
| 10 | Environment Sheet Image | Generates and reviews the environment sheet image |
| 11 | Scene Generator | Brainstorms the concept, hook, timeline, dialogue, and production notes |
| 12 | Storyboard Prompt | Converts the approved scene into a storyboard image prompt |
| 13 | Storyboard Image | Generates and reviews the storyboard sheet |
| 14 | Audio Script Prompt | Formats scene dialogue into ElevenLabs v3 style audio script |
| 15 | Audio Generator | Submits Kie audio task and stores raw audio |
| 16 | Audio Duration Fitter | Measures and speed-fits audio with ffprobe and ffmpeg |
| 17 | Video Prompt Generator | Creates Seedance 2 prompt with strict reference priority |
| 18 | Video Generator | Submits Kie Seedance 2 job and stores final video |
| 19 | R2 Media Store | Stores uploaded and generated files |
| 20 | Postgres Store | Stores app records and lineage |
| 21 | Job Queue | Stores durable async job state before provider submission |
| 22 | Poller | Submits queued jobs, polls providers, copies outputs, and updates states |
| 23 | Review Flow | Approves, rejects, retries, or edits every major output |
| 24 | Settings And Health | Makes missing config visible and actionable |

## 8. Data Model

| Table | Purpose |
|---|---|
| `projects` | Project identity, campaign brief, target duration, current pipeline step, status |
| `project_references` | Actor, product, place, storyboard, and extra source references linked to a project |
| `assets` | Uploaded and generated media metadata with R2 keys and public URLs |
| `prompt_templates` | Current editable template records |
| `prompt_template_versions` | Immutable master prompt versions used by jobs |
| `prompt_records` | Saved prompt outputs and user-edited prompt versions |
| `scenes` | Approved scene concepts, timelines, dialogue, hook variants, and production notes |
| `jobs` | Durable prompt, image, audio, fit, and video jobs |
| `job_events` | Job lifecycle events and provider payload snapshots |
| `reviews` | Approval, rejection, notes, and selected winner records |
| `operator_settings` | Provider config metadata, defaults, and UI settings |

Each generated asset must store lineage: project id, source prompt id, source reference asset ids, provider, model, provider task id, template version, and parent job id.

## 9. Job Lifecycle

The app creates a local job before any provider request. This is a required correction from the previous version.

| State | Meaning |
|---|---|
| `queued` | Local job exists and is waiting for the runner |
| `running` | Job is being executed, submitted, or polled |
| `completed` | Output exists in R2 and metadata is stored |
| `failed` | Job cannot continue without retry or user action |
| `needs_review` | Output exists but should be checked before downstream use |

Provider details live in metadata: provider status, provider task id, attempts, failure code, progress, next poll time, lease owner, output asset ids, and provider raw payload.

## 10. Job Runner Rules

| Rule | Required behavior |
|---|---|
| Durable first | Insert job row before 9router or Kie is called |
| Leased work | Use Postgres row locks or lease fields to avoid double processing |
| Prompt jobs | Execute locally through the 9router adapter, save prompt records, then complete |
| Image jobs | Submit to Kie GPT Image 2, poll, copy results to R2, then mark `needs_review` |
| Audio jobs | Submit to Kie audio, poll, copy raw audio, measure duration |
| Fit jobs | Run ffmpeg locally, copy fitted audio to R2, mark review when speed change is risky |
| Video jobs | Submit to Kie Seedance 2, poll, copy video to R2, then mark `needs_review` |
| Retries | Retry transient provider and network errors with backoff |
| Honesty | Missing provider config produces blocked UI and clear API errors, not fake success |

## 11. API Shape

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Provider, database, R2, ffmpeg, and poller readiness |
| `GET /api/projects` | List projects |
| `POST /api/projects` | Create project |
| `GET /api/projects/:id` | Project workspace payload |
| `PATCH /api/projects/:id` | Update brief, duration, selected scene, and pipeline state |
| `DELETE /api/projects/:id` | Delete project metadata and project-scoped R2 files |
| `POST /api/assets/upload` | Upload actor, product, place, and other references |
| `PATCH /api/assets/:id` | Assign an uploaded or library asset to actor/product/place for the active project |
| `DELETE /api/assets/:id` | Delete an asset record and R2 object |
| `GET /api/library` | List assets and prompt records |
| `POST /api/prompts/character` | Queue character sheet prompt job |
| `POST /api/prompts/product` | Queue product sheet prompt job |
| `POST /api/prompts/environment` | Queue environment sheet prompt job |
| `POST /api/scenes/generate` | Queue scene brainstorming job |
| `POST /api/prompts/storyboard` | Queue storyboard prompt job |
| `POST /api/prompts/audio-script` | Queue audio script job |
| `POST /api/prompts/video` | Queue Seedance 2 prompt job |
| `POST /api/generate/image` | Queue GPT Image 2 job |
| `POST /api/generate/audio` | Queue Kie audio job |
| `POST /api/audio/fit-duration` | Queue local audio speed-fit job |
| `POST /api/generate/video` | Queue Seedance 2 job |
| `GET /api/jobs` | List queue jobs |
| `GET /api/jobs/:id` | Read one job |
| `POST /api/jobs/:id/retry` | Retry failed job |
| `DELETE /api/jobs/:id` | Delete a job |
| `POST /api/reviews/:id/approve` | Approve output |
| `POST /api/reviews/:id/reject` | Reject output |
| `GET /api/settings` | Read operator settings and env-backed config |
| `PATCH /api/settings` | Update editable settings and prompt templates |

## 12. Prompt Template Handling

The ClipCraft master prompts should be seeded into the database on first run.

| Template key | Source file | Output |
|---|---|---|
| `character_sheet_prompt_v1` | `ClipCraft/1_master_prompt_consistent_actor_character_sheet.md` | Image prompt text |
| `environment_sheet_prompt_v1` | `ClipCraft/2_master_prompt_environment_sheet.md` | Image prompt text |
| `product_sheet_prompt_v1` | `ClipCraft/3_master_prompt_product_sheet.md` | Image prompt text |
| `scene_generator_v1` | `ClipCraft/4_master_prompt_scene_generator.md` | Structured scene JSON plus readable scene text |
| `audio_script_v1` | `ClipCraft/4_elevenlabs_v3_audio_master_prompt.md` | Copy-ready audio script |
| `seedance2_video_prompt_v1` | `ClipCraft/5_seedance2_optipro_stable_master_prompt.md` | Seedance 2 prompt |

Template editing must create a new version. Prompt records must store the exact template version used.

## 13. Media Reference Rules

The app should never send every library asset automatically. Each generation step has explicit selected inputs.

| Generation | Required references | Optional references |
|---|---|---|
| Character sheet prompt | Actor image | Wardrobe notes, identity notes |
| Character sheet image | Character prompt, actor image | Extra actor angles |
| Product sheet prompt | Product images | Verified specs, brand notes |
| Product sheet image | Product prompt, product images | Packaging image, accessory image |
| Environment sheet prompt | Place image | Room notes, lighting notes |
| Environment sheet image | Environment prompt, place image | Extra room angles |
| Scene | Approved character, product, environment sheets, brief | Extra references and examples |
| Storyboard | Approved scene, character sheet, actor image, product image | Product sheet, environment sheet, place image |
| Audio | Approved scene dialogue | Voice profile, pronunciation notes |
| Video | Video prompt, character sheet, product sheet, environment sheet, storyboard, fitted audio | Extra source images or clips |

The implemented ClipCraft route code must keep this strict mapping. Character image jobs use actor references, product image jobs use product references, and environment image jobs use place references.

Studio pages must let the operator select which images are used. If a role has uploaded references and the operator has not changed selection yet, the app can default to all role-matching references selected. Once the operator clears or changes the selection, generation must honor that explicit selection.

Generated outputs must also be manageable from their workflow page. Sheet, storyboard, audio, and video outputs should expose active-result selection and delete actions. Downstream scene/storyboard/video jobs should use selected results where available.

## 14. Start Usable Rules

The first implementation must be usable before polish work starts.

| Area | Required day-one behavior |
|---|---|
| Dashboard | Loads real data and shows missing config clearly |
| Project creation | Creates a real Postgres project |
| Uploads | Upload to R2 and show the asset immediately |
| Prompt generation | Creates queued jobs and saves outputs |
| Image generation | Creates queued jobs, submits through the runner, stores R2 output |
| Scene generation | Saves an editable scene record |
| Audio generation | Produces raw audio, measures it, and creates a fitted version |
| Video generation | Submits a real Seedance 2 job and tracks status |
| Queue | Shows every job and lets the user retry or delete |
| Reviews | Lets the user approve or reject each major generated output |

## 15. Reuse From ClipCraft

| ClipCraft piece | Reuse decision |
|---|---|
| Nuxt 4 SPA structure | Reuse the general app shell idea |
| Dashboard/sidebar/topbar layout | Reuse the practical operator dashboard style |
| Nitro route pattern | Reuse |
| `pg` repository pattern | Reuse and expand |
| SQL migration approach | Reuse |
| R2 helper | Reuse |
| Kie adapter | Reuse after making job creation durable first |
| Prompt LLM adapter | Reuse and make 9router GPT-5.5 high the default config path |
| Poller with Postgres leases | Reuse |
| Library picker concept | Reuse, but make reference requirements stricter |
| Static planning panels | Do not carry forward as fake completed features |

## 16. Implementation Order

1. Scaffold Nuxt app shell with route-based dashboard, project workspace, library, queue, and settings. Status: implemented.
2. Add Postgres migrations, R2 upload, health checks, and real config visibility. Status: implemented.
3. Seed ClipCraft master prompts into prompt template versions. Status: implemented.
4. Build durable job queue and runner before provider calls. Status: implemented.
5. Implement character, product, and environment prompt/image loops. Status: implemented as route surfaces backed by queue actions.
6. Implement scene generation and final scene selection. Status: implemented as route surface and queue action.
7. Implement storyboard prompt/image loop. Status: implemented as route surface and queue action.
8. Implement audio script, audio generation, duration measurement, and speed fitting. Status: implemented as route surface and queue action.
9. Implement Seedance 2 prompt generation and video submission. Status: implemented as route surface and queue action.
10. Add review gates, retry actions, deletion, and lineage views. Status: queue review actions implemented; lineage views still need deeper UI detail.

## 17. Current Implementation Snapshot

As of the route split, the app has these working surfaces:

| Area | Current state |
|---|---|
| Routes | `/`, `/projects`, `/projects/new`, `/projects/:id`, `/character`, `/product`, `/environment`, `/scene`, `/storyboard`, `/audio`, `/video`, `/library`, `/queue`, `/settings` |
| Shared state | `useStudio.ts` owns data fetches, selected project, project-scoped assets, queue actions, uploads, reviews, and generation actions |
| Upload UX | `UploadPicker` posts files to `/api/assets/upload`; project workspace and reference studios use it |
| Asset UX | `MediaCard` previews media and supports select, role assignment, active-result marking, and deletion where needed |
| Reference safety | Project assets are filtered by selected project; role assignment updates asset project ownership; studio jobs use selected reference ids |
| Result management | Character/Product/Environment sheet outputs, Storyboard outputs, Audio outputs, and Video outputs expose active selection and delete actions |
| Navigation | `default.vue` owns real links and resets scroll on route change |
| Verified checks | `npm run typecheck`, `npm run build`, route HTTP smoke, and browser smoke across all routes |

## 18. Acceptance Check

The app is ready for v1 when a new user can create one project, upload actor/product/place images, generate all three sheets, generate a scene, generate storyboard, generate audio, fit audio duration, generate a Seedance 2 prompt, submit a video task, track it in Queue, and reopen all outputs from Library without using provider dashboards manually.
