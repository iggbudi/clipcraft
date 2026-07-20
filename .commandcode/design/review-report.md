# Review Report: ClipCraft

**Score: 17/50 — NEEDS WORK**

## First Impression

ClipCraft opens with a dark sidebar and light workspace — a competent two-panel layout. The orange accent line under the logo and in the sidebar nav is the most authored visual decision on the page. But the moment the eye moves to the main content, every surface defaults to white rectangles, blue buttons, and emoji headings. The tool works; it doesn't sing.

## Lens Scores

| # | Lens | Score | Finding |
|---|---|---|---|
| 1 | First impression | 4/10 | Sidebar has character; main area is generic SaaS white-cards-on-gray |
| 2 | Hierarchy | 4/10 | Dashboard sections are flat-equal; page interiors lack clear visual ordering |
| 3 | Color voice | 3/10 | Blue #1976d2 is the median SaaS default; orange in sidebar is the one real choice |
| 4 | Type voice | 3/10 | System fonts with scattered sizes; no scale, no weight contrast strategy |
| 5 | Interaction feel | 3/10 | Hover states exist; focus rings missing; loading states are text-only; no skeletons |

## What's Working

- **Sidebar navigation** — clean, scannable, clear active state with orange border
- **Video page workflow** — controlled two-step generation with clear status tracking
- **Pipeline gate system** — blocked/ready/approved states on navigation are clear and useful
- **Indonesian copy** — consistent, action-oriented, domain-appropriate
- **Project workspace** — unified dashboard for reference upload, campaign brief, and tutorial

## Priority Issues

### P0 — No Focus Rings / Broken Keyboard Path
No element defines `:focus-visible`. The project selector uses `outline: none`. Keyboard users cannot navigate the tool. This blocks accessibility compliance and real users.

**FIX**: Add consistent focus-visible rings (2px, 3:1 contrast) to all interactive elements. Remove `outline: none` or replace with visible focus style.

### P0 — Emoji as Icon System
Every heading and status uses platform emojis that render inconsistently across OS. Lucide Vue is installed but unused. The emoji usage reads as provisional scaffolding, not final design.

**FIX**: Replace emojis with Lucide icons. Use `<component :is="IconName" />` pattern. Keep emojis only in tutorial/tips content where tonal warmth is intentional.

### P1 — Generic Blue Identity
#1976d2 appears on every button, link, and step indicator. It signals "default Material Design" not "video creation platform." The orange sidebar accent suggests a warmer, more editorial direction that the rest of the UI ignores.

**FIX**: Extend the orange palette from sidebar into the main workspace. Replace blue with a warm tone derived from the video/film domain — amber, warm red, or deep orange.

### P1 — Flat Dashboard Priority
Dashboard treats six sections as equals. No section leads the eye. The primary CTA is a small blue link in a small section.

**FIX**: Restructure dashboard with one primary focus area. Move tutorial into a dismissible onboarding card. Stack monitoring sections by importance.

### P2 — No Type Scale
Font sizes range from 0.625rem to 1.5rem with no apparent system. Headings lack consistent sizing across pages. No deliberate weight contrast.

**FIX**: Define a type ramp (e.g., 0.75rem / 0.875rem / 1rem / 1.125rem / 1.25rem / 1.5rem) with consistent weight assignments per level.

### P2 — Loading States
Every page shows "Memuat..." or "Loading..." text while fetching. No skeleton screens, no progress indicators beyond the video page spinner.

**FIX**: Add skeleton placeholders for card grids and tables. Use pulse animations on gray blocks.

## Recommendations in Order

1. `/design interaction` — focus rings, ARIA labels, emoji replacement with Lucide
2. `/design recolor` — extend orange/warm palette from sidebar into workspace
3. `/design typeset` — deliberate type scale and weight system
4. `/design relayout` — dashboard priority restructuring
5. `/design deslop` — comprehensive slop removal pass
