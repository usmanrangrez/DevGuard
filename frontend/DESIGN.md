# DevGuard — Design System

Source of truth for every UI change in `frontend/`. Tokens live in `src/index.css`.
Based on the PR-Agent docs extraction the project owner supplied (Geist, hairlines,
blue CTA, 4px spacing grid), adapted for DevGuard. When this file and a skill disagree,
this file wins.

## Surfaces and routes

| Route | Mode | Purpose |
|---|---|---|
| `/` | Persuade | Landing page: hero, live branch-graph demo, how it works, findings, control, stack, CTA |
| `/app` | Operate | Workbench: policy, run, branch graph + event stream, decision gate, history |
| `/docs/:slug` | Read | Docs: left nav, article, "On this page" scroll-spy, prev/next |

## Themes

Light is the default; `.dark` on `<html>` switches (toggle in every header, saved in
`localStorage` as `devguard-theme`, applied before first paint in `index.html`).

| Token | Light | Dark |
|---|---|---|
| background | `#FFFFFF` | `#0E0E10` |
| surface (bands, wells) | `#F7F7F7` | `#1C1C1E` |
| card | `#FFFFFF` | `#161618` |
| foreground | `#11141A` | `#F8F9FA` |
| muted-foreground | `#5A6376` (6.0:1) | `#9FA0A1` (7.4:1) |
| border / input | `#E3E6EB` / `#CFD4DC` | `#353536` / `#444446` |
| primary (the only CTA colour) | `#2459DB`, white text (6.0:1) | `#6E9BFF`, `#0B0B0C` text (7.3:1) |
| diff-add / diff-del | `#1A7F37` / `#CF222E` | `#56D364` / `#FF7B72` |
| severity high / medium / low | `#CF222E` / `#8A5D00` / `#5A6376` | `#FF7B72` / `#E3B341` / `#9FA0A1` |

Red, green and amber always carry meaning (diff, verdict, severity), never decoration.

## Type

- **Geist** for all text; **Geist Mono** only for code, paths, IDs, branch names and events.
  Mono ligatures are disabled so code shows exactly what was typed.
- Display: `clamp(2.5rem, 6vw, 4.25rem)`, weight 700, tracking -0.045em.
- Section titles 30px/600, page titles 36px/700 (-0.035em), body 15–17px at 1.7–1.75.

## Signature moves

1. **The review as a git graph** (`branch-graph.tsx`, anime.js): `main` → fetch diff →
   forks into `audit/security` and `audit/policy` → merges into the draft → your decision →
   merged/closed. Each segment draws when its node starts. On the landing page it replays
   real backend events (`lib/demo-run.ts`); in the workbench it's driven by the live SSE stream.
2. **The event stream** (`event-log.tsx`): every server-sent event with a timestamp.
3. **Findings as GitHub review comments**: file + line header, severity and source badges,
   policy page citation, suggested fix as a `+` hunk.

## Motion

anime.js for SVG path drawing; `motion` for the hero word reveal (`TextReveal`) and the
sliding tab highlight (`SlidingTabs`). No scroll-triggered fade-ups on sections. Everything
respects `prefers-reduced-motion` (the demo shows its finished state).

## Components

shadcn (radix-mira base, enlarged): buttons `h-8`/`h-10`, inputs `h-9`, radius 8px for
controls and 12–16px for panels. Hand-built equivalents of motion-primitives/Watermelon
pieces live in `src/components/motion/`.

## Bans

Eyebrow and ALL-CAPS labels; middle-dot meta strings in our own copy; gradients, glow,
decorative glass; one-sided border accents on rounded boxes; cards inside cards; emoji or
Unicode glyphs as icons (use Hugeicons); monospace for UI labels.

## Accessibility and copy

Visible focus rings; dialogs and sheets trap focus and close on Esc; errors `role="alert"`,
progress `role="status"`; works from 375px (wide graphs scroll inside their panel).
Sentence case, verb-first buttons, no "please", "successfully" or exclamation marks.
