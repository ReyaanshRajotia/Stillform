# Stillform — Complete UI Brief

> Hand this document to a UI/UX generator (Figma AI, v0, Framer, Uizard, a design-system
> model, or a human designer). It describes the product, its visual language, every screen,
> every component, the content it displays, and the rules the interface must never break.

---

## 0. One-paragraph prompt (paste this first)

Stillform is a calm, editorial mobile stretching and mobility app for iOS and Android. It
guides short, timer-led sessions composed from a shared library of 85 illustrated movements,
plus three 30-day yoga programs. The visual language is a warm beige "paper" room with
botanical sage-green accents, dark moss ink text, thin hairline rules, soft cards with almost
no shadow, generous whitespace, Instrument Serif display headings paired with DM Sans body
text, and hand-drawn 24px linework icons. There are no gradients, no glassmorphism, no neon,
no gamification, no streak counters, no account, no social feed, and no celebratory confetti.
Every screen is a quiet editorial page: a short overline, a large serif title, one lede
sentence, then a vertical stack of cards, lists and framed body illustrations. The app is
portrait-only, light-mode-only, fully offline, and designed to be readable at 200% Dynamic
Type.

---

## 1. Product overview

| Item | Detail |
| --- | --- |
| Name | Stillform |
| Platform | React Native + Expo (SDK 57), Expo Router, iOS/Android phone + tablet |
| Orientation | Portrait only |
| Theme | Light only (`userInterfaceStyle: light`) |
| Canvas color | `#F4F0E7` warm beige |
| Positioning | "Calm, precise, quietly premium — beige paper and botanical greens, original motion studies, offline by default." |
| Core promise | Short, guided, timer-led sessions for recovery, relaxation and range of motion; two taps from opening the app to a running session |
| Account | None. No sign-in, no cloud, no analytics SDK. All history stored locally in SQLite. |
| Connectivity | Fully offline; catalog is bundled |
| Health stance | General movement guidance only. Never diagnoses, treats, or claims permanent change. Safety copy is non-negotiable. |
| Monetization | None in the UI (no paywall, no upsell, no pro badge) |

### What the app does

1. **Today** — greets the user, offers an enrolled yoga day, a resumable interrupted session,
   seven "what does the body need?" intents, a suggested session, and three more sessions.
2. **Sessions** — ten curated sessions, filterable by focus category and length, plus the Yoga
   entry point.
3. **Mobility** — searchable library of all 85 movements with filters for holds / moving / mixed.
4. **Progress** — weekly minutes, completed sessions, body-area mix bars, recent history.
5. **Profile** — session guidance toggles, motion preference, safety disclosure, content stats,
   delete history, developer pose galleries.
6. **Session detail** — hero illustration, duration tiles, intensity/equipment pills, cautions,
   movement list, one Begin button.
7. **Player** — animated pose stage, circular countdown dial, large pause control, back/skip,
   +15s, end, written cues, next-up card, background notification, resume after relaunch.
8. **Movement detail** — full-bleed-ish pose plate, setup steps, sensation, avoid, modify,
   cautions, sessions it appears in.
9. **Yoga** — three 30-day programs, program overview with 30-day calendar, day detail with
   base/repeat/recovery/advance variants, asana library, post-session check-in.

---

## 2. Brand and art direction

### 2.1 Mood words

Warm paper, quiet room, botanical, editorial, sober luxury, anatomical study, precise,
unhurried, tactile, restrained, honest, non-clinical, non-competitive.

Avoid: gym/fitness energy, sports-tech dark mode, neon gradients, glass cards, 3D blobs,
gamified rings, badges, emoji, stock-photo people, generic stick figures.

### 2.2 Color system

Use the **semantic** names in UI work; the ramps exist so artwork and quiet states stay
consistent.

#### Warm paper ramp (the room)

| Token | Hex | Use |
| --- | --- | --- |
| paper 0 | `#FDFBF6` | Raised surface, player sheet, modal |
| paper 1 | `#FCFAF5` | Card surface, secondary button fill |
| paper 2 | `#F8F4EB` | Illustration backplate, soft highlight |
| paper 3 | `#F4F0E7` | **App canvas / screen background** |
| paper 4 | `#EEE8DB` | Sunken wells, illustration plate |
| paper 5 | `#E8E2D4` | Muted surface, stat tile, inactive progress |
| paper 6 | `#DFD8C7` | Body shade |
| paper 7 | `#D6D0C2` | Hairline divider / border |
| paper 8 | `#C4BCA9` | Strong border, disabled fill, paused track |
| paper 9 | `#A99F8B` | Quiet illustration ground |
| paper 10 | `#8A8171` | Deep paper tone |

#### Sage ramp (primary botanical accent)

| Token | Hex | Use |
| --- | --- | --- |
| sage 0 | `#F2F5F0` | Washed background |
| sage 1 | `#E5EDE1` | Soft selection fill |
| sage 2 | `#DDE6D8` | Pale selection fill, badge background |
| sage 3 | `#CBDAC5` | Soft accent |
| sage 4 | `#B0C4AC` | Transitioning state |
| sage 5 | `#93AC92` | Chart step |
| sage 6 | `#78927A` | Accent / active state |
| sage 7 | `#5F7A64` | Selected border, accent-soft text |
| sage 8 | `#4A6650` | Completed state |
| sage 9 | `#395342` | **Primary action fill**, inverse surface |
| sage 10 | `#2C4133` | Primary pressed |
| sage 11 | `#1F2E24` | Deepest green |

#### Ink (text and linework)

| Token | Hex | Use |
| --- | --- | --- |
| ink 3 | `#8C948A` | Faint text, placeholder, inactive tab |
| ink 5 | `#687168` | Secondary/muted text, captions |
| ink 7 | `#3D4941` | Body on soft surfaces |
| ink 9 | `#26322A` | **Primary text** |
| ink 10 | `#1A231D` | Display headlines |

