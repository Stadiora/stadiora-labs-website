# Image slots

Every photo, product capture and clip on the site, by page. The AI-made photos and clips (they showed generated people)
were taken off in December 2026, and each slot they held now shows one of these:

- **Owner photo** (`rNN-*`): one of the owner's event photos. The masters are in `src/assets/photos/` and the crops in
  `public/photos/<id>-<shape>-<width>.{webp,avif}`, both made by `scripts/real-photos.mjs`. sharp re-encodes every file,
  so no EXIF, XMP or GPS data reaches the repo.
- **Product capture**: a real screenshot of a shipping app in `public/product/`.
- **Kept shot**: a detail shot with no faces (hands, kit, food, objects), kept from the old set in `public/home/img/`.
- **Clip**: a text-free clip in `public/home/media/` (WebM, MP4 and a WebP poster).
- **Empty**: no photo. The slot shows a designed fallback, never an empty box (see "Empty slots").

## Where to change a slot

The data lives in one place. Change the entry, rebuild, and `npm run verify` checks the result.

| What | File |
| --- | --- |
| Every slot below, unless the row says otherwise | `src/data/media-slots.ts` (`homeSlots`, `coachSlots`, `solutionSlots`, `engageSlots`, `apiSlots`, `photoSlots`) |
| The two hero conveyors (schools, clubs) | `src/components/solutions/conveyors.ts`, built from `real` and `kept` in `media-slots.ts` |
| Alt text, EN and ES | `realAlt` in `src/data/photos.ts` (owner photos), `src/data/photo-alt.json` (the two kept `<Photo>` masters), and the page dictionaries for slots that carry their own alt |
| New crops of an owner photo | `CROP_SPECS` in `scripts/real-photos.mjs`, then `node scripts/real-photos.mjs <originals dir>` |

A `<Photo>` slot with no master renders `.photo--missing`, and verify fails on it. `scripts/lib/removed-media.mjs` fails
the build when any file in `dist/` names a removed AI-made photo or clip.

Ratios are width:height. "Min size" is the smallest source width a replacement should have, which is also what the slot
serves now. Crop ids read `<photo>-<shape>-<width>` (`sq` 1:1, `p45` 4:5, `l1610` 16:10, `l32` 3:2, `l43` 4:3,
`l21` 2:1, `p916` 9:16).

## Rules

- **No photo twice on one page.** A conveyor or hero lane repeats its own tiles to loop; that repeat is the animation,
  not a second use. The site-wide pieces in "Site chrome" are the exception, and they are listed there.
