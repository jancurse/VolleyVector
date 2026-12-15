# AGENTS.md

This file provides guidance to LLM agents when working with code in this repository.

**Keep this file short.** Compliance degrades as it grows, so write each rule as short as possible while remaining unambiguous, and add an example only when a rule is complicated.

## Repository Overview

VolleyVector is a single-page React 19 + TypeScript + Vite app for building, browsing, organising, and animating volleyball tactics and drills. Boards and notes persist to a Supabase backend behind invite-only accounts; every access rule is enforced by row-level security, never by the client.

- **Content model.** One `Board` type backs everything: an ordered, non-empty list of steps over a shared set of marker identities. A one-step board is a **Position** (static). Two or more steps make a **Sequence** (animated). Boards carry free-form **tags** for filtering. **Notes** are nestable written documents (think Obsidian) whose blocks embed boards by id: a note references any boards it likes, any number of notes may reference the same board, and a board referenced by no note simply lives in All Boards. A note is a document, not a folder or a tag — boards are never "filed into" notes.
- **Access and roles.** A board or note has a **creator** label and an **access list** of grants, each a *(principal, capability)* pair: a principal is a user or a team, a capability is viewer, editor, or owner. It appears in a space's library when that space's principal holds a grant, so one board can live in several teams and a personal space at once. A team grant maps the team's roles (coach gets the grant's capability, any member at least viewer), so a global admin creates teams while a coach curates the library and a player views it read-only. One flagged team is the **Inspiration** showcase every user may browse and copy from. Lifecycle is reference-counted: "delete" detaches your grant, and a row archives only when its last grant goes. Every commit is a **revision**, giving linear history with conflict detection (no branching). A board is opened read-only by a share-token link.
- **Spine decisions to respect** (do not relitigate). Marker coordinates are normalized 0–1 over our half (the opt-in opponent half runs -1 to 0), never pixels. Marker identity is stable across all steps, so playback interpolates by identity and movement arrows derive from step-to-step deltas. One `Court` component serves both static and animated modes. The court renders as SVG, not canvas.

### Module map

- `src/boards/`: the `Board` model, pure operations, the Supabase-backed store, the playback hook, and derived arrows.
- `src/court/`: the SVG `Court`, `Marker`, and `Arrows`, the drawn-annotation layer and its gestures, the rotation zone diagram, the normalized-coordinate geometry, the role/colour palette, and pointer dragging.
- `src/editor/`: the read-only `BoardView` and the draft `BoardEditor`, plus the marker palette, the marker and annotation inspectors, the annotation toolbar, step strip, court settings, the rotation panel and board, and the description editor.
- `src/bundle/`: the portable JSON bundle format (types, serialize, parse), the export menu, the import and replace-from-JSON dialogs, and the dev-only draft preview.
- `src/print/`: the chrome-free print surface that renders a board or note as a paper handout, and a game as rotation slips.
- `src/games/`: a team's roster and games: the model, the pure rotation operations, the stores, the games list and game page, the squad picker, the rotation editor and player picker, the rotation and overview slips, and the game share link with its read-only view.
- `src/stats/`: the stats tracker: the set model (`AppData` version 2, with an optional draft) and its pure rally, entry, and export logic; the model run that finds a set's rallies, calling Google's API from the browser on the coach's own key (`draftModel.ts`); the tracker and its panels (`tracker/`); the saving engine (`sync/`); the stats page with its dashboard (`dashboard/`, plus the standalone export build), highlights (`highlights/`), and match report (`report/`); and set-file import (`import/`). The games' own set list is `src/games/GameSets.tsx`.
- `src/library/`: the browse surface, board grid, cards, and type/tag filtering.
- `src/notes/`: the note-tree model, operations, store, sidebar, the note view/editor, and the board view's appears-in backlinks. (Server-side, notes live in the legacy-named `topics` table.)
- `src/history/`: the revision list, the read-only board and note history views, the structured board/note diff, and the revision-loading hooks.
- `src/theme/` and `src/ui/`: the light/dark theme hook, and the shared Base UI + Tailwind control wrappers (buttons, inputs, and overlays) every surface renders through, plus the theme toggle.
- `src/supabase/`, `src/auth/`, `src/account/`, `src/workspace/`, `src/team/`, `src/admin/`, `src/feedback/`, `src/invites/`, `src/sharing/`: the Supabase client and row mappers, the auth gate and login, self-service password reset, the account panel and display-name setup, the active-space and team membership state, team management (roles, invite links, the player roster), admin management (teams, accounts, deleted-content recovery), the in-app feedback form (bug reports and feature requests), the invite-link flow (preview, accept, set-password), and the sharing flows (the board and note access managers, the relationship-scoped principal picker, copy-as-fork, the share-token route and read-only viewer, and sharing outside your teams by grant link or exact email).
- `src/guide/`: the in-app user guide: an overview at `/guide` and one page per topic at `/guide/<topic>`, reached from the account menu and the assistant's window, and from `GuideLink` help icons on the surfaces a topic explains. Its text lives in `guideContent.ts` and names controls by their exact labels, so a change to a label or flow it names updates it in the same change.
- `src/assistant/`: the **Ask** assistant: the top-bar button, the floating panel, the conversation hook, the page context it sends with each question, and the client for the `ask-guide` Edge Function, which answers from the guide with Claude. The function's copy of the guide (`supabase/functions/ask-guide/guide.ts`) is generated from `guideContent.ts` at deploy and is not committed.
- `src/legal/`: the user-facing Terms & Privacy notice, its public `/terms` page, and the signup acceptance-checkbox label.
- `src/routing/`: the hash-route parsing and the current route hook, the typed link builders, the title slug helpers, and the NotFound page.
- `src/shell/`: the app shell and its sidebar, icon rail, and drawer; the top bar, breadcrumb, space switcher, and account avatar menu; the top-level error boundary; and the brand mark drawn from one geometry source.
- `src/landing/`: the logged-out landing page and what it floats over the hero: the shared sign-in/sign-up auth modal, the request-access form, the rotation showcase, and the no-account `#/try` sandbox that builds a board in memory without touching Supabase. The example boards render through the app's own board surfaces, so they cannot drift.
- `src/App.tsx`: the top-level component that owns navigation and wires the stores into the shell.

