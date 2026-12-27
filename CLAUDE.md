# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a personal academic/portfolio website for Joven Paolo D. Angeles — a React + TypeScript SPA deployed to GitHub Pages at https://jovenpaoloangeles.github.io.

## Commands

```bash
npm run dev       # Start dev server at http://localhost:5173
npm run build     # Production build → ./dist/
npm run preview   # Preview production build locally
npm run lint      # Run ESLint
npm test          # Run Vitest frontend tests (About, ChatbotWidget, FullscreenViewer, GalleryTile, TechStack family, content pipeline, RecentActivities, Projects, Awards, useTheme, live pieces, and utils suites)
npm run test:edge # Run Deno edge function tests (requires Deno installed)
npm run verify    # Everything CI runs, in CI order; run before pushing
npm run thumbs:generate # After adding gallery images: builds public/thumbs and public/large
```

Deployment is automatic via GitHub Actions on push to `main` (see `.github/workflows/deploy.yml`).

## Architecture

### Tab-Based Navigation

`App.tsx` drives the entire layout with 9 tab sections (`#about`, `#experience`, `#research`, `#recent-activities`, `#tech-stack`, `#projects`, `#creative-coding`, `#photography`, `#awards`). URL hash and active tab are kept in sync bidirectionally. Keyboard navigation (arrow keys, Home, End) is wired via ARIA `tablist`/`tabpanel`.

### Content Layer

Content is split between:
- **`src/content/`** — JSON files for data-heavy sections (`activities.json` for the timeline, `research.json` for publications/conferences). Loaded via Promise-based utilities in `src/lib/content.ts`.
- **Typed data files** — `about.ts`, `projects.ts`, `awards.ts` and `galleries.ts` in `src/content/` hold the data for the About, Projects, Awards, Photography and Creative Coding tabs. TechStack data lives in `src/content/techstack/` (`data.ts`, `icons.ts`, `links.ts` with an `index.ts` barrel); `TechStack.tsx` only composes views.

TypeScript interfaces for content shapes live in `src/components/types.ts` and `src/lib/content.ts`.

### About Tab

The words live in `src/content/about.ts`; the chat reads them too. Change `ABOUT_NOW.updated` whenever its list changes. `HomeLab.tsx` draws the home lab as a house cut open, from `ABOUT_HOME_LAB`. In the sidebar, the email address is three links on purpose (Instagram, GitHub, email): the owner's idea, keep it. `Header.tsx` exports two cards: `Header` and `Background` (interests, education). On phones `Background` comes after the tabs, so visitors reach the tabs sooner. Links to other tabs call `showTab()` (`src/lib/show-tab.ts`).

### Research Tab

`Research.tsx` leads with the thesis question, then publications and talks, from `research.json`. The owner hid the unpublished manuscripts for now (`publications.hidden`); ask before showing them again. He wants the journal article shown but not highlighted, since he is not its first author. Awards on talks and paper numbers come from the CV. The "First author" filter reads the author list; it does not say who presented.

### Experience Tab

`Experience.tsx` holds jobs and certifications (also from `research.json`) and is second in the tab order, because the owner wants recruiters to find it. Neighboring jobs with the same organization and project share one heading. Certificate numbers are shown on purpose.

### Gallery Images

Originals sit in `public/photography` and `public/creative_coding`, but the site never loads them: `imageVariant()` (`src/lib/images.ts`) maps to `thumbs/` (720px, tiles) and `large/` (2000px, viewer). `FullscreenViewer` is a native `<dialog>`; keep it mounted while closed so focus returns to the tile. While open it holds one extra history entry, so Back closes it instead of leaving the tab. Tiles load one picture ahead of their slideshow, not the whole gallery. Tile captions are hover/focus-only by the owner's choice. Creative Coding tiles (`preview`) step through their pictures once on hover, or on touch screens when they come into view; only then do they load the whole gallery.

### Projects Tab

`projects.ts` groups projects into Work and Personal (`PROJECT_GROUPS`). A project's `role` is optional: leave it out until the owner has said what he did. Pictures are 960x600 WebP screenshots in `public/projects`, or logos shown whole on white. The chat reads the same data, so run `npm run chat:knowledge` after a change.

### Live Pieces

