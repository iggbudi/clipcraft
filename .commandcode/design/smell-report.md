# Smell Report: ClipCraft

**Score: 4/10 — STRONG**
**Tells found: 6**

## Detected Smells

### 1. Generic Tech Hue (STRONG)
Blue #1976d2 is used as the primary action color across all pages — buttons, links, step numbers, active states. This is the median SaaS blue and signals nothing about ClipCraft's video creation domain. The sidebar's orange (#f85818) has personality but the main workspace defaults to blue reflex.

**File evidence**: `app/layouts/default.vue`, `app/pages/index.vue`, `app/pages/projects/index.vue`, `app/pages/storyboard.vue`, `app/pages/video.vue` — all use `#1976d2` for `.btn-primary`, `.step-number`, links.

### 2. Emoji as Icon System (STRONG)
Every section heading, category label, and status indicator uses platform emoji (🎭📦🏠📁🎬🖼️🎵🎥✅❌💡⚠️📋🧪📄) instead of the installed Lucide icon library. Emojis render differently per OS and read as provisional, not authored.

**File evidence**: All pages use emoji in headings and labels. `@lucide/vue` is in `package.json` but unused in templates.

### 3. Domain Default Trap (PRESENT)
Dark sidebar + light content area + blue CTAs = the median SaaS tool pattern. The video production domain (film, editing, composition) offers rich visual material that the current palette ignores entirely.

**File evidence**: `app/layouts/default.vue` — sidebar `#1a1a2e`, main `#f5f5f5`, blue accent in content.

### 4. Feature Tile Grid (FAINT)
Dashboard health cards and queue stat cards are flat, equal-weight grids with no priority. Each card gets identical treatment — no hierarchy, no emphasis on what matters most.

**File evidence**: `app/pages/index.vue` — `.health-grid` and `.queue-stats` sections.

### 5. Default Type (PRESENT)
System fonts without deliberate scale, weight contrast, or measure control. Font sizes are scattered between 0.625rem and 1.5rem with no rhythm. No web font, no type ramp.

**File evidence**: No `font-family` declarations in most components. Scattered font-size values.

### 6. Accent Rail (FAINT)
Sidebar active nav uses `border-left: 3px solid var(--accent)` — functional but borders on decorative when the background highlight already differentiates.

**File evidence**: `app/layouts/default.vue` — `.sidebar nav a.router-link-active`.

## Clean Signals

- No unearned blur or glass effects — the surface commits to flat, opaque cards
- No tech gradients on heroes or CTAs
- No bounce/elastic animation — transitions are restrained
- No center-stack composition — sidebar layout is appropriate for the operate work pattern
- Copy is functional and domain-appropriate (Indonesian, action-oriented)

## Prescription

1. Replace blue #1976d2 with a primary hue earned from the video/film domain
2. Replace emojis with Lucide icons — the library is already installed
3. Give the dashboard sections clear priority (health → queue → projects → outputs)
4. Build a deliberate type scale with at least 3 weight levels
5. Keep the sidebar orange — it's the one authored decision
