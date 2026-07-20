# PRD: ClipCraft

## 1. Product Summary

ClipCraft is a private Nuxt dashboard for creating short ads from actor, product, and place references.

The product should feel like a working production console. The user starts with reference images, creates structured sheets with master prompts, reviews every output, then submits audio and video jobs without leaving the app.

The UX is now route-based. Each major workflow has its own page, with shared project context, navigation, upload actions, queue actions, and review actions.

The main difference from ClipCraft is that every visible feature must be usable at the start. No fake completed panels. No static dashboard claims. No provider work hidden outside the app.

## 2. Target User

The target user is an advanced creator, brand operator, or automation builder who understands generation workflows and wants less manual copying between prompt docs, provider dashboards, temporary URLs, and local files.

The app should not explain basic AI concepts. It should make the process faster, visible, repeatable, and easy to debug.

## 3. Product Goal

A user should be able to create one complete short-ad video pipeline from scratch:

1. Upload actor, product, and place images.
2. Generate and approve character, product, and environment sheet prompts.
3. Generate and approve the three sheet images.
4. Brainstorm and select a scene.
5. Generate and approve a storyboard prompt and storyboard image.
6. Generate an audio script.
7. Generate raw audio and speed-fit it to the video duration.
8. Generate a Seedance 2 video prompt.
9. Submit the final video task.
10. Review and approve the final video.
11. Create a Publish Pack with subtitle, CTA, logo, cover, caption, metadata, and platform preset.
12. Duplicate or generate campaign variations from the same approved identity assets and compare their hypotheses, hooks, and CTAs.

## 4. V1 Scope

| Included | Not included in v1 |
|---|---|
| Private operator dashboard | Public SaaS signup |
| Nuxt SPA with Nitro backend | Static-only export |
| SQLite persistence for the current local operator build; Postgres is the deployment target | Local JSON as source of truth |
| Local durable media for the current build; Cloudflare R2 is the deployment target | Provider URLs as permanent storage |
| 9router GPT-5.5 high for master prompts | Hardcoded single prompt provider |
| Kie.ai for image, audio, and video | Multiple media provider marketplace |
| GPT Image 2 sheet and storyboard images | In-browser image generation |
| Seedance 2 video jobs | Full video editor |
| Kie audio plus ffmpeg speed fitting | Full DAW or multitrack mixer |
| Queue, retry, review, delete | Billing, teams, roles, org admin |

## 5. User Workflow

| Stage | User action | System action | Output |
|---:|---|---|---|
| 1 | Create project and set duration, audience, tone, offer | Save project | Project workspace |
| 2 | Upload actor image | Store in R2 and link as actor reference | Actor reference asset |
| 3 | Create character prompt | Run character master prompt through 9router GPT-5.5 high | Editable character prompt |
| 4 | Generate character sheet | Submit GPT Image 2 job through Kie | Character sheet image |
| 5 | Upload product image | Store in R2 and link as product reference | Product reference asset |
| 6 | Create product prompt | Run product master prompt through 9router GPT-5.5 high | Editable product prompt |
| 7 | Generate product sheet | Submit GPT Image 2 job through Kie | Product sheet image |
| 8 | Upload place image | Store in R2 and link as environment reference | Place reference asset |
| 9 | Create environment prompt | Run environment master prompt through 9router GPT-5.5 high | Editable environment prompt |
| 10 | Generate environment sheet | Submit GPT Image 2 job through Kie | Environment sheet image |
| 11 | Brainstorm scene | Run scene master prompt | Scene concept, timeline, dialogue, hook variants |
| 12 | Select or edit scene | Save approved scene | Approved scene record |
| 13 | Create storyboard prompt | Use scene, character sheet, actor image, product image, and optional sheets | Editable storyboard prompt |
| 14 | Generate storyboard image | Submit GPT Image 2 job through Kie | Storyboard image |
| 15 | Create audio script | Run ElevenLabs v3 audio master prompt | Audio script with inline performance tags |
| 16 | Generate audio | Submit Kie audio job | Raw audio |
| 17 | Fit audio | Measure duration and speed-fit with ffmpeg | Fitted audio |
| 18 | Create video prompt | Run Seedance 2 master prompt pattern | Editable video prompt |
| 19 | Submit video task | Submit Seedance 2 job through Kie | Final video job and output |

## 6. Dashboard Requirements

The dashboard must answer what the user should do next.

| Area | Requirement |
|---|---|
| Continue work | Show active projects with the next incomplete step |
| Pipeline health | Show missing config for Postgres, R2, 9router, Kie, ffmpeg |
| Queue summary | Show queued, running, failed, and review-needed jobs |
| Recent outputs | Show latest generated sheets, audio, storyboard, and video |
| Quick start | Let the user create a project immediately |
| No fake data | Demo content is allowed only when explicitly labeled as sample content |

## 7. Route Requirements