Creative Coding tiles with a `sketch` get a Play button. `LiveSketch.tsx` is the dialog; each piece in `src/components/sketches/` downloads when first played. Only the owner's own work goes on this page: pieces adapted from tutorials or other people's code were removed at his request.
- `stage.ts`: `useGpu()` and `startLoop()`, which draws only while the visitor does something. Faces and Hot Spots use WebGPU and fall back to a 2D canvas; keep both working. Headless Chromium with a software adapter (`--enable-unsafe-webgpu --use-webgpu-adapter=swiftshader --enable-features=Vulkan`) loses the device as soon as it draws to a canvas, so a screenshot shows the fallback and proves nothing about WebGPU. To test the shaders there, replace `GPUCanvasContext.getCurrentTexture` with an offscreen texture and read its pixels back.
- **Faces**: `public/sketches/faces.json` is built by `scripts/build-faces.mjs`. A person looked at every drawing; do the same before adding more. The CC BY credit must stay.
- **Hot Spots** (`src/lib/sers.ts`): a real quasi-static solution for coupled gold shapes, checked in the tests against perfect metal and a separate boundary-element code. The shader repeats `unwrap()` and `fieldAt()`; change them together.
- **Glass Brain** (`src/lib/brain.ts`): runs DoodleNet (Yining Shi, credited on the page) in plain code, checked in the tests against the original. `scripts/build-brain.mjs` builds `public/sketches/brain.*`. It follows the site's colors in light and dark mode (`FOLLOWS_THEME`); the other pieces are always dark, by a `dark` class on the dialog. Camera pictures must never leave the device.
- **Loom** (`src/lib/loom.ts`): never add real Cordillera designs.
- **Grains** (`src/lib/grains.ts`): grains are cells of a weighted Voronoi diagram, so walls stay straight. Heating sets each area by von Neumann's rule (neighbors minus six); `goal` keeps small errors from adding up.

### Dotted Background

`StippleBackground.tsx` draws moving dotted hills on a fixed canvas behind the page; the math is in `src/lib/terrain.ts`. It rests 4 seconds after the last cursor movement, tab change or click on the background and is a still picture under reduced motion. Dots darken near the cursor only outside the cards. Card opacity and the text halo are the `.see-through` rules in `index.css`.

### Find the Peak Game

`GameCard.tsx`, in the About tab, opens `PeakGame.tsx` (loaded only when opened): a four-step lesson (`PeakLesson.tsx`) and the race, both drawn by `PeakChart.tsx`. The curve, Gaussian process and expected improvement are pure functions in `src/lib/peak-game.ts`. The algorithm gets a `test(setting)` function, never the curve, and its kernel settings are fixed; keep both true so the contest stays fair.

### Component Structure

- `src/components/ui/` — shadcn-ui primitives (Button, Card, Badge, Input, Accordion, etc.)
- `src/components/` — Feature components, one per portfolio section
- `src/lib/utils.ts` — `cn()` helper for Tailwind class merging (`clsx` + `tailwind-merge`)

### TechStack Graph

The force-directed graph uses D3.js with a persistent simulation architecture. Configuration is centralized in `techstack-graph-config.ts`. The simulation persists across resizes via imperative updates (no teardown/rebuild). D3 owns the SVG; React owns the popover and zoom buttons.

Key implementation details:
- **Persistent simulation**: Created once in `useEffect`, updated imperatively on resize
- **Selection**: React state `selectedId` (mirrored in `selectedIdRef` for d3 handlers), written only by `setSelection()`. Invariant: the selected node is pinned (`fx/fy`); the center is always pinned
- **Popover**: React `<Popover role="dialog">` absolutely positioned over the SVG. `placePopover()` (config file, unit-tested) computes placement in unzoomed viewport coords; the tick/zoom handlers reposition it via `positionPopoverRef`, no polling
- **Drag gesture**: `idle → pressed → dragging` union; only a real drag (≥ `CLICK_THRESHOLD`) reheats the simulation, so clicks don't jitter the graph
- **Zoom**: Ctrl/⌘+wheel, pinch, two-finger touch, or the +/− buttons. A plain wheel / one-finger swipe scrolls the page (`touch-action: pan-y`)
- **Semantic zooming**: tools hide below `showOnlyDomains`; tool labels show at ≥ `showToolLabels`, counter-scaled via the `--ts-k` CSS var to a constant on-screen size
- **Accessibility**: nodes are focusable buttons with `aria-label` + `<title>`; Enter/Space selects, Escape closes
- **Reduced motion**: `reheat()` runs the simulation to rest synchronously under `prefers-reduced-motion`
- **Entrance**: each node's drawing sits in an inner `.ts-body` group, which the entrance animates; the simulation moves the outer node
- **Spotlight**: gold `.ts-flow` lines run from the selected node to its neighbors, over the plain links. Dimming is CSS-based opacity transitions on `.ts-node.dimmed` and `.ts-link.dimmed`

### AI Chatbot