See @docs/architecture.md for how these fit together and the detail behind each.

## Writing Code

- Always read the style guide (`docs/style_guide.md`) before writing substantial code.
- We use Prettier, ESLint, and the TypeScript compiler with a 120-character line length. Do not break lines manually. Run Prettier instead. Settings live in @package.json (Prettier), @eslint.config.js (ESLint), and @tsconfig.json (TypeScript).
- **Icons: use Lucide (`lucide-react`).** Base UI ships no icons. Render a Lucide component for every UI glyph (`<ChevronRight size={14} />`); never hand-draw an inline `<svg>` icon. The only exceptions are the domain art in `src/court/` (the volleyball, net, and court lines) and the app brand mark, drawn from one geometry source in `src/shell/` with the favicon and icons generated from it.
- **Keep the board-creator skill in lockstep.** Any change to the bundle format (`src/bundle/types.ts`), the board or annotation model, or the court's geometry, roles, or colours must update `.claude/skills/board-creator/` in the same change (`format.md`, `court.md`, `examples/`, `scripts/validate.mjs`), bumping `FORMAT_VERSION` when the bundle shape changes.
- **Keep the brand mark in lockstep.** A change to the brand mark or favicon edits the one geometry source (`src/shell/brandMarkGeometry.ts`), reruns `npm run generate:brand` to regenerate the static assets (favicon, maskable icon, OG card, and their PNGs), and updates `docs/brand.md`. Render `BrandMark`/`BrandLockup`, never an inline copy of the glyph, and never hand-edit a generated asset.
- **Markdown: never hard-wrap a sentence to satisfy a character count.** A single sentence stays on one line and soft-wraps in the editor. You may break lines at sentence boundaries (or other clause/logical boundaries) for clarity — one sentence per line is fine — but do not split a sentence across lines just to hit a width limit. The 120-character limit is a code rule and does not apply to Markdown prose.
- Code should be concise and readable:
    - Use comments very sparingly. Only write comments to explain a complicated block of code or an unusual line. Do not restate every single line.
    - Comments describe the current code, never what changed or what we discussed. That history belongs in git and chat, not the source.
    - Do not create more variables than needed. Use inline expressions rather than creating a variable for a one-time use (unless very complicated).
    - Do not rename variables if you modify them unless the old one is still needed.

## Writing Markdown

Read the **writing-style** skill before writing or revising any prose: Markdown docs, but also UI copy, board titles and instructions, comments, and commit and PR messages. The core rules, which always apply:

- **Every sentence carries concrete content.** Cut anything whose only job is to assert importance without conveying the substance behind the claim.
- **Be concise, with no padding.** Cut words and sentences that add length without information. Say each point once.
- **Write plain, direct sentences.** Prefer subject-verb-object and split a compound thought in two. Do not reach for an em dash where a colon or period is what you mean. Stacked em dashes, semicolons, and commas are the main tell of "AI" prose.

## Running Code

All commands run from the project root. See @docs/development.md for the full list.