#### Spruce (secondary botanical)

`#E4EAE4`, `#CFD9CF`, `#AFBEAE`, `#8C9E8B`, `#6E816D`, `#546554`, `#3F4C3F` — quiet chips,
right-side markers, far-limb linework.

#### Clay (caution only — never alarming)

| Token | Hex | Use |
| --- | --- | --- |
| clay 1 | `#F3E4DA` | Caution background |
| clay 3 | `#D3A88F` | Caution border |
| clay 4 | `#C08D6F` | Preparation state, path hint |
| clay 5 | `#B7795E` | **Caution text / warmClay** |
| clay 6 | `#9C6047` | Deep caution text |
| clay 7 | `#7E4C38` | Darkest clay |

#### Semantic mapping (use these names)

- Backgrounds: `canvas` paper3, `surface` paper1, `raised` paper0, `muted` paper5,
  `sunken` paper4, `inverse` sage9, `selected` sage2, `selectedSoft` sage1, `caution` clay1.
- Text: `primary` ink9, `secondary` ink5, `tertiary` ink3, `display` ink10,
  `onAccent` paper1, `accent` sage9, `accentSoft` sage7, `caution` clay6, `inverse` paper1.
- Borders: `subtle` paper7, `strong` paper8, `accent` sage6, `selected` sage7,
  `caution` clay3, `focus` sage8.
- Actions: `primary` sage9, `primaryPressed` sage10, `primaryDisabled` paper8,
  `secondary` paper1, `secondaryBorder` paper8, ghost transparent.
- Player states: running sage6 / runningSoft sage1; paused paper8 / paper5 / ink7;
  transitioning sage4 / sage0; preparing clay4 / clay1; completed sage8.
- Sides: left sage7 on sage1, right spruce5 on spruce1.
- Chart bars: sage9 → sage4, ordered, never a heat scale.

**Color rules**

- No gradients anywhere. Ever.
- No pure black `#000` and no pure white `#FFF`.
- Caution uses clay, not red. Nothing in the app is an error state except a missing record.
- Color never carries meaning alone: selections get a `✓`, day cells get a symbol, sides get
  words, phases get labels.
- Shadows are warm-tinted and barely visible: card `rgba(38,50,42,0.05)` radius 18, y 6,
  elevation 2; raised radius 24, y 10, elevation 5; sheet radius 32, y −6, elevation 8.

### 2.3 Typography

Two families, loaded from Google Fonts:

- **Instrument Serif 400 Regular** (and Italic) — display/editorial.
- **DM Sans** 300 / 400 / 500 / 600 / 700 — UI and body.

| Token | Family / weight | Size / line | Notes |
| --- | --- | --- | --- |
| `displayXL` | Instrument Serif 400 | 40 / 44, tracking −0.4 | Greetings, session/movement hero titles |
| `displayL` | Instrument Serif 400 | 32 / 37, tracking −0.3 | Screen titles, yoga titles |
| `display` | Instrument Serif 400 | 27 / 32 | Card titles, resume title |
| `displayS` | Instrument Serif 400 | 22 / 27 | Sheet titles |
| `timerXL` | Instrument Serif 400 | 76 / 82, tracking −1, tabular-nums | Player countdown |
| `timerL` | Instrument Serif 400 | 52 / 58, tabular-nums | Alternate timer |
| `title` | DM Sans 600 | 19 / 25 | Section/item titles |
| `titleS` | DM Sans 500 | 16 / 22 | Row titles, dial label |
| `body` | DM Sans 400 | 16 / 25 | Paragraphs |
| `bodyS` | DM Sans 400 | 15 / 23 | Card copy, descriptions, cue text |
| `label` | DM Sans 500 | 15 / 20 | Buttons |
| `labelS` | DM Sans 400 | 13 / 18 ink5 | Chips, trailing values, captions |
| `overline` | DM Sans 500 | 12 / 16, tracking 1.2, uppercase, ink5 | Section eyebrows, metadata headers |
| `caption` | DM Sans 400 | 12 / 16, ink5 | Footnotes, hints, meta |

**Type rules**

- Display type always sits in deep ink (`ink10`), never green.
- Body copy is `16/25` minimum on screens; never go below 15px for reading text.
- Overlines are the only uppercase text. No all-caps buttons.
- Numerals in the timer use tabular figures so they do not jitter.
- Dynamic Type stays on. Do not cap body/heading scaling; only fixed ornaments may clamp.
- Keep editorial line lengths readable: max content width 560 on tablets.

### 2.4 Spacing, radius, layout

- 4px spacing scale: 0, 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 64, 80.
- Screen horizontal padding: **20**.
- Card padding: **20** default; compact rows use 16.
- Radius: 8 xsmall, 12 small, 18 card, 24 large, 28 sheet, 999 pill, 9999 circle.
- Tab bar height ~56 + safe area; label 10.5px DM Sans Medium, tracking 0.3.
- Minimum touch target **44×44**; primary player control **72×72**.
- Hairline: 1px.
- Screen scroll bottom padding: safe area + 48.
- Tablet: content max width 560, centered by the screen scaffold.

### 2.5 Motion

- Screen entrances: `FadeInDown` 380ms, staggered 45ms per index (cap at 9).
- Player pose change: `FadeIn` 420ms; never cut.
- Timer ring: one linear 850ms tween per visible second; UI updates at 8fps, never a 60fps
  render loop.
- Illustration holds: a barely-there breath pulse, 5.6s, scale 1.2%.
- Dynamic movements: 6.4s readable loop, never faster than 3s or slower than 8s.
- Page transitions: stack uses `fade`; drill-downs `slide_from_right`; check-in and dev
  galleries `slide_from_bottom`; player `fade` with gestures disabled.
- Reduce Motion: all loops become a still final keyframe; chrome entrances disappear.
  Nothing is lost functionally.
- The only celebratory motion is none. Completion is a quiet summary.