`ChatbotWidget.tsx` sends messages to a Supabase Edge Function (`supabase/functions/gemini-chat/`) which proxies to Gemini. The endpoint lives only in `src/lib/chat-config.ts`. The panel never opens by itself. No API key is stored client-side. Chat history persists in `localStorage`. The rate limit (5 messages / 15 min per IP) lives in Postgres: `take_chat_hit()` in `supabase/migrations/`, with an in-memory fallback if the database fails. There is no retrieval step: the whole site plus the CV (about 48,000 characters) goes with every message. `knowledge.ts` is generated from `src/content/` by `npm run chat:knowledge` (CI fails if it is stale); `cv.ts` is edited by hand together with `public/Angeles_CV.pdf`. Redeploy the function after either changes. Replies may end with `[[card:id]]` markers, which `ChatCards.tsx` draws from `src/content/chat-cards.ts`; the model picks an id and never supplies card text. Common questions get an instant prepared answer from `src/content/chat-answers.ts` without calling the AI; keep it in step with the About text and roles. Follow-up buttons are picked by `src/lib/chat-followups.ts`, not by the AI; `chat-allowance.ts` counts messages in the browser and must match `RATE_MAX` in the function. "Message him" (`ChatContactForm.tsx`) posts to the same function with `?contact=1`, which has its own rate limit. Replies that end with `[[unanswered]]` offer that form, and the function saves the question. Both land in the `chat_inbox` table (deleted after 90 days, 100 of each kind a day at most), which `~/bin/portfolio_inbox.py` on the homeserver reads with its own token and sends to ntfy. The only secret in the function is `GEMINI_API_KEY`. The model name is in `index.ts`; Google retires these, so check its deprecations page if replies fail. Free Supabase projects pause without database activity, so a homeserver cron job calls `keepalive()` every 4 hours.

Edge function is split into `handler.ts` (exported `createHandler(config)` factory, fully testable) and `index.ts` (thin Deno.serve wrapper). Tests live in `handler_test.ts` and run with `deno task test`.

### UI State

Multi-step UI state is modelled as a single discriminated union, never as parallel booleans/nullables. Each one has a diagram comment at its definition:
- `ChatStatus` in `ChatbotWidget.tsx` — `idle → sending → streaming → idle | error`
- `ViewerState` in `FullscreenViewer.tsx` — `null` (closed) or `{ title, images, index }`
- `AsyncState<T>` / `useAsync` in `src/hooks/useAsync.ts` — `loading → success(data) | error` for content loaders
- `TABS` in `App.tsx` — tab states (with their `Panel`) and transitions, typed as `TabValue`
- `Game` in `PeakGame.tsx` — `guessing → stepping ⇄ autoplay → guessing`
- `Lesson` in `PeakLesson.tsx` — `prior → update ⇄ band ⇄ next`
- `View` in `Portrait.tsx` — `waiting → entrance → photo ⇄ lines`
- `Gesture` and the selection machine in `TechStackGraph.tsx` — see the TechStack Graph section

### Styling

- Tailwind CSS with CSS variable–based theming (HSL values in `index.css` under `:root` / `.dark`)
- Dark mode via `class` strategy on `<html>`
- Path alias `@` maps to `./src` (configured in both `vite.config.ts` and `tsconfig.app.json`)
- shadcn-style ui primitives are styled with Tailwind classes composed via `cn()`

### Icons

Interface icons are Phosphor, Regular weight. Import them from `src/components/icons.ts`, never from the package's index, which pulls in every icon. Classes such as `act-drop` (`index.css`) make an icon move when its button, link or `.act-host` is hovered; the icon must be a direct child.

Tech logos are local files in `public/icons/`: `local()` for one file, `ink()` for a one-color logo with a light and a `-dark` file (black logos vanish on dark cards), and `mono()` text as the fallback. A test fails if a referenced file is missing.

### Motion

Rules the owner agreed to: nothing loops or keeps moving for more than about 5 seconds unless the visitor causes it, everything respects reduced motion, and the resting state is the plain style. `MotionConfig reducedMotion="user"` in `App.tsx` covers framer-motion; CSS animations sit in one `prefers-reduced-motion: no-preference` block at the end of `index.css`; `element.animate()` calls check `reducedMotion()` (`src/lib/motion.ts`). Gold (`--gold`, the favicon's dot) marks the one thing to look at in an animation.
- `RecipeSearch.tsx` (Research) is an illustration, not his data; keep the caption saying so.
- The theme button wipes with a view transition, tab changes and clicks on the background send a ripple through the hills, and `Fold.tsx` is a `<details>` that eases.
- `FullscreenViewer` grows from the tile passed in `from` and shrinks back onto it if the picture is unchanged, so galleries pause while it is open.
- `Portrait.tsx` shows his photo and the portrait he coded from it: lines that wave more often where the photo is darker. `scripts/build-portrait.mjs` draws them from the photo, with wave lengths measured from his original artwork (`profileart.png`, which the site no longer loads because it stops short of the circle's top and bottom), and `src/lib/portrait.ts` winds them up from flat. Keep that technique: it is his, and it stands for his creative coding.
- He turned down an animated career path, a halftone portrait and a slow drift on photos.

### SEO

`index.html` contains Schema.org `Person` structured data and Open Graph meta tags. A `<noscript>` block summarises the site for readers without JavaScript; there is also `public/robots.txt` + `public/sitemap.xml`.