| Route | Product responsibility |
|---|---|
| `/` | Dashboard with project, provider health, and queue summary |
| `/projects/new` | New project form |
| `/projects` | Project landing and selected-project redirect |
| `/projects/:id` | Project pipeline, reference upload, role assignment, and latest prompts |
| `/character` | Actor reference upload, character prompt, character sheet image action |
| `/product` | Product reference upload, product prompt, product sheet image action |
| `/environment` | Place reference upload, environment prompt, environment sheet image action |
| `/scene` | Scene generation and selected scene state |
| `/storyboard` | Storyboard prompt generation and storyboard image action |
| `/audio` | Audio script generation, raw audio generation, fitted audio action |
| `/video` | Seedance prompt generation and video submission |
| `/publish` | A/B campaign variations, Publish Pack configuration, render status, and package download |
| `/library` | Asset preview, role assignment, deletion |
| `/queue` | Job status, retry, approve, reject, delete |
| `/settings` | Provider health and prompt templates |

The app should not return to a single-page `index.vue` switchboard. Shared behavior belongs in reusable components and the `useStudio` composable.

Studios must allow image selection and result management. Character, Product, and Environment pages need selectable reference cards, select all, clear selection, generated-result selection, and delete actions. Storyboard, Audio, and Video pages need active-result selection and delete actions for their outputs.

## 8. Project Workspace Requirements

| Area | Requirement |
|---|---|
| Pipeline view | Show all ClipCraft steps with state, last output, and next action |
| References | Show actor, product, place, and optional extra references |
| Prompts | Show generated prompts, template version, model, and edit history |
| Media | Show generated sheet images, storyboard, audio, and video |
| Scene | Show selected concept, timeline, dialogue, hooks, and ending lines; allow the user to edit the primary opening together with concept, timeline, dialogue, ending, and production notes |
| Review | Approve, reject, retry, or edit outputs |
| Lineage | Show which inputs produced each output |

## 9. Prompt Requirements

| Prompt type | Required behavior |
|---|---|
| Character sheet | Uses actor image as strict identity source and avoids identity drift |
| Product sheet | Uses product images as strict product source and avoids product redesign |
| Environment sheet | Uses place image as strict location source and preserves room logic |
| Scene generator | Uses approved sheets and brief to create concept, timeline, dialogue, hook variants, and production notes |
| Storyboard | Uses approved scene plus selected character and product references to create shot sheet prompt |
| Audio script | Converts dialogue into a copy-ready ElevenLabs v3 style script with square-bracket performance tags |
| Video prompt | Creates Seedance 2 prompt with strict reference priority and continuity rules |

Each prompt job must save the raw output, parsed structured fields when relevant, selected inputs, model, provider, and template version.

## 10. Media Requirements

| Media type | Requirement |
|---|---|
| Uploaded references | Stored in R2 and linked to the project |
| Sheet images | Generated with GPT Image 2 through Kie, copied to R2, and marked for review |
| Storyboard image | Generated with GPT Image 2 through Kie, copied to R2, and marked for review |
| Raw audio | Generated through Kie audio and copied to R2 |
| Fitted audio | Created with ffmpeg and copied to R2 |
| Video | Generated through Seedance 2, copied to R2, and marked for review |

The user must explicitly select or accept scoped references for each generation. The app can suggest likely references, but it should not silently send unrelated library assets. Users may reuse an existing asset through the project workspace or directly in Character, Product, and Environment studios; ClipCraft copies the selected file into the active project so ownership checks, deletion, and generation lineage remain project-scoped without requiring another upload.

Current required reference scoping:

| Workflow | Scoped references |
|---|---|
| Character | Actor references only |
| Product | Product references only |
| Environment | Place references only |
| Storyboard, scene, audio, video | Project-scoped selected references and selected outputs relevant to the selected project |

## 11. Queue Requirements

| Requirement | Detail |
|---|---|
| Durable job first | Create a job row before calling 9router or Kie |
| Clear states | Use `queued`, `running`, `completed`, `failed`, `needs_review` |
| Live context | Show job kind, stage, selected inputs, provider, model, task id, and output preview |
| Retry | Failed jobs can be retried |
| Delete | Jobs can be deleted without corrupting project history |
| Review | Completed media that needs inspection is easy to approve or reject |

## 12. Settings Requirements

| Setting area | Requirement |
|---|---|
| 9router | Provider, base URL, model, allowed models, reasoning effort |
| Kie | Base URL, image model, audio model, video model, key presence |
| R2 | Bucket, public base URL, connection status |
| Audio | ffmpeg path, ffprobe path, fit thresholds |
| Poller | Interval, concurrency, retry count |
| Prompt templates | Editable ClipCraft master prompts with version history |

Secrets can be configured by environment variables. The UI should show whether a secret exists, not the secret value.

## 13. Usable From Start

This is a hard product requirement.

| Feature | Done means |
|---|---|
| Project creation | A real project is saved in Postgres |
| Upload | A real file lands in R2 and appears in Library |
| Prompt generation | A real queue job calls 9router and saves a prompt record |
| Image generation | A real queue job calls Kie and stores the result in R2 |
| Scene generation | A real scene record is created and editable |
| Audio generation | A real audio job runs and produces playable audio |
| Audio fitting | Duration is measured and a fitted file is created or flagged |
| Video generation | A real Seedance 2 job is submitted and tracked |
| Dashboard | The dashboard reflects real project, library, queue, and config state |