- `npm run dev` starts the Vite dev server. Run it bare, never with `--port`: Vite auto-picks a free port, and a non-standard port is not in the Supabase auth redirect allow-list.
- `npm run build` type-checks and builds for production
- `npm run format`, `npm run lint`, and `npm run typecheck` format, lint, and type-check `src`/`tests`
- `npm run test` runs the test suite

Use the diagnostics skill after code changes to ensure formatting, linting, and type checking all pass. Use the react-testing skill when writing or modifying tests. Do not disable warnings (`// eslint-disable`, `// @ts-ignore`, `// @ts-expect-error`, etc.) without user permission.

## Tools

The repo enables the following Claude Code tools (binaries to install are in @docs/development.md):

- **`typescript-lsp`** — use the LSP tool for code intelligence (go-to-definition, find references, hover) instead of grepping for symbols.
- **`playwright`** — browser automation against the dev server, for verifying UI changes on screen. **The `playwright` skill is mandatory**: load it before driving the browser, and before planning or prescribing any browser check — it decides when a visual check pays off, and the default is no browser at all.
- **`frontend-design`** — invoke this skill when building or restyling UI to keep the visual language deliberate.
- **`supabase`** — two tools serve the backend:
    - The **Supabase MCP server** (read-only) for all production reads (schema, SELECTs, RLS, logs). The **Supabase CLI** for local development only (the local stack, authoring migrations, the RLS test). Migrations and Edge Functions reach production through CI on merge, never the local CLI.
    - The **`supabase` skill is mandatory**: load it before any Supabase work. That one project is production, and the local CLI never writes to it: production changes land only by merging a PR.

## Working Practices

### Behaviour

- Follow instructions exactly as stated. Do not make assumptions.
- Make minimal changes required to complete your task. Do not make any changes beyond the instructions.
- **Stay on track**: answer the question that was asked. Do not jump to implementing or summarising instead. If you lose track of the task, say so and ask rather than flailing.
- **Never silently substitute**: if you cannot complete a specific instruction (a file is missing, a tool fails), stop and say so. Do not quietly do something different and present it as the original request.
- **Flag reversals explicitly**: when you change your mind about a recommendation, say so plainly and explain why, rather than sliding into a new direction as if it were a continuation.
- Report results factually without positive spin. If errors or issues remain unresolved, state them clearly.
- **User-only steps are part of the task.** Some steps need the user (Supabase, Cloudflare, admin actions). Walk them through it with exact, ordered steps and wait. Do not work around it to do it yourself, and do not finish the code, declare done, and dump the rest on them. The task is not done until you have guided their part to completion.

### Communication

- **Be concise:** give the answer and only the context needed to act on it.
- **Answer exactly what was asked**, not what you think the user wants to hear or really means.
- **Do not pad:**
    - Do not add anything the user does not need to act on.
    - Cut anything that is not load-bearing. Before adding a sentence, ask whether the user needs it to act. If not, drop it.
    - Flag what you think is important, but do not go into detail unless asked.
- **Keep it short by default:** write at most 2-3 paragraphs unless the user asked for detail or a long report. If you think more would help, say so and ask which part they want expanded before writing it.

### Problem Solving

- Analyse the specific situation before giving advice. Do not give generic answers or troubleshooting steps.
- If you cannot find a perfect solution meeting all requirements, clearly state this. Do not present an alternative as the solution. Make clear where it falls short.
- If you are unsure what to do or have low confidence in your solution, ask for clarification instead of proposing a poor solution.

### Git and Shell

- Never commit, push or post real player or coach names, identifiable match details, video links or frames, or other personal data to GitHub. Keep real data in untracked local files. Use synthetic examples and ask if unsure whether a name is fictional.
- Do not write to GitHub (push, open, merge or close a PR, comment) unless the user asks. Read the **open-pr** skill before opening a PR.
- Before rewriting history (rebase, reset, amend), make a local backup: a backup branch or a stash.
- **Commit messages:** an imperative subject under ~70 characters, a body only when the change needs explaining, and no file lists or process narration.
- Avoid Bash command patterns that block auto-approval: a `$` anywhere in a command (treated as shell expansion regardless of quoting), or backslash-escaped spaces in paths (use double-quoted paths instead).
- **Always work on a feature branch and integrate through a squash-merged PR**, never by committing to `main` directly.
- **Plans are tracked, then removed before merge.** A plan under `./plans/` is committed on its feature branch so it stays visible in the PR for reference (it is deliberately not gitignored). Delete it in a separate commit near the end of the branch, before the squash merge, so plans never reach `main`.

## Package Management

- Use `npm`. Install with `npm install <package>` (runtime) or `npm install -D <package>` (dev tooling).
- Commit `package-lock.json`. CI runs `npm ci` against it.