### 2.6 Iconography

- Custom SVGs on a 24×24 grid, single 1.6 stroke, round caps/joins; fills for play/pause.
- Icons: Today (sun over horizon), Sessions (three stacked interval bars), Mobility (body
  folding to floor), Progress (gentle ascending line with two dots), Profile (person), Leaf
  (brand mark), Chevron, Back arrow, Play, Pause, SkipBack, SkipForward, Plus-in-circle, Close,
  Clock, Check.
- Tab icons change stroke weight (1.5 → 2) when active in addition to color.
- No icon fonts, no generic fitness glyphs, no emoji.

---

## 3. Information architecture and navigation

### 3.1 Root stack

```
/(tabs)                         → tab shell, no header
/session/[sessionId]            → session overview        slide_from_right
/exercise/[exerciseId]          → movement detail         slide_from_right
/player/[runId]                 → active player           fade, gestures disabled
/yoga                           → program list            slide_from_right
/yoga/[programId]               → program overview        slide_from_right
/yoga/[programId]/day/[n]       → day detail              slide_from_right
/yoga/[programId]/asanas        → asana library           slide_from_right
/yoga/feedback/[runId]          → post-session check-in   slide_from_bottom
/dev/poses, /dev/yoga           → internal review only    slide_from_bottom
```

### 3.2 Bottom tabs (always 5, labels always visible)

1. **Today** — `index`
2. **Sessions** — `sessions`
3. **Mobility** — `mobility`
4. **Progress** — `progress`
5. **Profile** — `profile`

Tab bar: `surface` background, 1px `line` top border, 8px top padding, active `sageDeep`,
inactive `inkFaint`, labels visible (never icon-only).

### 3.3 Navigational rules

- Every pushed screen starts with a quiet `← Back` row (18px icon + 13px sage word, 44pt hit
  area), then an overline, then a large serif title.
- Two taps to a running session from Today: intent → session overview → Begin.
- Never trap the user: modals always have "Not now" / "Keep going".
- The player has no visible tab bar.
- Yoga is part of Sessions, not a sixth tab.
- Developer galleries live under Profile → Developer and must not appear in marketing flows.

---

## 4. Screen-by-screen specification