## 14. Review Gates

| Gate | Why it exists |
|---|---|
| Character sheet approval | Actor identity drift can break the full video |
| Product sheet approval | Product shape, logo, packaging, or label can drift |
| Environment sheet approval | Location layout can drift across shots |
| Scene approval | Bad hook or claims can make the ad unusable |
| Storyboard approval | Shot logic needs to be clear before video prompting |
| Audio approval | Delivery, pacing, and pronunciation can fail |
| Fitted audio approval | Speed changes can sound rushed |
| Video approval | Seedance 2 can drift on identity, product, room, or hand interaction |
| Publish prerequisite | A Publish Pack can only be created from an approved video |

## 15. Success Criteria

V1 is successful when the user can complete the full ClipCraft workflow for one project without manually copying provider URLs, tracking task ids outside the app, or guessing which asset belongs to which prompt.

The output history must be reusable. A user should be able to return later, see the exact references and template versions used, retry any step, and generate another video variation from the same approved assets.

## 16. Main Risks

| Risk | Product response |
|---|---|
| Actor identity drift | Strict reference priority, character sheet review, and video continuity checks |
| Product redesign | Product sheet identity lock and approval gate |
| Environment inconsistency | Environment sheet and place reference stay attached to storyboard and video |
| Generated image text quality | Treat sheet images as visual reference, not final copy source |
| Audio too long | Generate raw audio with duration target, then speed-fit with review threshold |
| Provider shape changes | Keep adapters isolated and store raw provider payloads |
| Queue reliability | Create local jobs before provider submission |
| Fake dashboard state | Use real health and blocked states from the start |
| Single-page UI complexity | Keep workflow pages separated and share logic through composables/components |

## 17. Current Implementation Snapshot

The current implementation has split the dashboard into real routes and shared frontend modules:

| Area | Current state |
|---|---|
| Shared shell | `app/layouts/default.vue` owns sidebar, topbar, project selector, notices, refresh, scroll reset |
| Shared state/actions | `app/composables/useStudio.ts` owns API fetches, selected project, uploads, queueing, reviews |
| Reusable controls | `UploadPicker`, selectable `MediaCard`, and `ReferenceStudio` reduce duplicated workflow code |
| Selection management | Studio references can be selected/cleared; generated outputs can be marked active or deleted |
| Route coverage | Dashboard, project creation, project workspace, character, product, environment, scene, storyboard, audio, video, publish, library, queue, settings |
| Workflow integrity | Server-derived dependency gates, active versions, immutable generation snapshots, and downstream approval invalidation are implemented |
| Creative control | Structured drafts/versions, explicit per-variation references, version comparison, review checklist, rejection reason, and regeneration notes are implemented |
| Publish output | Durable Publish Pack render jobs produce preset video, subtitle, caption, campaign metadata, manifest, cover, and downloadable ZIP artifacts |
| Variations | Variations reuse brief/assets/identity stages, support duplication, generate three hook/CTA candidates, and expose creative/shared-asset comparison |
| Verification | Production build and focused responsive QA have passed; the full migration, typecheck, unit, API-gate, and browser-state QA matrix remains tracked in Sprint 10 |

Next product work should focus on completing the Sprint 10 QA matrix and resolving documented baseline type/dependency issues before expanding scope.

## 18. Final Sprint 10 Product Decisions

1. The primary workflow is Campaign Brief → Assets → Identity Sheets → Concept → Storyboard → Voice → Video → Publish.
2. Stage readiness and the next action are derived from server data; `current_step` is not trusted as an independently mutable workflow authority.
3. Downstream generation requires approved active dependencies. Rejection or dependency changes invalidate affected downstream active approvals before any provider call.
4. Generation inputs are explicit and immutable: active creative version, selected references, brief snapshot, prompt/job linkage, and output lineage are preserved.
5. Recommendations never silently select assets. Reference role and project ownership are validated on the server.
6. Operator edits create durable creative versions; drafts remain local and cannot be used for generation until saved as a version.
7. Publish Packs are derived only from approved video and preserve lineage for rendered video, subtitle, CTA/logo/end-card overlays, cover, caption, metadata, manifest, and ZIP download.
8. Campaign variations share brief, assets, and identity sheets while varying hypotheses, hooks, CTAs, and downstream creative outputs. At least three variants can be created from one brief without regenerating identity sheets.
9. The current product is a private local operator application using SQLite and local media. Postgres and R2 remain deployment targets, not claims about the current runtime.
10. Public SaaS, billing, teams, full nonlinear editing, ad-platform analytics, and provider marketplaces remain out of scope.

## 19. ClipCraft Reference

ClipCraft already has useful Nuxt and Nitro patterns: dashboard shell, Postgres helpers, R2 helpers, Kie helper, prompt LLM helper, queue pages, settings, library picker, and poller.

The new app should keep those useful patterns, but the workflow should follow ClipCraft exactly. The product should start with character, product, environment, scene, storyboard, audio, and video as real connected steps.
