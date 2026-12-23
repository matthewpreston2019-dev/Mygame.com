# ABYSS — Deep Trivia

*Dive deeper. Answer rarer.*

ABYSS is a retro pixel-art underwater trivia game. Every question has many correct answers ("Name a country in South America"). **Keep guessing until you find a correct one before the 25-second timer runs out. The rarer your answer, the more points you score and the deeper Pip the octopus dives.** Seven questions take you from the sunlit surface down to the trench floor at 7,000 m.

Everything is free and unlimited: no energy, no daily caps, no paywalls and no premium currency. This is a standalone project and doesn't depend on anything else in this repository.

## Run it

```bash
cd abyss-game
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run build:web` | Single self-contained `dist-web/abyss.html` |
| `npm run preview` | Serve the production build |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm test` | Unit tests plus validation of the whole question database |
| `npm run db` | Database report: counts per category plus any problems |
| `npm run db -- new.json` | Validate an import file (array of question definitions) against the schema and the existing database |

## How a question works

1. Type an answer and press **Enter**.
2. **Wrong?** "Not quite! Try another answer." The input shakes and keeps focus, and the timer keeps running. Guesses are unlimited.
   - Entering the same wrong answer again is blocked ("Already tried …") and isn't counted twice.
   - A close misspelling that isn't safe to auto-accept gets a **"Did you mean …?"** button.
3. **Right?** The reveal shows:
   - your answer and the canonical answer
   - the tier, points and metres
   - every wrong guess you made
   - why the answer got that score ("ranked #7 of 9 in the curated list, roughly 3.8% of divers…")
   - any note on the answer, a fact, and the most common and rarest answers
   - a reference for the answer list
   - **CONTINUE**
4. **Time's up?** The answers and explanation are revealed. In Endless this costs a life.

## Rarity tiers

| Tier | Points | Depth | Estimated share of players |
| --- | --- | --- | --- |
| Surface | 10 | 100 m | ≥ 15% |
| Reef | 15 | 150 m | 8–15% |
| Twilight | 30 | 300 m | 4–8% |
| Rare | 60 | 600 m | 2–4% |
| Abyssal | 85 | 850 m | 0.8–2% |
| Leviathan | 100 | 1,000 m | < 0.8%, and in the rarest 30% of the list |

1 point = 10 m, so 7 Leviathans = 7,000 m. All values live in `src/engine/scoring.ts`.

**How rarity is estimated.** Each question's answers are authored from most to least common. A Zipf curve (`share ∝ 1/rank^1.15`) turns rank into an estimated share, and the share picks the tier. These are **curated estimates, not player data**, and the game says so on every reveal. `src/engine/rarity.ts` has a ready hook (`estimateShares`) that blends real answer counts into the estimate with a Dirichlet prior once frequency data exists. No such data is collected yet, and no counts are invented.

## Modes

| Mode | Rules | Ranked |
| --- | --- | --- |
| Unlimited Dive | 7 random questions, unseen ones first | ✓ |
| Daily Dive | Same 7 questions per date for everyone, one official attempt, streaks | ✓ |
| Endless | 3 lives, a timeout costs one, questions get harder; best run saved | ✓ |
| Category Dive | Pick any mix of the 31 categories | local |
| Expeditions | Into Orbit, Animal Kingdom, Football Legends, Gaming Universe, Cinema Deep, Winter Festival, Time Trench, Lab Descent | local |
| Practice | Optional timer, a REVEAL button, no XP or rankings | – |

To add an expedition, append to `EXPEDITIONS` in `src/engine/expeditions.ts`, using categories, tags or both.

**Avoiding repeats.** The profile remembers the last 1,500 questions shown, including ones from runs you quit. New runs draw only unseen questions while enough remain, then the ones seen longest ago.

## Question database

- **503 questions and about 14,300 accepted answers** across 31 categories:
  - **Places and nature:** geography, capitals, animals, marine life, nature, science, space, human body
  - **Past and belief:** history, ancient world, mythology
  - **Sport and games:** sports, football, basketball, gaming, Minecraft
  - **Screen, music and books:** entertainment, movies, TV, music, literature
  - **Everyday and modern:** food, technology, inventions, architecture, vehicles, people, internet
  - **Other:** seasonal, miscellaneous, unusual facts
- Handwritten packs are in `src/data/packs/*.ts`. Generated questions come from complete datasets in `src/data/datasets`: all 118 elements, all 50 US states, about 200 countries with capitals and continents.
- `src/data/recategorise.ts` moves older questions into the newer, finer categories without changing their ids, so saves and history still match.
- Each question can carry a `source`, shown as **"Reference:"**, and a fact. Answers can carry a note with `::` (e.g. `Burma::Now Myanmar`).

**Data limits (honest notes)**

- References name where a list can be checked, such as the IUCN Red List, Minecraft Wiki or Nobel Prize records. The build environment couldn't reach those sites, so lists were written from knowledge and are **not live-verified**. Spot-check before relying on them.
- Open-ended lists ("Name a rock band") can't be exhaustive. A real but missing answer is rejected as wrong. Uncertain entries were removed rather than guessed.
- Time-sensitive questions are bounded by date ("up to 2025", "as of 2026") so they don't silently go stale.

### Answer matching

`src/engine/normalize.ts` and `matcher.ts` handle:

- case, accents, punctuation, spacing and leading articles
- `&` and `and`; `St.` and `Saint`
- Roman numerals (`Henry VIII` = `Henry 8`)
- **UK and US spellings**: colour/color, theatre/theater, organise/organize, catalogue/catalog, defence/defense, jewellery/jewelry, aubergine/eggplant, mum/mom …
- plurals, aliases and per-question filler words
- typo tolerance with Damerau distance: 1 edit at 5+ characters, 2 at 10+. The first letter must match and the match must be unambiguous.

Each question builds a lookup map once, so a check is a few map lookups however long the list is.

### Adding questions

```ts
// src/data/packs/oceans.ts
import { pack } from './define'
export default pack('marine', 'ocean', [
  ['trenches', 'h', 'Name an ocean trench', 'Mariana; Tonga; Kermadec; Kuril–Kamchatka|Kuril; Philippine',
    { strip: ['trench'], fact: '…', source: 'GEBCO gazetteer', tags: ['deep'] }],
])
```

Register the pack in `src/data/index.ts`, then run `npm run db` and `npm test`. Both tools reject:

- duplicate ids or wording
- an answer listed twice
- two answers sharing a match key
- aliases that don't resolve to their own answer
- unknown categories

## Saves

The profile persists in `localStorage` (`abyss-profile-v1`, schema version 2). Older saves are **migrated automatically**: the five old tier names map onto the six new ones, best depth is recomputed, and XP, history, achievements and settings carry over. The same migration runs on imported save files.

## Leaderboards

- **Local boards** cover today's daily, Unlimited, Endless, each category mix and each expedition, plus personal bests. They are labelled as scores from this device only.
- **Global boards** exist only when Supabase is configured. They show real submitted scores for Daily, Unlimited and Endless. There are no fake players.

To enable them:

1. Create a Supabase project and run `supabase/schema.sql`.
2. Enable anonymous sign-ins.
3. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. The anon key is public by design; row-level security protects the data.

Scores are submitted by the client, so validate runs server-side before using them competitively.

## Audio

Everything is synthesised with Web Audio, so there are no audio files:

- sound effects
- a filtered brown-noise ocean ambience
- a results chiptune

Audio only starts after the first click or key press, to respect autoplay rules. Volume, sound, ambience and music each have a toggle in Setup.

## Architecture

```
src/
  engine/      types, normalization, matching, scoring, rarity model, RNG, selection, expeditions
  data/        datasets, question packs, recategorisation
  state/       zustand stores: game state machine, persisted profile (+ migration), navigation
  lib/         audio, achievements, progression, cosmetics, share card, online layer
  components/  pixel ocean (canvas: Pip, submarine, creatures), UI kit, game widgets
  screens/     menu, modes, game, results, daily, leaderboard, profile, settings
scripts/       build-web (single-file build), db (report / import validator)
```

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, Zustand, optional Supabase.

## Publishing (GitHub Pages)

`.github/workflows/abyss-pages.yml` tests and builds on pushes to `main` that touch `abyss-game/`. It keeps the repository's root `index.html` at the site root and serves the game from **`/abyss/`**, i.e. `https://<owner>.github.io/<repo>/abyss/`. One-time setup: **Settings → Pages → Source: GitHub Actions**.

## Install as an app

The hosted site is an installable web app (PWA). It has a manifest, home-screen icons and a service worker, so it opens full-screen with its own icon and **works offline** after the first visit. Open the `/abyss/` address, then:

- **iPhone / iPad (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** ⋮ menu → **Install app** (or *Add to Home screen*).
- **Windows / Mac / ChromeOS (Chrome or Edge):** the install icon at the right of the address bar, or menu → *Install ABYSS*.

The single-file artifact build (`npm run build:web`) doesn't register the service worker, because the artifact sandbox doesn't allow one.
