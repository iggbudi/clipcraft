# Checkup Report: ClipCraft

**Score: 30/60 — WATCH**

## Vital Signs

| # | Vital | Status | Score | Finding |
|---|---|---|---|---|
| 1 | Intentionality | WATCH | 5/10 | Orange sidebar is a deliberate choice; blue CTAs and emoji icons are defaults |
| 2 | Readability | HEALTHY | 10/10 | Adequate contrast, reasonable font sizes, clear Indonesian labels |
| 3 | Usability | WATCH | 5/10 | Pipeline workflow is clear but dashboard lacks priority; tutorial content buried in drawer |
| 4 | Responsiveness | WATCH | 5/10 | Basic breakpoints at 700px/760px; input font-sizes may trigger iOS zoom |
| 5 | Speed | WATCH | 5/10 | Multiple API fetches on mount without skeletons; content jumps on load |
| 6 | Accessibility | CRITICAL | 0/10 | No focus rings; `outline: none` on inputs; emoji-only status indicators; no ARIA landmarks |

## Critical Issues

### [CRITICAL] No Focus Indicators
The project selector uses `outline: none` and replaces it with a border-color change only — invisible to keyboard users. No other elements define `:focus-visible` styles. The entire keyboard path is broken.

**Fix**: `interaction` mode — add consistent 2-3px focus rings with 3:1 contrast ratio across all interactive elements.

### [CRITICAL] Emoji-Only Status Communication
Health status uses ✅/❌ emojis as the sole indicator. Queue stat cards use color-only differentiation (background tint). Neither works for screen readers or color-blind users.

**Fix**: `interaction` mode — add `aria-label` to emoji status icons; supplement color with text labels.

### [WATCH] Dashboard Visual Priority
Six sections on the dashboard (quick start, tutorial, health, queue, projects, outputs) have equal visual weight. No section leads. The primary action ("+ Project Baru") is buried in a small section.

**Fix**: `relayout` — give the dashboard a clear primary focus area and stack secondary sections below.

### [WATCH] iOS Input Zoom Risk
Form inputs and selects use default font-size (likely 16px or below). On screens under 640px, sub-16px inputs trigger iOS Safari auto-zoom.

**Fix**: `responsive` — set `font-size: 1rem` minimum on all form elements at narrow breakpoints.

## Next Modes

- `/design interaction` — fix focus rings, ARIA, emoji alternatives
- `/design deslop` — remove generic blue, emoji icons, type defaults
- `/design relayout` — dashboard priority restructuring