- Keep faces inside every ratio a photo is cut to. The focus points in `CROP_SPECS` and the `pos` values do this.
- Owner originals 03 (sponsor logos), 14 and 15 (photographer's watermark) are never used. Original 06 shows a
  university logo, so it may only fill a schools slot, uncropped; it is not used today. Original 13 is low resolution and
  is never shown wider than about 800 px.
- Alt text describes the frame and names no one (Anthony Rugama is the one exception, when he is clearly in the frame).

## Site chrome (on every page)

| Slot | Component | Ratio | Min size | Kind of photo | Fills it now |
| --- | --- | --- | --- | --- | --- |
| `photoSlots.nav.coach` | `layout/Nav.astro` (Platform mega menu) | 16:10 | 560 | Action on the track | r16 sprint finish (master) |
| `photoSlots.nav.engage` | same | 16:10 | 560 | A group together | r10 group on the track curve |
| `photoSlots.nav.manage` | same | 16:10 | 560 | A coach or athlete close up | r04 indoor track, kneeling |
| `photoSlots.nav.scale` | same | 16:10 | 560 | A wide shot of a squad | r09 masters after the race |
| Closing band clip | `solutions/FinalNight.astro`, `home/FinalReel.astro`, engage and coach finals | full bleed | 1920 | Text-free night clip | `night-stadium` clip |

The mega menu is closed until opened, and with only twelve owner photos its four can't avoid the pages: r16, r10, r04
and r09 also appear in the body of home, schools, clubs, branded apps, athletes and some platform pages. The
`night-stadium` clip closes every page, and home also uses it in the Planner block. Both are treated as site chrome,
not as a second use of a photo.

## Home (`/`, `/es/`)

| Slot | Component | Ratio | Min size | Kind of photo | Fills it now |
| --- | --- | --- | --- | --- | --- |
| `homeSlots.heroWeb` | `home/Hero.astro` | 3:2 | 1000 | Product capture, coach web app | Coaches dashboard (`coaches-dashboard`) |
| `homeSlots.heroPhone` | `home/Hero.astro` | about 1:2.2, cut out | 360 | Product capture, athlete phone | Readiness by Aria, iPhone (`rwa-readiness-phone-cut-360`, renders at most 178 px wide) |
| `homeSlots.heroLaneA` | `home/Hero.astro` side lane (decoration, no alt) | 1:1 and 4:5 tiles, about 122 px wide | 480 | Any event or detail photo | r16 sq, r05 flag p45, r10 sq, r02 podium trio p45 |
| `homeSlots.heroLaneB` | same | same | 480 | same | r12 start blocks p45, meal photo (kept), r11 women's podium p45, bowl (kept) |
| `homeSlots.pillars.training` | `home/Pillars.astro` | 16:10 | 480 | Training detail, cards sit over it | Spikes (kept, `cv-spikes`) |
| `homeSlots.pillars.nutrition` | same | 16:10 | clip | Food clip | `pillar-nutrition` clip |
| `homeSlots.pillars.readiness` | same | 16:10 | 1200 | One athlete, calm | r04 l1610 |
| `homeSlots.pillars.team` | same | 16:10 | 1200 | A squad | Soccer coach drilling young players (kept, `pillars-soccer-coach`) |
| `homeSlots.measure.readiness` | `home/showcase/Measure.astro` | 4:5 | 560 | Sprinters at the start | Sprint start, three women (kept, `measure-sprint-start`) |
| `homeSlots.measure.load` | same | 2:3 | 480 | Training detail | Football boot on the ball (kept) |
| `homeSlots.measure.goal` | same | 4:5 | 480 | Strength detail | NPC Ruby Championships winner, 1st place (kept, `measure-champion`) |
| `homeSlots.measure.checkin` | same | 2:3 | 480 | Coach's kit | Clipboard and stopwatch (kept) |
| `homeSlots.measure.integ` | same | 2:3 | 800 | A wrist with a watch | Run with Aria on Apple Watch Ultra (kept, `measure-rwa-watch`) |
| `homeSlots.engage` | `home/showcase/Engage.astro` (backdrop behind a phone) | 16:10 | 1200 | A team moment | r18 basketball team on outdoor court |
| `homeSlots.engageFeed` | same (the phone's feed post) | 3:2 | 1200 | A team, from above | r08 masters lineup, aerial |
| `homeSlots.mosaic` | `home/showcase/Mosaic.astro` (canvas turns it into tiles) | 5:4 (16:11 tablet) | 560 | A lineup, any resolution | r13 lineup of eight (low-res original) |
| `homeSlots.apps.rwa`, `.fitmg`, `.yours` | `home/showcase/Apps.astro` (app header strip) | 2:1, 110 px tall | 560 (the strip is at most 246 CSS px wide) | A photo in the brand's world | rwa: `c1-about-track` cut 2:1 (`c1-about-track-2x1-560`, kept); fitmg and yours: a drawn header, white lane lines bending over the brand colour |
| `homeSlots.proof` | `home/Proof.astro` | 2:3 | 800 | Athletes racing | Two masters sprinters racing (kept, `proof-sprint-race`) |
| `homeSlots.finalClip` | `home/FinalReel.astro` | full bleed | clip | Night clip | `night-stadium` |
| Brand strip "O" window | `home/BrandStrip.astro` (its own list) | 1:1 | 480 | Objects, no people | `retro-1` to `retro-8` (kept, unchanged) |

## Platform pages

| Page | Slot | Component | Ratio | Min size | Kind of photo | Fills it now |
| --- | --- | --- | --- | --- | --- | --- |
| Programs | `coachSlots.programs` | `coach/CoachHero.astro` | 16:11 (16:12 tablet, 1:1 phone), shown whole | 1000 | Product capture | Coaches dashboard |
| Nutrition | `coachSlots.nutrition` | same | same | clip | Food clip | `coach-nutrition` clip |
| Nutrition | scan photo | `coach/nutrition/ScanStage.astro` (reads `kept.mealPhoto`) | 1:1 | 480 | A plate of food | Meal photo (kept) |
| Readiness | `coachSlots.readiness` | `coach/CoachHero.astro`, shown whole | as above | 560 | Product capture | Readiness by Aria, iPhone |
| Readiness | `photoSlots.readinessCalm` | `coach/HoverRevealRow.astro` | 3:4 | 640 | One athlete each, calm | r04, r12, r05 |
| Power Lab | `coachSlots['power-lab']` | `coach/CoachHero.astro` | as above | 1200 | Strength detail | Barbell grip (kept, 1200 cut) |
| Power Lab | `photoSlots.powerLab` | `coach/power-lab/FrameScreen.astro`, `CameraScreen.astro` | 1600:612 and 2:1 | 480 | An athlete in motion | r12 (frame), r16 (camera) |
| Messaging | `engageSlots.messaging` | `engage/MessagingPage.astro` (backdrop) | 16:10 | 1200 | A group | r10 l1610 |
| Messaging | `engageSlots.messagingFeed`, `messagingPost` | same (phone post, "Team feed" card) | 4:3, 16:10 | 960, 1200 | Team moments | r01 l43, r11 l1610 |
| Guardian | `engageSlots.guardian` | `engage/GuardianPage.astro` (backdrop) | 16:10 | 1200 | A crowd or flag moment | r05 l1610 |
| Branded apps | `engageSlots.brands` | `engage/BrandedPage.astro` (morphing phone header) | 2:1 | 800 | One photo per brand | r08 (gym), r16 (Run with Aria), r04 (FitMG) |
| Branded apps | `photoSlots.brandPhones` | `engage/BrandPhones.astro` | 2:1 header, 1:1 thumbs | 480, 128 | Run with Aria header and feed | r12 header; r07, r11, r05 thumbs |
| Integrations | `engageSlots.integrations` | `engage/IntegrationsPage.astro` hero (decoration) | fills the frame | 800 | A wrist with a watch | Wrist close-up (kept) |
| Integrations | `photoSlots.integrations` | same, beside the device list | 4:3 | 1200 | One athlete | r04 (master) |
| Teams, Reports | none | | | | | No photo slots |

## Solutions pages

| Page | Slot | Component | Ratio | Min size | Kind of photo | Fills it now |
| --- | --- | --- | --- | --- | --- | --- |
| Schools | `schoolsConveyor.blocks` | `solutions/Conveyor.astro` | 1:1 small, 4:5 big, 4:5 | 480, 560 or 720 | School sport: track, soccer, strength | track r16, r07, r12; soccer boot (kept), r09, r11; barbell grip (kept), r04, masters back (kept) |
| Schools | `schoolsConveyor.laneA`, `laneB` | same, side lanes | 4:5 and 1:1 | 480 | The school day | r02, bowl, r05, clipboard; spikes, r10, wrist, meal photo |
| Coaches | `solutionSlots.coachesHero` | `solutions/CoachClip.astro` | 4:5 | 720 | A coach's view of the squad | r09 p45-720 |
| Teams and clubs | `clubsConveyor` | `solutions/Conveyor.astro`, three lanes | 4:5 and 1:1 | 480 | Club sport | A: r09, soccer boot, r11, bowl; B: r10, r07, barbell grip, r02; C: r16, r05, clipboard, r04 |
| Teams and clubs | `solutionSlots.clubsFeed` | `solutions/SquadFeed.astro` (behind a phone) | 9:16 | 720 | One athlete, vertical | r12 p916 |
| Athletes | `solutionSlots.athleteBrands` | `solutions/AthleteMorph` via `athlete-brands.ts` | 2:1 | 800 | One photo per app | r12 (Run with Aria), r04 (FitMG) |
| Athletes | `photoSlots.athleteApps` | `solutions/AppTile.astro` | 3:4 | 800 | One photo per app | r07 (Run with Aria), r05 (FitMG) |

## Company and resources

| Page | Slot | Component | Ratio | Min size | Kind of photo | Fills it now |
| --- | --- | --- | --- | --- | --- | --- |
| About | "A" window | `solutions/AboutWindow.astro` (imports the master) | letter mask | 1200 | A track | `c1-about-track` (kept) |
| About | `photoSlots.about` | `pages/AboutPage.astro` | 4:3 | 1120 | The team or a podium | r02 (master) |
| About | Team portraits | `company/PersonCard.astro`, `src/assets/team/` | 1:1, 128 px | 256 | A real head-and-shoulders portrait | Anthony, Ian, Joel. **Empty** for the other nine (initials) |
| Contact | `photoSlots.contact` | `pages/ContactPage.astro` | 4:5 | 1280 | A team moment | r11 (master) |
| Case studies | `photoSlots.caseStudies` | `pages/CaseStudiesPage.astro` | 16:9 | 1440 | One per story | r08, r10, r07, r04 (dev-only placeholder cards) |
| Case story | `photoSlots.caseStory` | `pages/CaseStoryPage.astro` | 16:9 | 1520 | The story's team | r08 (dev-only template) |
| API (noindex) | `apiSlots.useCases` | `api/ApiUseCases.astro` | 4:5 | 720 | One per use case | r09, r04, wrist (kept), r07, r11, r05 |
| Social cards | `cards` | `scripts/og.mjs` (384 x 486 photo frame) | about 4:5 | 768 | One per page type | home r07, platform r04, solutions r02, pricing r10, company `c1-about-track` |

## Empty slots

These show a designed fallback today and would take a real photo:

1. **Home "Custom-branded apps" headers** for FitMG and "Your app here" (`homeSlots.apps.fitmg`, `.yours`): each draws
   white lane lines bending over its brand colour. Every owner photo and every other kept shot is already on the home page
   once, so a new photo is needed before one can go here. 2:1, at least 560 px.
2. **Team portraits** for Brandon Heredia, Michelle, Marco, Katherine, Julian, Ivana, Cristhian, Luigi and Charlie: each
   shows initials on a tinted disc. A square head-and-shoulders portrait, at least 256 px, goes in `src/assets/team/`;
   then import it into the `portraits` map in `src/components/company/PersonCard.astro` and add its name to the
   `portrait` type and to the person's entry in `src/i18n/pages/about.ts`.

## Kept masters with no slot

`src/assets/photos/h2-academies-tile-sq.webp` and `h5-gyms-tile-sq.webp` are the source masters of the soccer-boot and
barbell-grip tiles (the 1200 px barbell grip is cut from `h5`). They are kept for re-cutting, and no page renders them
through `<Photo>`.