Use these as the source of truth for composition, order, copy and states. All screens sit on
`canvas` (#F4F0E7), scroll vertically, and use the 20px gutter.

### 4.1 Today (`/(tabs)/index`)

**Header block**

- Overline: today's date, e.g. `THU DEC 10 2026` (system `toDateString`, uppercased by style).
- Title (`displayXL`): time-aware greeting — `Still awake.` (<5), `Good morning.` (<12),
  `Good afternoon.` (<18), `Good evening.`
- Lede (`bodyS`, inkMuted): last practised label (e.g. `Last practised yesterday`) or
  `Choose what the body needs right now.`
- Right side of overline row: Leaf brand icon, 26px.

**Sections, in order**

1. **Your program** (only when enrolled in yoga)
   - SectionHeading: title `Your program`, action `Day N of 30`.
   - Card: program name overline, `Day N` display title, recommendation explanation in bodyS,
     primary button `Continue Day N` with hint = variant (`base practice`, `repeat, supported`,
     `review & recovery`, `advance variation`).
2. **Continue** (only when an interrupted run exists)
   - SectionHeading `Continue`.
   - Resume card: horizontal row — 86px pose plate on the left, right column with
     `IN PROGRESS` overline, session title in `display`, `{interval label} · {n}s remaining`,
     primary `Resume` button.
3. **What does the body need?**
   - Seven ListRows, each: 54px plain pose thumbnail (no plate), title = intent label,
     caption = intent blurb, trailing = human duration (`10 min 15 sec`), chevron.
   - Intents, in order, each mapped to a session:
     - `Just woke up` — "Loosen the back, hips and shoulders before the day." → Morning Unlock
     - `Before bed` — "Release the lower body and downshift." → Night Reset
     - `After a run` — "Calves, quads, glutes, hamstrings, side body." → Cool Down After a Run
     - `Open hips` — "The full lower-body restoration." → Legs Recovery
     - `Move better` — "Controlled whole-body range of motion." → Daily Mobility Flow
     - `After a desk day` — "Neck, shoulders, chest and upper back." → Upper Body Unwind
     - `Spine care` — "Flexion, extension, rotation and control." → Spine Agility
4. **Suggested now** — SectionHeading action `Built for the hour`. One full SessionCard for
   Morning Unlock.
5. **Also worth doing** — up to three SessionCards (Night Reset, Posture & Decompression,
   Cool Down After a Run).
6. Footer: secondary button `Browse all sessions`; caption
   `Everything here works without a network connection.`

**Empty states:** if nothing is enrolled or resumable, the screen is simply shorter — no holes,
no placeholders, no "no data" banners.

### 4.2 Sessions (`/(tabs)/sessions`)

- Header: overline `10 sessions`, title `Sessions`, lede
  "Each session is composed from one shared movement library. Nothing is needed beyond a wall,
  a chair and the floor."
- **Yoga section**: SectionHeading `Yoga`, action `3 programs`. Card with bodyS:
  "Three 30-day programs that build on each other: foundations, hips and spine, and balance.
  One variable moves at a time and nothing unlocks because a date arrived." Primary button
  `Open Yoga`, hint = `In progress: {title}` or `Foundations · Mobility · Balance`.
- **Focus**: chips — `All` then the 8 categories with counts as trailing (`Evening · 2`):
  Evening, Recovery, Legs, Hips, Spine, Full body, Dynamic mobility, Beginner friendly.
- **Length**: chips — `Any length`, `Under 8 min`, `8–12 min`, `Over 12 min`.
- Results heading: `N sessions`.
- Vertical stack of SessionCards, each footnote
  `{wall clock} start to finish`.
- Empty result: "Nothing matches that combination yet. Try a wider length."

### 4.3 Mobility (`/(tabs)/mobility`)

- Header: overline `85 movements`, title `Mobility`, lede
  "Every movement in the library, with setup, sensation, modification and its own illustration."
- Search field: pill, 44pt min height, surface fill, hairline border, placeholder
  `Search movements or body areas`, inkFaint placeholder.
- Chips: `All movement`, `Holds`, `Moving`, `Mixed`.
- Results heading `N movements`, action `for “query”` when searching.
- Rows: 58px plain pose, title, caption `{position} · {areas}`, optional trailing
  `{n} setup steps`, chevron, hairline divider between rows.
- Empty: "Nothing matches that yet. Try a body area like “hips” or a shape like “pigeon”."

### 4.4 Progress (`/(tabs)/progress`)

- Header: overline `All time`, title `Progress`, lede = last practised label.
- **This week**: three StatTiles in a row — `{n} min` / `Moved`, `{n}` / `Session(s)`,
  `{n}` / `Completed`. Caption below: `{total human} practised all time. Stored on this device
  only.`
- **Where the work went**: Card with up to six horizontal bars. Each row: 96px label
  (Hips, Spine, Hamstrings, Quads, Glutes, Hip flexors, Inner thighs, Calves, Shoulders,
  Upper back, Side body, Breath), 6px tall track (`surfaceMuted`, pill), sage fill percentage,
  trailing `{n}m`.
- **Recent**: Card of up to 8 ListRows. Title = session id with hyphens → spaces; caption =
  date · `{completed}/{total} positions` · `felt {mood}`; trailing = actual duration.
- Footer divider and caption: "No streaks, no scores. Consistency is judged by you, not by the
  app."
- Loading state: header only, lede `Your history stays on this device.`

### 4.5 Profile (`/(tabs)/profile`)

- Header: overline `Preferences`, title `Profile`, lede
  "Preferences are stored on this device. There is no account and nothing to sign into."
- **Guidance during a session**: Card with four switch rows (label + hint):
  - Keep the screen awake — "Prevents the display sleeping while a session runs."
  - Haptics — "A discreet tap at transitions, side changes and completion."
  - Voice cues — "Spoken announcements at transitions. Off by default."
  - Spoken countdown — "Speaks the seconds remaining. Screen reader users usually prefer this
    off."
- **Motion**: Card with explanatory bodyS and three chips: `System`, `Always static`,
  `Always animate`; selected chip gets a check mark and sagePale fill.
- **Safety**: Card listing the four disclosure lines, divider, caption
  "Stillform offers general movement guidance, not medical advice, and never claims to
  diagnose, treat, or permanently change your body."
- **Content**: Card with meta rows — Sessions 10, Movements 85, Original illustrations 85,
  Works offline pill `Always`.
- **Your data**: Card with bodyS about local history; secondary `Delete all history`, ghost
  `Open privacy policy`; success note `All local history deleted.` in sage.
- **Developer**: Card with ghost buttons `Open pose gallery`, `Open Yoga review`.

### 4.6 Session overview (`/session/[sessionId]`)

Order:

1. Back row.
2. Overline: `For {intent}` if arrived from an intent, else `{n} positions`.
3. Title `displayXL` = session title.
4. Category line bodyS muted, e.g. `Spine · Full body · Beginner friendly`.
5. Hero `PoseStage`: opening movement, width min(screen−40, 300), animated, badge = opening
   movement label.
6. Two StatTiles: active duration / `Of movement`; wall clock / `Start to finish`.
7. Pill row: intensity (`gentle`/`moderate`), mode (`static`/`dynamic`/`mixed`),
   equipment (`No equipment` or `Wall · Chair`).
8. Caption: `Includes {prep} of preparation and {transition} of transitions.`
9. Primary CTA: `Begin {title}` with hint `{wall clock} including transitions`; caption
   `Works offline. You can pause, skip, go back, add 15 seconds or end at any point.`
   If visuals are unapproved: replace CTA with a flat card titled `Not yet startable` and a
   sentence naming the blocked movements.
10. **Worth knowing** (only if contraindications): flat card with clay label + detail per
    caution.
11. **Positions**: SectionHeading action `{n} movements`; flat card of ExerciseRows with
    trailing `{seconds}s` or `{n} sets · {seconds}s each`, chevron.
12. Safety bottom sheet when acknowledgement is required.

**Safety sheet** (bottom sheet, 88% max height, backdrop `rgba(38,50,42,0.32)`):

- Overline `Before {session}`; `displayS` title "Move within your range"; disclosure lines;
  divider; `In this session` contraindication blocks; divider; `Cautions`; divider; footnote
  "You can leave a position at any time. Slow is the point."
- Actions: primary `I understand, begin` (full width), ghost `Not now`.

### 4.7 Movement detail (`/exercise/[exerciseId]`)

1. Back row.
2. Overline = position (`seated`, `supine`, `kneeling`, …).
3. Title `displayXL` = movement title.
4. Pills: mode, body areas joined by ` · `, equipment or `No equipment`.
5. Hero pose plate, width min(screen−40, 320), animated.
6. Two StatTiles: default hold duration / `Default hold`; setup count / `Setup step(s)`.
7. **The movement** (sunken card): `VISUAL DESCRIPTION` overline + alt text; divider;
   `WHAT THE MOTION TEACHES` + motion note.
8. **Set up**: numbered steps, number in sageDeep 13px, text bodyS.
9. **What it should feel like**: sensation cue, then optional breath cue and cadence.
10. **Avoid**: each line clay; divider; `MODIFY` overline + modification in clay.
11. **Cautions** (when present): informational in muted, caution in clay.
12. **Appears in**: rows with 44px muted pose, session title, caption
    `{duration} of this movement`, chevron.
13. Footnote: `Default hold: {duration}. Sessions may set a different duration for this
    movement.`

### 4.8 Player (`/player/[runId]`)

A single vertical column, 20px gutters, gap 16. Not a dashboard; a quiet instrument.

1. Header: overline `{session title} · {i} of {n}`; caption either
   `Paused — the timer is holding your place.` or `{Xm Ys} held so far`.
2. Pose stage: width min(screen−40, 296), animated, 4:5 plate. Badge only when not running:
   `Get into position`, `Next position`, `Paused`, etc. Caption under plate = sensation cue
   while running/paused. Corner top-right = `{i} / {n}`.
3. **TimerDial**, 244px circle centered:
   - Outer ring track `surfaceMuted`, 3.5px.
   - Inner hairline ring at radius −10, `line` at 70% opacity.
   - Progress arc `sageDeep` (paused: `lineStrong`), round cap, starts at 12 o'clock.
   - Center stack: phase overline (`READY`, `GET INTO POSITION`, `HOLD`, `NEXT POSITION`,
     `PAUSED`, `COMPLETE`, `ENDED`), `timerXL` `MM:SS`, movement label titleS (max width 170),
     optional side marker (8px dot + `LEFT`/`RIGHT` overline; left sage, right inkMuted).
   - A 2px session progress line under the dial, width 204.
4. **Controls**:
   - Row 1: Back (icon + `Back` caption), 72px sageDeep circle with pause/play, Skip.
   - Row 2: pill ghost `+15 seconds` with plus icon; pill ghost `End session` with close icon.
   - Every action labelled; pressed states 0.85–0.9 opacity.
5. **Cue panel**: flat card. Pill row: position, equipment. Optional interval cue in
   sageDeep body. Blocks: CADENCE, SET UP, WHAT IT SHOULD FEEL LIKE, BREATH, AVOID (clay),
   MODIFY (clay).
6. **Next up**: flat card with overline `Next up`, divider, 58px plain pose + movement title +
   `{label} · {MM:SS}`. On the last interval: "This is the last position. Finish gently."
7. Footnote caption about the monotonic clock.
8. **End sheet**: overline `End session?`, displayS "Everything you have done is kept", bodyS
   "Your completed positions are saved to history. You can pick this session up again from
   Today.", primary `Keep going`, ghost `End session`.
9. **Completion summary** replaces the player: overline `Session complete`, displayL title,
   180px closing pose plate, two StatTiles (`{actual} You moved`, `{completed}/{total}
   Positions completed`), caption `{planned} planned · finished at {last label}`, divider,
   `HOW DO YOU FEEL?`, mood chips `Calmer`, `Looser`, `Same`, `Sore`, caption
   `Optional, stored on this device only.`, primary `Done`.
   For yoga, `Done` goes to the check-in instead of Today.
10. Empty state: centered `Restoring session…` or `No session running`, secondary
    `Back to Today`.

### 4.9 Yoga programs (`/yoga`)

- Back row (`Back`).
- Header: overline `30-day programs`, title `Yoga`, lede about three sequenced programs, one
  variable at a time, no calendar unlocks, nothing harder while a safety hold is open.
- **In progress** (when enrolled): ProgramCards with footnote `Day N of 30`.
- **All programs**: ProgramCard for each non-enrolled program.
- **How the programs progress**: flat card, two paragraphs explaining days 1–6 vocabulary,
  days 7/14/21 review, advance moves one variable by max 10%, skipped days are never punished.

**ProgramCard**: Card with top row (overline subtitle, title, right Pill `Enrolled` or
`30 days`), focus bodyS, meta caption `Day N of 30 · {variant}`, recommendation explanation,
button `Open program` (primary if enrolled) or `Review program` (secondary).

### 4.10 Yoga program overview (`/yoga/[programId]`)

1. Back row (`Yoga`).
2. Header: overline = subtitle (`Steady & Clear`), title = program title (`Foundations`),
   lede = focus, right caption `30 days`.
3. **Before you start** (not enrolled): card with availability explanation and either primary
   `Start {title}` (hint "No account needed. Progress stays on this device.") or a
   `LockedNotice` (`A baseline first`).
4. **Recommended next** (enrolled): RecommendationCard titled `Why this day` — overline
   `WHAT IS NEXT`, title `Day N · {Variant}`, explanation, optional unlock explanation in sage,
   optional safety-hold note in clay. Three StatTiles: `Day N` / status label, active time,
   movement count. Primary `Begin Day N` (disabled as `Visual pending` when unapproved).
5. **The 30 days**: flat card with 30 square day cells (46×46, radius 12, gap 8), each number
   plus a status mark, and a legend.
   - Marks: upcoming `·`, current `→`, completed `✓`, repeated `↻`, recovery `~`, stopped `×`,
     hold `!`.
   - Labels: Upcoming, Recommended next, Completed, Repeated, Review day, Stopped early,
     Paused for safety.
   - Current/hold cell filled sageDeep with paper text; recovery cells sagePale.
6. **Safety hold** (if open): clay overline, reason, explanation that nothing unlocks or
   progresses until a clear later session; advise a clinician if symptoms persist.
7. **Available poses**: count action, up to six unlocked rows (title + reason sentence), then
   secondary `Open the asana library` with hint `{n} poses including the ones still locked`.
8. Ghost button `Equipment and safety`.

### 4.11 Yoga day detail (`/yoga/[programId]/day/[n]`)

1. Back row (`Day n−1` or program title).
2. Header: overline `{program} · day N of 30`, title = day title, lede = day objective,
   right Pill = `Review day` (sage) or intensity (muted).
3. Pill row: `{n} min active`, `{n} movements`, equipment.
4. **Choose the path**: flat card of VariantRows:
   - `Base practice` — "The day as authored."
   - `Repeat, supported` — "The same movements at a lower load."
   - `Review & recovery` — "Lower load, revisiting control and breath."
   - `Advance variation` — "One variable moved up: a longer hold, or one pose swapped."
   - Each row: title, `Recommended` pill when applicable, `Visual pending` clay pill when not
     startable, caption `{hint} · {duration}`, right `Begin` button (primary if recommended,
     secondary otherwise). Explanatory caption when the day has no advance variant.
5. Primary `Begin Day N`, hint `{duration} of movement` or artwork message.
6. **The sequence**: one Card per movement (padding 16): 96px pose plate or PendingVisual,
   title, caption `{sanskrit} · {n}s total · each side`, sensation cue, ghost `How to do it`.
7. SafetyPanel: clay overline `Before you begin`, universal stop-for-pain paragraph, day
   caution tags, per-movement cautions.
8. Footnote about 3s preparation and 5s transitions.

### 4.12 Asana library (`/yoga/[programId]/asanas`)

- Back row (program title).
- Header: overline `{available} of {total} available`, title `Asana library`, lede about poses
  becoming available through practice, never waiting.
- Chips: `All`, `Available · n`, `Locked · n`.
- Flat card of AsanaRows: title, caption `{sanskrit} · Level N · Available|Locked`, trailing
  `Locked` when locked.
- Tapping a row reveals a Card: 110px pose or PendingVisual + `{sanskrit} · level N`,
  base expression, advanced expression, LockReason box (`Unlocked`/`Locked` + reason),
  `Safer option`, `Cautions` (clay), `Prerequisites`.
- Footnote that guidance needs professional review and the app makes no therapeutic claim.
- **PendingVisual**: dashed hairline frame, 58% width, label `Visual in preparation`,
  caption `Reviewed artwork is required before this movement can be practised.`
  Never a generic silhouette.

### 4.13 Yoga check-in (`/yoga/feedback/[runId]`)

- Back row (`Today`).
- Header: overline `{program} · {n} min practised · day N`, title `How did that feel?`, lede
  "Four short questions, then the app tells you exactly what it will do next and why."
- **Completion**: chips `I completed it`, `Partly`, `I stopped`.
- **Perceived effort**: 1–10 stepper — 64px `−` and `+` secondary buttons, large displayL
  number in the middle with a band word (`very easy`, `easy`, `moderate`, `demanding`), help
  text "1 is almost nothing, 10 is as hard as it gets. There is no right answer."
- **Comfort**: `Comfortable`, `Mild discomfort`, `Pain or concerning` with help text explaining
  the safety hold.
- **Steadiness**: `Not steady`, `Mostly steady`, `Steady`.
- **Breath**: `Strained`, `Mostly calm`, `Calm`.
- **Note** (optional): multiline field, placeholder `What did you notice?`, help "Stays on this
  device. It is not analysed, not sent anywhere, and never treated as medical information."
- If pain selected: sunken clay card `PLEASE READ THIS` with stop-and-seek-clinician guidance.
- If hold open: sunken card explaining this submission releases the hold but does not advance.
- Primary `Save my check-in`, disabled until all four answered, hint "Answer the four questions
  first". Footnote about local storage and no diagnosis.
- After submit: header `Day N recorded` / `Thank you`, RecommendationCard `What happens next`,
  optional `Newly available` card with the unlock explanation, primary `Back to the program`,
  ghost `Go to Today`.

---

## 5. Component inventory (build these as a system)

### 5.1 Primitives

| Component | Spec |
| --- | --- |
| `Text` | Variant token + optional color/align. Never raw fontSize in screens. |
| `Display` | Serif display text in ink. |
| `Card` | Surface paper1, 1px paper7 border, radius 18, padding 20, whisper shadow. Variants: `raised` (default), `flat` (no shadow), `sunken` (paper4). |
| `Divider` | 1px paper7, vertical margin 16. |
| `Button` | Pill, min height 44, radius 999, horizontal padding 24, vertical 12. Primary sage9/paper text; secondary paper1/paper8 border/ink text; ghost transparent/sage text. Optional hint line under label (12px, paper2 on primary / ink5 elsewhere). Disabled 0.45 opacity. Loading spinner replaces nothing — sits beside label. |
| `Chip` | Pill, min height 34, padding 12×8, paper1 fill, paper7 border, 13px label. Selected: sagePale fill, sage border, sageDeep text, leading `✓`. Optional trailing count ` · n`. |
| `Pill` | Small non-interactive tag: radius pill, padding 12×4, 12px. Sage (sagePale/sageDeep), clay (surfaceMuted/warmClay), muted (surfaceSunken/inkMuted). |
| `Screen` | Canvas background, safe-area top, 20px gutters, bottom safe area + 48, optional no-scroll and bleed. |
| `ScreenHeader` | Overline row (optional right slot, min height 28) → serif title (`displayL` or `displayXL`, margin 4) → optional bodyS lede (margin 8). |
| `SectionHeading` | Flex row, baseline aligned, margin top 24 / bottom 12: uppercase overline left, 13px secondary action right. |
| `BackButton` | 18px arrow + 13px sage `Back`, 44pt height, hitSlop 10. |
| `ListRow` | Horizontal, gap 16, min height 60, vertical 12, bottom hairline. Leading slot, flexible text column (titleS + 12px caption), trailing label 13px sage + chevron. `last` removes the divider. |
| `StatTile` | Flex 1, radius 12, paper5 fill, padding 12×16: title 19px value + 12px label. |
| `Reveal` | FadeInDown 380ms, delay index×45ms (max 9); plain View under Reduce Motion. |
| `TextInput` search | Pill, min height 44, paper1, hairline, 16px padding, DM Sans 16. |
| `Switch` | Track paper5 → sage, thumb paper0. |

### 5.2 Composite

- `SessionCard` — 82px pose plate + right column (overline focus, `display` title, bodyS
  description), divider, clock row (`{active} of movement · {wall} start to finish`), footer
  pills (intensity, equipment) and chevron; optional sage footnote.
- `ExerciseRow` — 58px plain pose, title + `{position} · {areas}` + optional trailing, chevron;
  compact variant drops the image.
- `PoseStage` — the single framed presentation of a movement.
  - Plate: radius 18, paper4 fill, 1px paper7 border, clipped.
  - Image: `width × width×1.25` (4:5), `resizeMode="cover"`.
  - `tone="plain"` removes plate/border for list thumbnails.
  - Optional badge (sagePale pill, overline sage text) bottom-left; optional corner node
    top-right; optional centered 12px caption beneath.
  - Unknown artwork → vector rig fallback, never a blank box.
- `TimerDial`, `PlayerControls`, `CuePanel`, `NextUp`, `EndSessionPrompt`.
- `SafetySheet`, `CompletionSummary`.
- `ProgramCard`, `ProgramCalendar`, `DayCell`, `CalendarLegend`, `VariantRow`, `AsanaRow`,
  `LockReason`, `PendingVisual`, `RecommendationCard`, `SafetyPanel`, `OptionGroup`,
  `EffortStepper`, `NoteField`.
- `Icon*` set described above.

### 5.3 Content payload per movement

Each movement detail/cue can show: title, position, mode (static/dynamic/mixed), body areas,
equipment, default duration, up to 3 setup steps, sensation cue, optional breath cue, optional
cadence, at least one avoid line, optional modification, optional safety notes, illustration
alt text and motion note. Preserve every one of these in any redesign.

### 5.4 Content payload per session

Title, description, 1–8 categories, body areas, intensity, mode, equipment, 5–24 intervals,
contraindication tags, published flag. Show both **active duration** and **wall-clock duration**
(active + preparation + transitions) — they are different user questions.

---

## 6. Actual content the UI must hold

### 6.1 Sessions (10)

| Title | Active | Wall clock | Intervals | Intensity |
| --- | --- | --- | --- | --- |
| Night Reset | 12m 30s | 14m 01s | 12 | gentle |
| Posture & Decompression | 10m 00s | 11m 31s | 12 | gentle |
| Cool Down After a Run | 4m 30s | 5m 37s | 9 | gentle |
| Deep Exhale | 9m 00s | 9m 59s | 8 | gentle |
| Upper Body Unwind | 8m 30s | 10m 09s | 13 | gentle |
| Legs Recovery | 13m 00s | 14m 47s | 14 | moderate |
| Daily Mobility Flow | 10m 15s | 11m 54s | 13 | moderate |
| Spine Agility | 8m 45s | 10m 00s | 10 | moderate |
| Floor Confidence | 9m 00s | 10m 15s | 10 | moderate |
| Morning Unlock | 11m 30s | 13m 25s | 15 | gentle |

### 6.2 Categories (8)

Evening — "Downshift the body before sleep."
Recovery — "Restore what training and desk hours take away."
Legs — "Quads, hamstrings, calves, hip flexors, adductors."
Hips — "Open and control the joint you sit on all day."
Spine — "Segmental movement in every direction."
Full body — "Head-to-foot restoration in one pass."
Dynamic mobility — "Controlled movement through a full range."
Beginner friendly — "Unfamiliar positions made comfortable first."

### 6.3 Library size

- 85 movements, each with exactly one illustration spec.
- 17 have bundled guide images (4:5 plates): quad-sit, downward-dog, forward-fold,
  couch-stretch, lunge-stretch, pigeon-fold, frog-stretch, pancake-fold, legs-up-the-wall,
  seated-forward-spine-stretch, cobra-pose, cat-cow, glute-bridge-hold, tadasana, dead-hang,
  viparita-karani, legs-overhead-variation.
- The rest fall back to the app's vector rig, drawn in a clothed-trainer style on the same
  paper palette. In a UI redesign, treat every movement as having a 4:5 image plate; do not
  design a text-only row.

### 6.4 Yoga programs (3 × 30 days = 90 authored days)

| Program | Subtitle | Focus | Equipment | Gate |
| --- | --- | --- | --- | --- |
| Foundations | Steady & Clear | Breath, basic standing poses, gentle spinal movement, supported balance, simple flows | mat | none |
| Mobility | Hips & Spine | Controlled hip and spinal range, floor comfort, rotation, supported holds | mat, block | none |
| Balance | Strength & Ease | Balance, standing strength, plank preparation, bridge work, supported transitions | mat, block | 18 completed days of Foundations, with an explained beginner-safe path |

- Shared baseline poses: tadasana, cat–cow, easy pose, supine knee hugs, constructive rest.
- Review days at 7, 14, 21; base / repeat / recovery / advance variants.
- 22 asanas in the graph, plus 5 preview-only high-risk poses shown but never unlockable.
- Post-session check-in: completion, effort 1–10, comfort, stability, breath, optional note.
- Pain opens a safety hold; only a later clear check-in releases it; nothing advances while
  open.

---

## 7. Voice and copy

**Sound like:** a thoughtful teacher and a good editor. Short declarative sentences. Specific
nouns. No hype, no exclamation marks, no emoji, no "crush it", no "let's go", no "journey".

**Pronouns:** address the user as "you"; the app says "the app" or uses the passive, never
"we" in marketing voice.

**Examples to imitate**

- "Choose what the body needs right now."
- "Move within your range."
- "Slow is the point."
- "Everything you have done is kept."
- "This is the last position. Finish gently."
- "Poses become available as you practise the days that teach them. Nothing unlocks because a
  date arrived."
- "No streaks, no scores. Consistency is judged by you, not by the app."
- "Nothing matches that yet. Try a body area like “hips” or a shape like “pigeon”."

**Never say**

- "Calories", "burn", "fat", "tone up", "no pain no gain", "streak", "level up", "unlock
  your best self", "detox", "fix your posture", "cure", "diagnose", "treat".
- Numeric progress as praise. No "Great job!" after a session.

**Punctuation and casing**

- Sentence case for titles and buttons.
- Uppercase only for overlines, via style (not typed capitals).
- Use an en dash for ranges (`8–12 min`) and a middle dot ` · ` for inline metadata.
- Durations: `10 min 15 sec`, `45 sec`, `02:35` in the player.

**Safety copy is fixed**

- Stop for sharp pain, numbness, tingling, dizziness, or any new symptom.
- General movement guidance, not medical advice.
- Consult a clinician if pregnant, injured, managing a condition, or in persistent pain.
- Never push a stretch to joint pain; discomfort at the edge of a controlled range is the aim.
- You can leave a position at any time. Slow is the point.

---

## 8. Accessibility requirements (hard requirements)

- Minimum touch target 44×44; primary player control 72×72.
- Contrast: primary text ink9 on paper3; muted text ink5 only for non-essential copy;
  never clay text below 15px.
- No meaning by color alone: chips have `✓`, calendar cells have symbols, sides have words,
  phases have labels, locked states say "Locked".
- Every interactive element has an accessibility label; rows have hints; the timer announces
  "Movement. 1 minute 30 seconds remaining."
- Phase changes announced once through `announceForAccessibility`; live region only during
  transitions.
- Dynamic Type up to 200% without clipping; timer, cues and controls reflow.
- Reduce Motion removes loops and entrance animation, replacing poses with a still final
  keyframe.
- Radio groups use `radiogroup` role and per-option selected state; the effort stepper is an
  `adjustable` with min/max/now.
- Screen readers must be able to use the entire player without seeing the countdown ring.
- Respect safe areas on all four edges; the player disables swipe-back.

---

## 9. Asset and illustration rules

- Movement artwork is a 4:5 portrait plate (`width × width×1.25`), `cover`, radius 18,
  1px paper7 border, paper4 backing.
- Art style: flat editorial body studies on warm paper, sage/clay linework, no shadows,
  no gradients, no photographic realism, no sexualization, no generic pictogram.
- Show the whole body in frame; never crop the head, hands or feet in list thumbnails.
- One distinct illustration per movement; two movements may not share one.
- Unapproved artwork must render the explicit `PendingVisual` state (dashed frame + sentence).
  Never substitute a generic silhouette.
- Furniture (wall, chair, block, strap, bar, mat, floor line) is part of the drawing when the
  movement needs it; a wall pose without a wall is a content bug.
- Illustrations animate in the player and on detail screens; list thumbnails stay still.
- Right-side intervals reuse the left pose mirrored horizontally; the side is stated in text
  everywhere.

---

## 10. States to design explicitly

For every list/card surface:

- **Populated** (normal).
- **Empty** with a calm sentence and a next action where useful.
- **Loading** — text only ("Restoring session…"), no skeleton shimmer.
- **Missing record** — title `Session not found` / `Movement not found` / `Program not found`,
  back action. No error illustration.
- **Blocked** — unapproved artwork: explicit "Not yet startable" / "Visual pending", never a
  disabled button with no explanation.
- **Safety hold** — clay overline + explanation, non-alarming.
- **Interrupted** — resume card on Today with remaining seconds.
- **Paused** — timer ring turns grey, header says the timer is holding the place.
- **Completed** — quiet summary, optional mood, one Done button.

---

## 11. What a redesign must preserve

1. The five tabs, their labels and their order.
2. The two-taps-to-a-session path from Today.
3. Both duration numbers (active and wall clock) on session surfaces.
4. The movement's own illustration on every row, card and player state.
5. The written setup / sensation / avoid / modify guidance, including in the player.
6. The pre-session safety sheet and its acknowledgement.
7. The player's controls: pause/resume, back, skip, +15s, end with confirmation.
8. Resume-after-interruption and background phase notifications.
9. Yoga as part of Sessions, with the 30-day calendar, variant choice and check-in.
10. Local-only data, no account, no analytics, no gamification.
11. The exact safety copy and the "no medical advice" stance.
12. Accessibility behaviors listed above.

## 12. What is free to change

- Component styling (radius, border weight, shadow) as long as the paper/sage/ink palette and
  editorial calm remain.
- Type scale, if the serif/sans pairing and readable line lengths remain.
- Card composition and section rhythm.
- Illustration framing (as long as it stays 4:5, whole-body and distinct per movement).
- Navigation chrome, as long as the five tabs and back behavior remain.
- Motion timings, as long as nothing becomes bouncy, fast or celebratory.

---

## 13. Ready-to-paste design-system prompt (short version)

> Design a calm editorial mobile app called Stillform for guided stretching and mobility.
> Light-only, portrait. Background warm paper #F4F0E7; cards #FCFAF5 with 1px #D6D0C2 borders,
> 18px radius and almost no shadow; text #26322A with #687168 secondary; primary actions
> #395342 with #FCFAF5 text; pale sage selections #DDE6D8; caution in clay #B7795E, never red.
> Headings in Instrument Serif (40/32/27px, tight tracking), body and UI in DM Sans
> (16/25 body, 15/20 buttons, 12px uppercase overlines with 1.2 tracking). 4px spacing scale,
> 20px screen gutters, 44pt touch targets, 72pt main player control.
> Screens: Today (greeting, enrolled program, resume card, seven body-need rows, suggested
> session, more sessions), Sessions (yoga entry, category and length chips, session cards),
> Mobility (search, mode chips, 85 illustrated movement rows), Progress (three stat tiles,
> body-area bars, recent history), Profile (switches, motion choice, safety, data controls),
> session overview (hero pose, duration tiles, pills, cautions, movement list, Begin),
> movement detail (hero pose, setup, sensation, avoid, modify, appears in), and the player
> (4:5 animated pose, 244px countdown dial with sage progress ring, pause/back/skip/+15s/end,
> cue card, next-up card, quiet completion summary).
> No gradients, glass, neon, emoji, streaks, badges, charts with heat colors, account screens
> or upsells. Every state is labelled in words, every touch target is at least 44pt, and all
> copy is calm, specific and free of fitness hype.
